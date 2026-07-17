import { Navigate, useLocation } from 'react-router-dom';

import { getCurrentAdmin, getDashboardRoute, isAuthenticated, normalizeRole } from '../services/authSession';

export default function ProtectedRoute({ allowRoles, allowedRoles, children }) {
  const location = useLocation();
  const admin = getCurrentAdmin();
  const roles = (allowRoles || allowedRoles || []).map((role) => normalizeRole(role));

  if (!isAuthenticated() || !admin) {
    return <Navigate replace state={{ from: location.pathname }} to="/login" />;
  }

  const currentRole = normalizeRole(admin?.role);

  if (roles.length && !roles.includes(currentRole)) {
    return <Navigate replace to={getDashboardRoute(admin)} />;
  }

  return children;
}
