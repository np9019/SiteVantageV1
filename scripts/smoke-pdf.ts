/**
 * Smoke test: render a sample daily diary PDF without hitting Neon or R2.
 * Verifies the pdfkit pipeline + section formatting in isolation.
 *
 *   npx tsx scripts/smoke-pdf.ts /tmp/sample.pdf
 */
import { writeFile } from 'node:fs/promises';

const target = process.argv[2] ?? '/tmp/sample-daily-diary.pdf';

async function main() {
  const PDFDocument = (await import('pdfkit')).default;

  const doc = new PDFDocument({ size: 'LETTER', margin: 48 });
  const chunks: Buffer[] = [];
  doc.on('data', (c) => chunks.push(c as Buffer));
  await new Promise<void>((resolve, reject) => {
    doc.on('end', () => resolve());
    doc.on('error', reject);

    doc.fontSize(18).fillColor('#0f172a').text('Daily Site Diary');
    doc.moveDown(0.5).fontSize(10).fillColor('#475569').text('2026-01-15');
    doc.moveDown(0.5).fontSize(11).fillColor('#0f172a').text('Project:', { continued: true });
    doc.fontSize(11).fillColor('#1e293b').text('  Riverside Apartments');
    doc.moveDown(0.5).fontSize(11).fillColor('#0f172a').text('Progress notes');
    doc.fontSize(10).fillColor('#334155').text('Excavation completed for blocks A and B. Crew of 8 on site.');
    doc.moveDown(1).fontSize(12).text('Expenses');
    doc.fontSize(10).text('2026-01-15 · MATERIALS    · 20mm aggregate', { continued: true });
    doc.text('    $1,240.00', { align: 'right' });
    doc.moveDown(0.5).fontSize(10).text('Total: $1,240.00', { align: 'right' });
    doc.end();
  });

  const buf = Buffer.concat(chunks);
  await writeFile(target, buf);

  if (!buf.subarray(0, 4).equals(Buffer.from('%PDF'))) {
    console.error('FAIL: output does not start with %PDF magic header');
    process.exit(2);
  }
  console.log(`OK: wrote ${target} (${buf.length} bytes, valid PDF header)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
