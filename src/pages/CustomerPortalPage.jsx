import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { ReceiptModal } from '../components/ReceiptModal';
import { useAuth } from '../context/AuthContext';
import { useSmartPolling } from '../hooks/useSmartPolling';
import { apiClient, extractApiError } from '../services/api';
import {
  BOOKING_STATUSES,
  formatDateTime,
  formatPKR,
  getStatusStyles,
  SERVICE_AREAS,
  SERVICE_CATEGORIES,
} from '../utils/types';

export function CustomerPortalPage() {
  const { user, updateWalletBalanceLocal } = useAuth();
  const location = useLocation();
  const prefill = location.state || null;

  const [bookings, setBookings] = useState([]);
  const [verifiedProviders, setVerifiedProviders] = useState([]);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [transactions, setTransactions] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');

  const [loadingBookings, setLoadingBookings] = useState(true);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [payingBookingId, setPayingBookingId] = useState(null);
  const [topUpAmount, setTopUpAmount] = useState('5000');
  const [toppingUp, setToppingUp] = useState(false);

  // Store stable idempotency keys per booking ID to prevent accidental double charging on retries
  const [paymentKeys, setPaymentKeys] = useState({});

  const defaultDateTime = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 16);

  const bookingForm = useForm({
    defaultValues: {
      category: prefill?.category || 'AC & HVAC',
      area: prefill?.area || user?.area || 'Gulberg',
      address: '',
      scheduledFor: defaultDateTime,
      description: '',
      estimatedAmount: prefill?.estimatedAmount || 2000,
      preferredProviderUserId: prefill?.preferredProviderUserId || '',
    },
  });

  const loadWalletAndProviders = useCallback(async () => {
    try {
      const [walletRes, providersRes] = await Promise.all([
        apiClient.get('/wallet'),
        apiClient.get('/providers'),
      ]);
      setWalletBalance(walletRes.data.balance);
      updateWalletBalanceLocal(walletRes.data.balance);
      setTransactions(walletRes.data.transactions);
      setReceipts(walletRes.data.receipts);
      setVerifiedProviders(providersRes.data.providers);
    } catch {
      // Handled gracefully
    }
  }, [updateWalletBalanceLocal]);

  useEffect(() => {
    void loadWalletAndProviders();
  }, [loadWalletAndProviders]);

  const pollBookings = useCallback(async (signal) => {
    const res = await apiClient.get('/bookings', { signal });
    setBookings(res.data.bookings);
    setLoadingBookings(false);
  }, []);

  const { isTabActive, lastSyncedAt, isPolling, triggerRefresh } = useSmartPolling({
    enabled: Boolean(user),
    intervalMs: 5000,
    pollFn: pollBookings,
  });

  const onCreateBooking = async (values) => {
    setActionError('');
    setActionSuccess('');
    setSubmittingBooking(true);
    try {
      const res = await apiClient.post('/bookings', {
        ...values,
        estimatedAmount: Number(values.estimatedAmount),
      });
      setBookings((prev) => [res.data.booking, ...prev]);
      setExpandedId(res.data.booking._id);
      setActionSuccess(
        `Booking ${res.data.booking.trackingNumber} created and dispatched to verified providers.`
      );
      bookingForm.reset({
        ...values,
        address: '',
        description: '',
        preferredProviderUserId: '',
      });
    } catch (err) {
      setActionError(extractApiError(err));
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setActionError('');
    setActionSuccess('');
    try {
      const res = await apiClient.patch(`/bookings/${bookingId}/status`, {
        status: 'Cancelled',
        note: 'Cancelled by customer.',
      });
      setBookings((prev) =>
        prev.map((b) => (b._id === bookingId ? res.data.booking : b))
      );
      setActionSuccess(`Booking ${res.data.booking.trackingNumber} cancelled.`);
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handlePayBooking = async (booking) => {
    setActionError('');
    setActionSuccess('');
    setPayingBookingId(booking._id);

    const existingKey = paymentKeys[booking._id];
    const idempotencyKey =
      existingKey || `pay-${booking._id}-${crypto.randomUUID().slice(0, 12)}`;
    if (!existingKey) {
      setPaymentKeys((prev) => ({ ...prev, [booking._id]: idempotencyKey }));
    }

    try {
      const res = await apiClient.post(
        '/wallet/pay',
        { bookingId: booking._id, idempotencyKey },
        { headers: { 'Idempotency-Key': idempotencyKey } }
      );

      setWalletBalance(res.data.balance);
      updateWalletBalanceLocal(res.data.balance);
      setActiveReceipt(res.data.receipt);
      setActionSuccess(
        `Simulated payment succeeded. Receipt ${res.data.receipt.receiptNumber} issued.`
      );
      await Promise.all([triggerRefresh(), loadWalletAndProviders()]);
    } catch (err) {
      setActionError(extractApiError(err));
    } finally {
      setPayingBookingId(null);
    }
  };

  const handleTopUp = async () => {
    setActionError('');
    setActionSuccess('');
    setToppingUp(true);
    try {
      const res = await apiClient.post('/wallet/topup', {
        amount: Number(topUpAmount),
      });
      setWalletBalance(res.data.balance);
      updateWalletBalanceLocal(res.data.balance);
      setActionSuccess(`Added ${formatPKR(Number(topUpAmount))} in simulated wallet credits.`);
      await loadWalletAndProviders();
    } catch (err) {
      setActionError(extractApiError(err));
    } finally {
      setToppingUp(false);
    }
  };

  const openReceiptForBooking = (booking) => {
    const found = receipts.find(
      (r) => r._id === booking.paymentReceiptId || r.bookingId === booking._id
    );
    if (found) setActiveReceipt(found);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header & Smart Polling Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Customer Workspace</h1>
          <p className="text-sm text-slate-600 mt-1">
            Create tracked service requests, monitor status updates, and settle invoices with Sahulat Wallet.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="tabular-nums">
            {isTabActive ? 'Smart Polling (5s)' : 'Polling paused (tab hidden)'}
            {lastSyncedAt ? ` · Checked ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}
          </span>
          <button
            type="button"
            onClick={() => void triggerRefresh()}
            disabled={isPolling}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPolling ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="mt-6 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="mt-6 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {actionSuccess}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: New Booking + Simulated Wallet */}
        <div className="lg:col-span-5 space-y-6">
          {/* New Booking Form */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900">Request a Service</h2>
            <p className="text-xs text-slate-500 mt-1">
              Generates an <span className="font-mono">SH-2026</span> tracking ID and notifies verified providers.
            </p>

            <form
              onSubmit={bookingForm.handleSubmit(onCreateBooking)}
              className="mt-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    {...bookingForm.register('category', { required: true })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Neighborhood
                  </label>
                  <select
                    {...bookingForm.register('area', { required: true })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SERVICE_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Verified Technician (Optional)
                </label>
                <select
                  {...bookingForm.register('preferredProviderUserId')}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Open request (any verified provider)</option>
                  {verifiedProviders.map((p) => (
                    <option key={p._id} value={p.userId}>
                      {p.fullName} — {p.category} ({p.area})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  {...bookingForm.register('address', {
                    required: 'Street address is required',
                    minLength: { value: 5, message: 'Enter complete address' },
                  })}
                  placeholder="House 14, Street 5, Sector B"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                {bookingForm.formState.errors.address && (
                  <p className="text-xs text-rose-700 mt-1">
                    {bookingForm.formState.errors.address.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Preferred Schedule
                  </label>
                  <input
                    type="datetime-local"
                    {...bookingForm.register('scheduledFor', { required: true })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estimated Budget (PKR)
                  </label>
                  <input
                    type="number"
                    min={300}
                    max={100000}
                    step={100}
                    {...bookingForm.register('estimatedAmount', {
                      required: true,
                      min: 300,
                    })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Problem Description
                </label>
                <textarea
                  rows={3}
                  {...bookingForm.register('description', {
                    required: 'Please describe the issue',
                    minLength: { value: 8, message: 'At least 8 characters' },
                  })}
                  placeholder="Describe the repair or installation needed..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                {bookingForm.formState.errors.description && (
                  <p className="text-xs text-rose-700 mt-1">
                    {bookingForm.formState.errors.description.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submittingBooking}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submittingBooking ? 'Submitting Request...' : 'Submit Booking Request'}
              </button>
            </form>
          </section>

          {/* Simulated Sahulat Wallet */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Wallet className="w-4 h-4 text-teal-700" />
                  <span>Sahulat Wallet (Simulated)</span>
                </div>
                <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
                  {formatPKR(walletBalance)}
                </p>
              </div>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              Simulated evaluation credits only. Payments validate balance and use unique
              idempotency keys so retries never double-charge.
            </p>

            <div className="mt-4 flex items-center gap-2">
              <input
                type="number"
                min={100}
                max={50000}
                step={500}
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                aria-label="Simulated top-up amount"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                disabled={toppingUp}
                onClick={handleTopUp}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{toppingUp ? 'Adding...' : 'Add Test Credits'}</span>
              </button>
            </div>

            {transactions.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Recent Wallet Activity
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {transactions.slice(0, 6).map((txn) => (
                    <div
                      key={txn._id}
                      className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-slate-100 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="text-slate-800 truncate">{txn.description}</p>
                        <p className="text-slate-400 font-mono">{txn.referenceId}</p>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          txn.type === 'credit' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {txn.type === 'credit' ? '+' : '-'}
                        {formatPKR(txn.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Tracked Bookings */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Your Bookings ({bookings.length})
            </h2>
          </div>

          {/* Booking Status Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto">
            {['All', ...BOOKING_STATUSES].map((statusOption) => {
              const count =
                statusOption === 'All'
                  ? bookings.length
                  : bookings.filter((b) => b.status === statusOption).length;
              return (
                <button
                  key={statusOption}
                  type="button"
                  onClick={() => setStatusFilter(statusOption)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === statusOption
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {statusOption} ({count})
                </button>
              );
            })}
          </div>

          {(() => {
            const filteredBookings =
              statusFilter === 'All'
                ? bookings
                : bookings.filter((b) => b.status === statusFilter);

            if (loadingBookings) {
              return (
                <div className="space-y-4">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-40 bg-white border border-slate-200 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              );
            }

            if (filteredBookings.length === 0) {
              return (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                  <p className="text-sm font-semibold text-slate-900">
                    {bookings.length === 0
                      ? 'No bookings yet'
                      : `No bookings with status "${statusFilter}"`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {bookings.length === 0
                      ? 'Use the form on the left to submit your first service request.'
                      : 'Select another status tab above to view your bookings.'}
                  </p>
                </div>
              );
            }

            return filteredBookings.map((booking) => {
              const statusStyle = getStatusStyles(booking.status);
              const isExpanded = expandedId === booking._id;
              const canCancel = booking.status === 'Requested' || booking.status === 'Accepted';
              const canPay =
                booking.paymentStatus === 'Unpaid' &&
                ['Accepted', 'On the way', 'In Progress', 'Completed'].includes(booking.status);

              return (
                <article
                  key={booking._id}
                  className="bg-white border border-slate-200 rounded-xl p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-900">
                          {booking.trackingNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{booking.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{booking.area}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateTime(booking.scheduledFor)}</span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900 mt-1.5">
                        {booking.description}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        {booking.address}
                        {booking.providerName ? ` · Assigned to ${booking.providerName}` : ' · Awaiting verified provider'}
                      </p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                      >
                        {booking.status}
                      </span>
                      <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                        {formatPKR(booking.estimatedAmount)} ·{' '}
                        <span
                          className={
                            booking.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-slate-500'
                          }
                        >
                          {booking.paymentStatus}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="mt-4 pt-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : booking._id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                      <span>
                        Status History ({booking.statusHistory.length})
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/bookings/${booking._id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        <QrCode className="w-3.5 h-3.5 text-teal-700" />
                        <span>Details &amp; QR</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(booking._id)}
                          className="px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 cursor-pointer"
                        >
                          Cancel Booking
                        </button>
                      )}

                      {canPay && (
                        <button
                          type="button"
                          disabled={payingBookingId === booking._id}
                          onClick={() => handlePayBooking(booking)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>
                            {payingBookingId === booking._id
                              ? 'Processing...'
                              : `Pay ${formatPKR(booking.estimatedAmount)}`}
                          </span>
                        </button>
                      )}

                      {booking.paymentStatus === 'Paid' && (
                        <button
                          type="button"
                          onClick={() => openReceiptForBooking(booking)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>View Receipt</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Immutable Append-Only Status History */}
                  {isExpanded && (
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Audit Trail (Append-Only)
                      </p>
                      {booking.statusHistory.map((entry, idx) => (
                        <div
                          key={`${entry.timestamp}-${idx}`}
                          className="flex items-start justify-between gap-4 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{entry.status}</span>
                            <span className="text-slate-500">
                              {' '}
                              — {entry.note} (by {entry.updatedByName}, {entry.updatedByRole})
                            </span>
                          </div>
                          <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            });
          })()}
        </div>
      </div>

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
