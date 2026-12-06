import {
  Ban,
  Check,
  ExternalLink,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractApiError } from '../services/api';
import {
  BOOKING_STATUSES,
  formatDateTime,
  formatPKR,
  getStatusStyles,
  SERVICE_AREAS,
  SERVICE_CATEGORIES,
} from '../utils/types';

function BreakdownCard({ title, items }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500 mt-4">No records yet.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 font-medium">{item.label}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {item.count}
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-700 rounded-full transition-all duration-300"
                  style={{ width: `${Math.round((item.count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('providers');
  const [analytics, setAnalytics] = useState(null);
  const [providers, setProviders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const [providerStatusFilter, setProviderStatusFilter] = useState('All');
  const [providerSearch, setProviderSearch] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});

  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');
  const [bookingCategoryFilter, setBookingCategoryFilter] = useState('All');
  const [bookingAreaFilter, setBookingAreaFilter] = useState('All');
  const [bookingSearch, setBookingSearch] = useState('');

  const [userRoleFilter, setUserRoleFilter] = useState('All');
  const [userSearch, setUserSearch] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadAdminData = useCallback(async () => {
    setErrorMsg('');
    try {
      const [analyticsRes, providersRes, bookingsRes, usersRes, reviewsRes] = await Promise.all([
        apiClient.get('/admin/analytics'),
        apiClient.get('/admin/providers', {
          params: {
            status: providerStatusFilter !== 'All' ? providerStatusFilter : undefined,
            search: providerSearch.trim() || undefined,
          },
        }),
        apiClient.get('/admin/bookings', {
          params: {
            status: bookingStatusFilter !== 'All' ? bookingStatusFilter : undefined,
            category: bookingCategoryFilter !== 'All' ? bookingCategoryFilter : undefined,
            area: bookingAreaFilter !== 'All' ? bookingAreaFilter : undefined,
            search: bookingSearch.trim() || undefined,
          },
        }),
        apiClient.get('/admin/users', {
          params: {
            role: userRoleFilter !== 'All' ? userRoleFilter : undefined,
            search: userSearch.trim() || undefined,
          },
        }),
        apiClient.get('/admin/reviews'),
      ]);

      setAnalytics(analyticsRes.data);
      setProviders(providersRes.data.providers);
      setBookings(bookingsRes.data.bookings);
      setUsers(usersRes.data.users);
      setReviews(reviewsRes.data.reviews);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    providerStatusFilter,
    providerSearch,
    bookingStatusFilter,
    bookingCategoryFilter,
    bookingAreaFilter,
    bookingSearch,
    userRoleFilter,
    userSearch,
  ]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleReviewProvider = async (providerId, decision) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const reviewNote = reviewNotes[providerId]?.trim() || '';
      const res = await apiClient.patch(`/admin/providers/${providerId}/review`, {
        decision,
        reviewNote,
      });
      setSuccessMsg(
        `${res.data.provider.fullName} marked as ${res.data.provider.verificationStatus}.`
      );
      await loadAdminData();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const handleCancelBooking = async (booking) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await apiClient.patch(`/bookings/${booking._id}/status`, {
        status: 'Cancelled',
        note: 'Cancelled by platform administrator.',
      });
      setSuccessMsg(`Booking ${booking.trackingNumber} has been cancelled.`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const handleToggleUserStatus = async (target) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const nextActive = !target.isActive;
      await apiClient.patch(`/admin/users/${target.id}/status`, {
        isActive: nextActive,
      });
      setSuccessMsg(
        `${target.name} account ${nextActive ? 'reactivated' : 'suspended'}.`
      );
      await loadAdminData();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const handleDeleteReview = async (review) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await apiClient.delete(`/admin/reviews/${review._id}`);
      setSuccessMsg(`Review for ${review.trackingNumber} removed.`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Operations Console
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage platform users, verify providers, inspect bookings &amp; QR codes, and moderate customer reviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/scanner"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan Booking QR</span>
          </Link>

          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {successMsg}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Bookings</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
            {analytics?.totals.totalBookings ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {analytics?.totals.activeBookings ?? 0} active ·{' '}
            {analytics?.totals.completedBookings ?? 0} completed
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Platform Users</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
            {analytics?.totals.totalUsers ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {analytics?.totals.totalCustomers ?? 0} customers ·{' '}
            {analytics?.totals.totalProviders ?? 0} providers
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Verified Providers</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
            {analytics?.totals.verifiedProviders ?? 0}
          </p>
          <p className="text-xs text-amber-700 mt-1 tabular-nums">
            {analytics?.totals.pendingProviders ?? 0} awaiting review
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Customer Reviews</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
            {analytics?.totals.totalReviews ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Avg rating:{' '}
            {analytics?.totals.averageRating
              ? `${analytics.totals.averageRating.toFixed(1)} / 5`
              : 'N/A'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Simulated Revenue</p>
          <p className="text-2xl font-bold font-mono text-teal-800 tabular-nums mt-1">
            {formatPKR(analytics?.totals.simulatedRevenue ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {analytics?.totals.totalReceipts ?? 0} receipt(s) ·{' '}
            {analytics?.byArea.length ?? 0} areas
          </p>
        </div>
      </section>

      {/* Latest Bookings + Analytics Breakdowns */}
      <section className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Latest Bookings</h3>
            <button
              type="button"
              onClick={() => setActiveTab('bookings')}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {!analytics?.latestBookings || analytics.latestBookings.length === 0 ? (
            <p className="text-xs text-slate-500 mt-4">No bookings yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {analytics.latestBookings.map((lb) => {
                const st = getStatusStyles(lb.status);
                return (
                  <Link
                    key={lb._id}
                    to={`/bookings/${lb._id}`}
                    className="block p-2.5 rounded-lg border border-slate-200 hover:border-teal-600 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {lb.trackingNumber}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[11px] font-semibold rounded border ${st.bg} ${st.text} ${st.border}`}
                      >
                        {lb.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 truncate">
                      {lb.category} · {lb.customerName}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <BreakdownCard title="Bookings by Status" items={analytics?.byStatus ?? []} />
        <BreakdownCard title="Bookings by Category" items={analytics?.byCategory ?? []} />
        <BreakdownCard title="Bookings by Area" items={analytics?.byArea ?? []} />
      </section>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'providers', label: `Providers (${providers.length})` },
          { key: 'bookings', label: `Bookings (${bookings.length})` },
          { key: 'users', label: `Users (${users.length})` },
          { key: 'reviews', label: `Reviews (${reviews.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              activeTab === tab.key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Providers Tab */}
      {activeTab === 'providers' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Provider Verification &amp; Directory
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect submitted CNIC/certificates and grant or reject the Verified Provider badge.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-auto">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={providerSearch}
                  onChange={(e) => setProviderSearch(e.target.value)}
                  placeholder="Search provider..."
                  className="w-full sm:w-48 pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {['All', 'pending', 'verified', 'rejected'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setProviderStatusFilter(st)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      providerStatusFilter === st
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-200">
            {loading ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Loading applications...
              </div>
            ) : providers.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No provider applications match this filter.
              </div>
            ) : (
              providers.map((prv) => (
                <div
                  key={prv._id}
                  className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{prv.fullName}</h3>
                      <span className="text-xs text-slate-500">
                        {prv.category} · {prv.area} · {prv.experienceYears} yrs ·{' '}
                        <span className="font-mono">{formatPKR(prv.baseRate)}</span>
                      </span>
                      {prv.verificationStatus === 'verified' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
                          <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                          Verified
                        </span>
                      ) : (
                        <span
                          className={`text-xs font-semibold capitalize ${
                            prv.verificationStatus === 'pending'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {prv.verificationStatus}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 max-w-2xl">{prv.bio}</p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {prv.documents.map((doc, idx) => (
                        <a
                          key={`${doc.publicId}-${idx}`}
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{doc.label || doc.originalName}</span>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={reviewNotes[prv._id] ?? prv.reviewNote ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [prv._id]: e.target.value }))
                      }
                      placeholder="Admin review note..."
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-full sm:w-52"
                    />
                    <button
                      type="button"
                      onClick={() => handleReviewProvider(prv._id, 'verified')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewProvider(prv._id, 'rejected')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Bookings Tab */}
      {activeTab === 'bookings' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">
              All Platform Bookings ({bookings.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-auto">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Tracking ID or customer..."
                  className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-full sm:w-48"
                />
              </div>

              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="All">All Statuses</option>
                {BOOKING_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={bookingCategoryFilter}
                onChange={(e) => setBookingCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="All">All Categories</option>
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={bookingAreaFilter}
                onChange={(e) => setBookingAreaFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="All">All Areas</option>
                {SERVICE_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Tracking ID</th>
                  <th className="py-2.5 pr-4 font-medium">Service &amp; Area</th>
                  <th className="py-2.5 pr-4 font-medium">Customer</th>
                  <th className="py-2.5 pr-4 font-medium">Provider</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Updated</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-slate-500">
                      No bookings found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => {
                    const style = getStatusStyles(b.status);
                    const canCancel = !['Completed', 'Cancelled'].includes(b.status);
                    return (
                      <tr key={b._id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {b.trackingNumber}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-slate-900">{b.category}</div>
                          <div className="text-slate-500">{b.area}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="text-slate-700 font-medium">{b.customerName}</div>
                          {b.customerPhone && (
                            <div className="text-slate-500 font-mono">{b.customerPhone}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700">
                          {b.providerName || 'Unassigned'}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded border ${style.bg} ${style.text} ${style.border}`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs font-mono text-right tabular-nums whitespace-nowrap">
                          {formatPKR(b.estimatedAmount)} · {b.paymentStatus}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                          {formatDateTime(b.updatedAt)}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/bookings/${b._id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 border border-teal-200 rounded-md hover:bg-teal-50"
                            >
                              <QrCode className="w-3 h-3" />
                              <span>Open</span>
                            </Link>
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => void handleCancelBooking(b)}
                                className="px-2.5 py-1 text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50 cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Registered Platform Users ({users.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect customer, provider, and administrator accounts and manage access status.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-auto">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Name, email, or area..."
                  className="w-full sm:w-52 pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {['All', 'customer', 'provider', 'admin'].map((rl) => (
                  <button
                    key={rl}
                    type="button"
                    onClick={() => setUserRoleFilter(rl)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      userRoleFilter === rl
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">User</th>
                  <th className="py-2.5 pr-4 font-medium">Role</th>
                  <th className="py-2.5 pr-4 font-medium">Area &amp; Contact</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Bookings</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Wallet</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                      No users match the selected filters.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 text-xs">
                        <div className="font-semibold text-slate-900">{u.name}</div>
                        <div className="text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs capitalize font-medium text-slate-700">
                        {u.role}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <div className="text-slate-700">{u.area || 'N/A'}</div>
                        <div className="text-slate-500 font-mono">{u.phone || '—'}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-right tabular-nums">
                        {u.bookingCount}
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-right tabular-nums whitespace-nowrap">
                        {formatPKR(u.walletBalance)}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <span
                          className={`inline-flex px-2 py-0.5 font-semibold rounded border ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {u.role === 'admin' ? (
                          <span className="text-xs text-slate-400">Protected</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleToggleUserStatus(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                              u.isActive
                                ? 'text-rose-700 border-rose-200 hover:bg-rose-50'
                                : 'text-teal-700 border-teal-200 hover:bg-teal-50'
                            }`}
                          >
                            {u.isActive ? (
                              <>
                                <Ban className="w-3 h-3" />
                                <span>Suspend</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3 h-3" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Reviews Tab */}
      {activeTab === 'reviews' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="pb-4 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">
              Customer Service Reviews ({reviews.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified post-completion feedback linked to tracking numbers and providers.
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-200">
            {reviews.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No customer reviews have been submitted yet.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev._id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Link
                        to={`/bookings/${rev.bookingId}`}
                        className="font-mono font-semibold text-teal-700 hover:underline"
                      >
                        {rev.trackingNumber}
                      </Link>
                      <span className="text-slate-400">·</span>
                      <span className="font-medium text-slate-800">{rev.category}</span>
                      {rev.providerName && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600">Provider: {rev.providerName}</span>
                        </>
                      )}
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>{rev.rating}/5</span>
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{rev.comment}</p>
                    <p className="text-xs text-slate-500">
                      By {rev.customerName} on {formatDateTime(rev.createdAt)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteReview(rev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 w-fit cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
