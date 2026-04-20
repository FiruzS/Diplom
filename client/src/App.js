import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import Login from './components/Login';
import Dashboard from './pages/Dashboard';
import EquipmentList from './pages/EquipmentList';
import EquipmentDetail from './pages/EquipmentDetail';
import EquipmentForm from './pages/EquipmentForm';
import Equipment3D from './pages/Equipment3D';
import MaintenanceList from './pages/MaintenanceList';
import Reports from './pages/Reports';
import UserManagement from './pages/UserManagement';
import Budget from './pages/Budget';
import MaintenanceRequests from './pages/MaintenanceRequests';
import RepairList from './pages/RepairList';
import RepairApproval from './pages/RepairApproval';
import SuperTechnicianRepairs from './pages/SuperTechnicianRepairs';
import TechnicianTasks from './pages/TechnicianTasks';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
});

// Компонент для защищённых маршрутов
function PrivateRoute({ children, requiredPermission }) {
  const { isAuthenticated, hasPermission, loading } = useAuth();

  if (loading) {
    return <div>Загрузка...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Navigate to="/" />;
  }

  return children;
}

function AppRoutes() {
  const { isAuthenticated, user } = useAuth();

  // Определяем стартовую страницу в зависимости от роли
  const getDefaultRoute = () => {
    if (!user) return '/';
    if (user.role === 'technician') return '/my-tasks';
    if (user.role === 'super_technician') return '/my-tasks'; // Супер-техник сразу видит задачи
    if (user.role === 'viewer') return '/equipment';
    if (user.role === 'manager') return '/maintenance-requests';
    return '/';
  };

  return (
    <Routes>
      <Route 
        path="/login" 
        element={isAuthenticated ? <Navigate to={getDefaultRoute()} /> : <Login />} 
      />
      <Route
        path="/*"
        element={
          <PrivateRoute>
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route 
                  path="/equipment" 
                  element={
                    <PrivateRoute requiredPermission="view_equipment">
                      <EquipmentList />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/equipment/new" 
                  element={
                    <PrivateRoute requiredPermission="create">
                      <EquipmentForm />
                    </PrivateRoute>
                  } 
                />
                <Route path="/equipment/:id" element={<EquipmentDetail />} />
                <Route 
                  path="/equipment/:id/edit" 
                  element={
                    <PrivateRoute requiredPermission="update">
                      <EquipmentForm />
                    </PrivateRoute>
                  } 
                />
                <Route path="/equipment/:id/3d" element={<Equipment3D />} />
                <Route 
                  path="/maintenance" 
                  element={
                    <PrivateRoute requiredPermission="view_maintenance">
                      <MaintenanceList />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/my-tasks" 
                  element={
                    <PrivateRoute requiredPermission="view_maintenance">
                      <TechnicianTasks />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/reports" 
                  element={
                    <PrivateRoute requiredPermission="view_reports">
                      <Reports />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/users" 
                  element={
                    <PrivateRoute requiredPermission="manage_users">
                      <UserManagement />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/budget" 
                  element={
                    <PrivateRoute requiredPermission="manage_budget">
                      <Budget />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/maintenance-requests" 
                  element={
                    <PrivateRoute requiredPermission="manage_budget">
                      <MaintenanceRequests />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/repairs" 
                  element={
                    <PrivateRoute requiredPermission="view_maintenance">
                      <RepairList />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/repair-approval" 
                  element={
                    <PrivateRoute requiredPermission="manage_budget">
                      <RepairApproval />
                    </PrivateRoute>
                  } 
                />
                <Route 
                  path="/super-tech-repairs" 
                  element={
                    <PrivateRoute requiredPermission="view_maintenance">
                      <SuperTechnicianRepairs />
                    </PrivateRoute>
                  } 
                />
              </Routes>
            </Layout>
          </PrivateRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
