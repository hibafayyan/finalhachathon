import { Check, CheckCheck, X } from 'lucide-react';
import { formatDateTime } from '../utils/types';

export function NotificationDrawer({
  open,
  onClose,
  notifications,
  unreadCount,
  lastSyncedAt,
  isTabActive,
  onMarkRead,
  onMarkAllRead,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Notifications</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {unreadCount} unread · {isTabActive ? 'Smart Polling (5s)' : 'Paused (tab inactive)'}
              {lastSyncedAt ? ` · Updated ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 rounded-md hover:bg-teal-50 cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {notifications.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700">No notifications yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Booking status updates, job alerts, and payment receipts will appear here automatically.
              </p>
            </div>
          ) : (
            notifications.map((note) => (
              <div
                key={note._id}
                className={`px-5 py-4 transition-colors ${note.isRead ? 'bg-white' : 'bg-teal-50/40'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {note.isRead ? 'Read' : 'Unread'}
                      </span>
                      {note.trackingNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-700">{note.trackingNumber}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTime(note.createdAt)}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 mt-1">{note.title}</h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{note.message}</p>
                  </div>
                  {!note.isRead && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(note._id)}
                      title="Mark as read"
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Read</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
