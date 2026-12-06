import { dbStore } from '../utils/dataStore.js';

export async function getNotifications(req, res) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const since = typeof req.query.since === 'string' && req.query.since.trim()
    ? req.query.since.trim()
    : undefined;

  const { notifications, unreadCount } = await dbStore.listNotifications(req.user.userId, since);
  res.json({
    notifications,
    unreadCount,
    serverTime: new Date().toISOString(),
  });
}

export async function markNotificationAsRead(req, res) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const updated = await dbStore.markNotificationRead(req.user.userId, req.params.id);
  if (!updated) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }

  res.json({ notification: updated });
}

export async function markAllNotificationsAsRead(req, res) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  await dbStore.markAllNotificationsRead(req.user.userId);
  res.json({ success: true });
}
