import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { GuestOnly, RequireAuth } from './components/guards';
import { LandingPage } from './pages/LandingPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyProjectsPage } from './pages/MyProjectsPage';
import { ProjectFormPage } from './pages/ProjectFormPage';
import { ManageProposalsPage } from './pages/ManageProposalsPage';
import { MyProposalsPage } from './pages/MyProposalsPage';
import { SettingsPage } from './pages/SettingsPage';
import { FreelancerProfilePage } from './pages/FreelancerProfilePage';
import { ClientProfilePage } from './pages/ClientProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { InboxPage } from './pages/InboxPage';
import { AssistantPage } from './pages/AssistantPage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<LandingPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="freelancers/:userId" element={<FreelancerProfilePage />} />
              <Route path="clients/:userId" element={<ClientProfilePage />} />

              <Route
                path="login"
                element={
                  <GuestOnly>
                    <LoginPage />
                  </GuestOnly>
                }
              />
              <Route
                path="register"
                element={
                  <GuestOnly>
                    <RegisterPage />
                  </GuestOnly>
                }
              />

              <Route
                path="dashboard"
                element={
                  <RequireAuth>
                    <DashboardPage />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/projects"
                element={
                  <RequireAuth roles={['CLIENT', 'ADMIN']}>
                    <MyProjectsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/projects/new"
                element={
                  <RequireAuth roles={['CLIENT']}>
                    <ProjectFormPage />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/projects/:projectId/edit"
                element={
                  <RequireAuth roles={['CLIENT']}>
                    <ProjectFormPage />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/projects/:projectId/proposals"
                element={
                  <RequireAuth roles={['CLIENT', 'ADMIN']}>
                    <ManageProposalsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/proposals"
                element={
                  <RequireAuth roles={['FREELANCER', 'ADMIN']}>
                    <MyProposalsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="settings"
                element={
                  <RequireAuth>
                    <SettingsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="notifications"
                element={
                  <RequireAuth>
                    <NotificationsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="inbox"
                element={
                  <RequireAuth>
                    <InboxPage />
                  </RequireAuth>
                }
              />
              <Route
                path="inbox/:conversationId"
                element={
                  <RequireAuth>
                    <InboxPage />
                  </RequireAuth>
                }
              />
              <Route
                path="assistant"
                element={
                  <RequireAuth>
                    <AssistantPage />
                  </RequireAuth>
                }
              />
              <Route
                path="admin"
                element={
                  <RequireAuth roles={['ADMIN']}>
                    <AdminPage />
                  </RequireAuth>
                }
              />

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
