import PDFDocument from 'pdfkit';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { pool } from '../../_lib/db';
import { requireAuth } from '../../_lib/auth';
import { r2Bucket, r2Client } from '../../_lib/r2';

/**
 * GET /api/daily-reports/:id/pdf
 *
 * Returns a PDF rendering of the daily diary for the given report:
 *   - project + reporter + weather + workers
 *   - progress notes / issues / materials / equipment / visitors / safety
 *   - expenses table (with totals)
 *   - linked machine-checklist summary
 *   - thumbnails for any attached receipt or machine pre-use photos
 *
 * Suitable for client invoicing / safety records.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!(await requireAuth(req, res))) return;

  const { id } = req.query;
  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'id is required' });
    return;
  }

  try {
    const reportRes = await pool.query(
      `SELECT dr.*,
         json_build_object('id', p.id, 'name', p.name, 'address', p.address, 'cost_code', p.cost_code, 'client_name', p.client_name) AS project,
         json_build_object('id', e.id, 'first_name', e.first_name, 'last_name', e.last_name, 'position', e.position) AS reporter
       FROM daily_reports dr
       LEFT JOIN projects p  ON dr.project_id = p.id
       LEFT JOIN employees e ON dr.reported_by = e.id
       WHERE dr.id = $1`,
      [id],
    );
    if (reportRes.rows.length === 0) {
      res.status(404).json({ error: 'Daily report not found' });
      return;
    }
    const report = reportRes.rows[0];

    const [expensesRes, checklistsRes] = await Promise.all([
      pool.query(
        `SELECT * FROM daily_expenses WHERE daily_report_id = $1 ORDER BY category, expense_date`,
        [id],
      ),
      pool.query(
        `SELECT id, machine_name, machine_id_number, hours_reading, status, items, before_photo_key
           FROM machine_checklists
          WHERE project_id = $1 AND inspection_date = $2
          ORDER BY machine_name`,
        [report.project_id, report.report_date],
      ),
    ]);
    const expenses = expensesRes.rows;
    const checklists = checklistsRes.rows;

    const pdfBuffer = await renderPdf(report, expenses, checklists);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="daily-diary-${report.project?.name?.replace(/\W+/g, '_') ?? 'report'}-${report.report_date}.pdf"`,
    );
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.status(200).send(pdfBuffer);
  } catch (error: any) {
    console.error('PDF export error:', error);
    res.status(500).json({ error: error?.message ?? 'Unable to generate PDF' });
  }
}

// ---------------------------------------------------------------------------
// PDF rendering
// ---------------------------------------------------------------------------
function renderPdf(
  report: any,
  expenses: any[],
  checklists: any[],
): Promise<Buffer> {
  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'LETTER', margin: 48 });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // -- Header ----------------------------------------------------------
      doc
        .fontSize(18)
        .fillColor('#0f172a')
        .text('Daily Site Diary', { align: 'left' });
      doc
        .fontSize(10)
        .fillColor('#475569')
        .text(report.report_date, { align: 'right' })
        .moveDown(0.6);

      doc
        .strokeColor('#e2e8f0')
        .lineWidth(1)
        .moveTo(48, doc.y)
        .lineTo(564, doc.y)
        .stroke()
        .moveDown(0.6);

      // -- Project & reporter ---------------------------------------------
      kv(doc, 'Project',     report.project?.name ?? '—');
      kv(doc, 'Client',      report.project?.client_name ?? '—');
      kv(doc, 'Address',     report.project?.address ?? '—');
      kv(doc, 'Cost code',   report.project?.cost_code ?? '—');
      kv(doc, 'Reporter',    report.reporter ? `${report.reporter.first_name} ${report.reporter.last_name}` : '—');
      kv(doc, 'Weather',     [report.weather, report.temperature].filter(Boolean).join(' · ') || '—');
      kv(doc, 'On site',     `${report.workers_on_site ?? 0} workers`);
      doc.moveDown(0.5);

      // -- Free-text sections ---------------------------------------------
      section(doc, 'Progress notes',   report.progress_notes);
      section(doc, 'Issues',           report.issues);
      section(doc, 'Materials used',   report.materials_used);
      section(doc, 'Equipment used',   report.equipment_used);
      section(doc, 'Visitors',         report.visitors);
      section(doc, 'Safety incidents', report.safety_incidents);

      // -- Expenses --------------------------------------------------------
      doc.moveDown(0.5);
      doc.fontSize(12).fillColor('#0f172a').text('Expenses', { underline: false });
      doc.moveDown(0.25);
      if (expenses.length === 0) {
        doc.fontSize(10).fillColor('#64748b').text('No expenses recorded.');
      } else {
        const total = expenses.reduce((s, e) => s + Number(e.amount), 0);
        expenses.forEach((e) => {
          doc
            .fontSize(10)
            .fillColor('#0f172a')
            .text(
              `${e.expense_date}  ·  ${e.category.toUpperCase().padEnd(13)}  ·  ${e.description || '—'}`,
              { continued: true },
            )
            .fillColor('#1e293b')
            .text(`    $${Number(e.amount).toFixed(2)}`, { align: 'right' });
          if (e.supplier || e.receipt_number) {
            doc
              .fontSize(8)
              .fillColor('#64748b')
              .text(`    ${[e.supplier, e.receipt_number && `Receipt #${e.receipt_number}`].filter(Boolean).join(' · ')}`);
          }
          doc.moveDown(0.15);
        });
        doc
          .moveDown(0.25)
          .fontSize(10)
          .fillColor('#0f172a')
          .text(`Total: $${total.toFixed(2)}`, { align: 'right' });
      }

      // -- Machine checklists ---------------------------------------------
      doc.moveDown(0.5);
      doc.fontSize(12).fillColor('#0f172a').text('Machine inspections');
      doc.moveDown(0.25);
      if (checklists.length === 0) {
        doc.fontSize(10).fillColor('#64748b').text('No machine inspections recorded for this day.');
      } else {
        checklists.forEach((c) => {
          const items = Array.isArray(c.items) ? c.items : [];
          const ok    = items.filter((i: any) => i.status === 'ok').length;
          const fault = items.filter((i: any) => i.status === 'fault').length;
          doc
            .fontSize(10)
            .fillColor('#0f172a')
            .text(`${c.machine_name}${c.machine_id_number ? `  (${c.machine_id_number})` : ''}`);
          doc
            .fontSize(8)
            .fillColor('#64748b')
            .text(
              `    ${c.hours_reading ?? 0} hours · ${ok} OK / ${fault} faults · status: ${c.status}`,
            );
          if (fault > 0) {
            items
              .filter((i: any) => i.status === 'fault')
              .forEach((i: any) => {
                doc
                  .fontSize(8)
                  .fillColor('#b91c1c')
                  .text(`    ⚠ ${i.item}${i.comment ? `: ${i.comment}` : ''}`);
              });
          }
          doc.moveDown(0.15);
        });
      }

      // -- Photos ----------------------------------------------------------
      const photoKeys = collectPhotoKeys(expenses, checklists);
      if (photoKeys.length > 0) {
        doc.addPage();
        doc.fontSize(14).fillColor('#0f172a').text('Attached photos').moveDown(0.5);

        for (const { label, key } of photoKeys) {
          const img = await tryFetchImage(key);
          if (!img) continue;
          if (doc.y > 600) doc.addPage();
          doc.fontSize(9).fillColor('#64748b').text(label);
          try {
            doc.image(img, { fit: [480, 320], align: 'center' });
          } catch (e) {
            doc.fontSize(8).fillColor('#b91c1c').text(`(could not embed image: ${(e as Error).message})`);
          }
          doc.moveDown(1);
        }
      }

      // -- Footer ----------------------------------------------------------
      doc
        .fontSize(8)
        .fillColor('#94a3b8')
        .text(`Generated ${new Date().toISOString()}`, 48, 760, { align: 'left' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function kv(doc: InstanceType<typeof PDFDocument>, label: string, value: string) {
  doc.fontSize(9).fillColor('#64748b').text(`${label}:`, { continued: true });
  doc.fontSize(10).fillColor('#0f172a').text(`  ${value}`);
}

function section(doc: InstanceType<typeof PDFDocument>, title: string, body?: string) {
  if (!body || !body.trim()) return;
  doc.moveDown(0.5);
  doc.fontSize(11).fillColor('#0f172a').text(title);
  doc.fontSize(10).fillColor('#334155').text(body);
}

function collectPhotoKeys(expenses: any[], checklists: any[]): Array<{ label: string; key: string }> {
  const out: Array<{ label: string; key: string }> = [];
  expenses.forEach((e) => {
    if (e.receipt_key) out.push({ label: `Receipt — ${e.description || e.category}`, key: e.receipt_key });
  });
  checklists.forEach((c) => {
    if (c.before_photo_key) out.push({ label: `Pre-use photo — ${c.machine_name}`, key: c.before_photo_key });
  });
  return out;
}

async function tryFetchImage(key: string): Promise<Buffer | null> {
  if (!process.env.R2_BUCKET || !process.env.R2_ENDPOINT) return null;
  try {
    const cmd = new GetObjectCommand({ Bucket: r2Bucket(), Key: key });
    const resp = await r2Client.send(cmd);
    const stream = resp.Body as NodeJS.ReadableStream | undefined;
    if (!stream) return null;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return Buffer.concat(chunks);
  } catch (err) {
    console.warn(`PDF: failed to fetch ${key}`, err);
    return null;
  }
}
