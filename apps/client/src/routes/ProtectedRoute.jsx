import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export function ProtectedRoute({ children }) {
  const { ready, user } = useAuth();
  const loc = useLocation();
  if (!ready) {
    return (
      <div className="grid place-items-center min-h-svh text-muted-foreground text-sm">
        Cargando…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return children;
}
