import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';

// Protected routes. Server-side RBAC + RLS still enforce; UI hiding not authz. No fake auth.
export function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { session, loading, roles: myRoles } = useAuth();
  if (loading) return <p className="p-6">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (roles && !roles.some((r) => myRoles.includes(r))) return <Navigate to="/app" replace />;
  return <>{children}</>;
}
