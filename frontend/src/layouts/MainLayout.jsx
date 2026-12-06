import { useCallback, useEffect, useRef, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { NotificationDrawer } from '../components/NotificationDrawer';
import { useAuth } from '../context/AuthContext';
import { useSmartPolling } from '../hooks/useSmartPolling';
import { apiClient } from '../services/api';

export function MainLayout({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const cursorRef = useRef(null);

  // Reset cursor and notifications when user changes or signs out
  useEffect(() => {
    cursorRef.current = null;
    setNotifications([]);
    setUnreadCount(0);
    if (!isAuthenticated) {
      setDrawerOpen(false);
    }
  }, [isAuthenticated, user?.id]);

  const pollNotifications = useCallback(async (signal) => {
    const params = cursorRef.current ? { since: cursorRef.current } : undefined;
    const res = await apiClient.get('/notifications', { params, signal });

    setUnreadCount(res.data.unreadCount);

    if (res.data.notifications.length > 0) {
      setNotifications((prev) => {
        const merged = new Map(prev.map((n) => [n._id, n]));
        for (const incoming of res.data.notifications) {
          merged.set(incoming._id, incoming);
        }
        return Array.from(merged.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
    }

    if (res.data.serverTime) {
      cursorRef.current = res.data.serverTime;
    }
  }, []);

  const { isTabActive, lastSyncedAt } = useSmartPolling({
    enabled: isAuthenticated,
    intervalMs: 5000,
    pollFn: pollNotifications,
  });

  const handleMarkRead = async (id) => {
    await apiClient.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const handleMarkAllRead = async () => {
    await apiClient.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        unreadCount={unreadCount}
        onOpenNotifications={() => setDrawerOpen(true)}
      />

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Sahulat Urban Services Platform · Verified Providers &amp; Tracked Bookings</span>
          <span>Simulated Sahulat Wallet credits are for evaluation only.</span>
        </div>
      </footer>

      <NotificationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        lastSyncedAt={lastSyncedAt}
        isTabActive={isTabActive}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
      />
    </div>
  );
}
