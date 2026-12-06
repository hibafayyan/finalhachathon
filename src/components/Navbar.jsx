import { Bell, LogOut, Menu, QrCode, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar({ unreadCount, onOpenNotifications }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const portalPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'provider'
        ? '/provider'
        : '/customer';

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
      isActive ? 'text-teal-700 underline underline-offset-4' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <Link
          to="/"
          className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Sahulat
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7">
          <NavLink to="/" end className={navLinkClass}>
            Services
          </NavLink>
          {(!isAuthenticated || user?.role === 'customer') && (
            <NavLink to="/customer" className={navLinkClass}>
              Customer Portal
            </NavLink>
          )}
          {(!isAuthenticated || user?.role === 'provider') && (
            <NavLink to="/provider" className={navLinkClass}>
              Provider Portal
            </NavLink>
          )}
          {(!isAuthenticated || user?.role === 'admin') && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin Console
            </NavLink>
          )}
          {isAuthenticated && (user?.role === 'provider' || user?.role === 'admin') && (
            <NavLink to="/scanner" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5" />
                <span>Scan QR</span>
              </span>
            </NavLink>
          )}
        </nav>

        {/* Zone 3: Primary Action / Authenticated Account */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isAuthenticated && user ? (
            <>
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Open notifications"
                className="relative inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bell className="w-4 h-4 text-slate-600" />
                <span className="tabular-nums">Alerts ({unreadCount})</span>
              </button>
              <Link
                to={portalPath}
                className="px-3 py-2 text-sm font-medium text-slate-800 hover:text-teal-700 whitespace-nowrap shrink-0"
              >
                {user.name}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 hover:text-rose-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <div className="flex flex-col gap-2">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="py-2 text-sm font-medium text-slate-700"
            >
              Services
            </Link>
            {(!isAuthenticated || user?.role === 'customer') && (
              <Link
                to="/customer"
                onClick={() => setMobileOpen(false)}
                className="py-2 text-sm font-medium text-slate-700"
              >
                Customer Portal
              </Link>
            )}
            {(!isAuthenticated || user?.role === 'provider') && (
              <Link
                to="/provider"
                onClick={() => setMobileOpen(false)}
                className="py-2 text-sm font-medium text-slate-700"
              >
                Provider Portal
              </Link>
            )}
            {(!isAuthenticated || user?.role === 'admin') && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="py-2 text-sm font-medium text-slate-700"
              >
                Admin Console
              </Link>
            )}
            {isAuthenticated && (user?.role === 'provider' || user?.role === 'admin') && (
              <Link
                to="/scanner"
                onClick={() => setMobileOpen(false)}
                className="py-2 text-sm font-medium text-teal-700 inline-flex items-center gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                <span>Scan Booking QR</span>
              </Link>
            )}
          </div>
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
            {isAuthenticated && user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenNotifications();
                  }}
                  className="px-3 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Alerts ({unreadCount})
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-2 text-sm font-medium text-rose-700 border border-rose-200 rounded-lg"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
