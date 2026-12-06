import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const homeForRole =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'provider'
          ? '/provider'
          : '/customer';

    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
          <p className="text-sm text-slate-600 mt-2">
            You are signed in as <span className="font-semibold">{user.role}</span>. This area
            requires {allowedRoles.join(' or ')} permissions.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to={homeForRole}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Go to Your Portal
            </Link>
            <Link
              to="/"
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Back to Services
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
