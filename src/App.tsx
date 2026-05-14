import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ClerkProvider } from '@clerk/clerk-react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import theme from './theme';
import Layout from './components/Layout';

// Route-level code splitting: each page ships in its own JS chunk.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const EmployeeDashboard = lazy(() => import('./pages/EmployeeDashboard'));
const Login = lazy(() => import('./pages/Login'));
const Projects = lazy(() => import('./pages/Projects'));
const Clients = lazy(() => import('./pages/Clients'));
const Employees = lazy(() => import('./pages/Employees'));
const Assets = lazy(() => import('./pages/Assets'));
const Timesheets = lazy(() => import('./pages/Timesheets'));
const MyTimesheet = lazy(() => import('./pages/MyTimesheet'));
const DailyReports = lazy(() => import('./pages/DailyReports'));
const MachineChecklists = lazy(() => import('./pages/MachineChecklists'));
const ExportPage = lazy(() => import('./pages/Export'));

function LoadingScreen() {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Typography variant="h6">Loading...</Typography>
    </Box>
  );
}

function ProtectedRoute() {
  const { isSignedIn, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  if (!isSignedIn) return <Navigate to="/login" state={{ from: location }} replace />;

  return (
    <Layout>
      <Suspense fallback={<LoadingScreen />}>
        <Outlet />
      </Suspense>
    </Layout>
  );
}

function AdminRoute() {
  const { employee, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!employee || !['admin', 'manager'].includes(employee.role)) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

function HomeRoute() {
  const { employee } = useAuth();
  if (employee?.role === 'employee') return <EmployeeDashboard />;
  return <Dashboard />;
}

function App() {
  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

  if (!publishableKey) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
          <Box sx={{ maxWidth: 480, textAlign: 'center' }}>
            <Typography variant="h6" gutterBottom>Configuration error</Typography>
            <Typography variant="body2" color="text.secondary">
              Missing <code>VITE_CLERK_PUBLISHABLE_KEY</code>. Set it in your <code>.env</code> file or Vercel project settings.
            </Typography>
          </Box>
        </Box>
      </ThemeProvider>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<LoadingScreen />}>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route element={<ProtectedRoute />}>
                  <Route path="/" element={<HomeRoute />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/my-timesheet" element={<MyTimesheet />} />
                  <Route path="/reports" element={<DailyReports />} />
                  <Route path="/checklists" element={<MachineChecklists />} />
                  <Route element={<AdminRoute />}>
                    <Route path="/projects" element={<Projects />} />
                    <Route path="/clients" element={<Clients />} />
                    <Route path="/employees" element={<Employees />} />
                    <Route path="/assets" element={<Assets />} />
                    <Route path="/timesheets" element={<Timesheets />} />
                    <Route path="/export" element={<ExportPage />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ClerkProvider>
  );
}

export default App;
