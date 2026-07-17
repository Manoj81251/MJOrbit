import { Navigate, useLocation } from 'react-router-dom';

import { getCurrentAdmin, getDashboardRoute, isAuthenticated } from '../services/authSession';

export default function AdminPanelRoute({ children }) {
  const location = useLocation();
  const admin = getCurrentAdmin();

  if (!isAuthenticated() || !admin) {
    return <Navigate replace state={{ from: location.pathname }} to="/login" />;
  }

  if (admin.role !== 'super_admin') {
    return <Navigate replace to={getDashboardRoute(admin)} />;
  }

  return children;
}
