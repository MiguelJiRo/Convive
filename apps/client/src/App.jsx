import { Navigate, Route, Routes } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/Login';
import { RegisterPage } from '@/pages/Register';
import { OnboardingPage } from '@/pages/Onboarding';
import { DashboardPage } from '@/pages/Dashboard';
import { TasksPage } from '@/pages/Tasks';
import { RecurringTasksPage } from '@/pages/RecurringTasks';
import { NotificationsPage } from '@/pages/Notifications';
import { HouseholdsPage } from '@/pages/Households';
import { SettingsPage } from '@/pages/Settings';
import { ModulesPage } from '@/pages/Modules';
import { TelegramPage } from '@/pages/Telegram';
import { syncModulesFromBackend } from '@/plugins/loader';
import { useRegisteredRoutes } from '@/plugins/registry';

function HouseholdGate({ children }) {
  const { ready, user, households } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (households.length === 0) return <Navigate to="/onboarding" replace />;
  return children;
}

export default function App() {
  const { user, activeHousehold } = useAuth();
  const moduleRoutes = useRegisteredRoutes();

  useEffect(() => {
    if (user && activeHousehold) syncModulesFromBackend();
  }, [user, activeHousehold]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <HouseholdGate>
              <AppLayout />
            </HouseholdGate>
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="recurring-tasks" element={<RecurringTasksPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="households" element={<HouseholdsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/modules" element={<ModulesPage />} />
        <Route path="telegram" element={<TelegramPage />} />
        {moduleRoutes.map((r) => (
          <Route
            key={r.path}
            path={r.path.replace(/^\//, '')}
            element={r.element}
          />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
