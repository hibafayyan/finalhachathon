import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSmartPolling } from '../hooks/useSmartPolling';
import { apiClient, extractApiError } from '../services/api';
import {
  formatDateTime,
  formatPKR,
  getStatusStyles,
  SERVICE_AREAS,
  SERVICE_CATEGORIES,
} from '../utils/types';

const NEXT_STATUS_ACTION = {
  Accepted: { next: 'On the way', label: 'Mark On the way' },
  'On the way': { next: 'In Progress', label: 'Start Work (In Progress)' },
  'In Progress': { next: 'Completed', label: 'Mark Completed' },
};

export function ProviderPortalPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [availableJobs, setAvailableJobs] = useState([]);
  const [assignedBookings, setAssignedBookings] = useState([]);
  const [walletBalance, setWalletBalance] = useState(0);

  const [selectedFiles, setSelectedFiles] = useState(null);
  const [submittingApp, setSubmittingApp] = useState(false);
  const [statusNotes, setStatusNotes] = useState({});
  const [busyBookingId, setBusyBookingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const appForm = useForm({
    defaultValues: {
      fullName: user?.name || '',
      category: 'AC & HVAC',
      area: user?.area || 'Gulberg',
      experienceYears: 3,
      baseRate: 1800,
      bio: '',
    },
  });

  const loadProviderContext = useCallback(async () => {
    try {
      const [profileRes, walletRes] = await Promise.all([
        apiClient.get('/providers/me'),
        apiClient.get('/wallet'),
      ]);
      const prof = profileRes.data.profile;
      setProfile(prof);
      setWalletBalance(walletRes.data.balance);
      if (prof) {
        appForm.reset({
          fullName: prof.fullName,
          category: prof.category,
          area: prof.area,
          experienceYears: prof.experienceYears,
          baseRate: prof.baseRate,
          bio: prof.bio,
        });
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoadingProfile(false);
    }
  }, [appForm]);

  useEffect(() => {
    void loadProviderContext();
  }, [loadProviderContext]);

  const isVerified = profile?.verificationStatus === 'verified';

  const pollJobsAndAssigned = useCallback(
    async (signal) => {
      const assignedRes = await apiClient.get('/bookings', {
        signal,
      });
      setAssignedBookings(assignedRes.data.bookings);

      if (isVerified) {
        const jobsRes = await apiClient.get('/bookings/available', { signal });
        setAvailableJobs(jobsRes.data.jobs);
      } else {
        setAvailableJobs([]);
      }
    },
    [isVerified]
  );

  const { isTabActive, lastSyncedAt, isPolling, triggerRefresh } = useSmartPolling({
    enabled: Boolean(user),
    intervalMs: 5000,
    pollFn: pollJobsAndAssigned,
  });

  const onSubmitApplication = async (values) => {
    setErrorMsg('');
    setSuccessMsg('');
    setSubmittingApp(true);

    try {
      const formData = new FormData();
      formData.append('fullName', values.fullName);
      formData.append('category', values.category);
      formData.append('area', values.area);
      formData.append('experienceYears', String(values.experienceYears));
      formData.append('baseRate', String(values.baseRate));
      formData.append('bio', values.bio);

      if (selectedFiles && selectedFiles.length > 0) {
        Array.from(selectedFiles).forEach((file) => {
          formData.append('documents', file);
        });
      }

      const res = await apiClient.post('/providers/apply', formData);
      setProfile(res.data.profile);
      setSelectedFiles(null);
      setSuccessMsg(res.data.message);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleUpdateBooking = async (bookingId, nextStatus) => {
    setErrorMsg('');
    setSuccessMsg('');
    setBusyBookingId(bookingId);
    try {
      const note = statusNotes[bookingId]?.trim();
      const res = await apiClient.patch(`/bookings/${bookingId}/status`, {
        status: nextStatus,
        note,
      });
      setSuccessMsg(
        `Updated ${res.data.booking.trackingNumber} to "${res.data.booking.status}".`
      );
      setStatusNotes((prev) => ({ ...prev, [bookingId]: '' }));
      await triggerRefresh();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setBusyBookingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Provider Workspace
            </h1>
            {isVerified && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <span>Verified Provider</span>
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Submit verification credentials, poll open job alerts, and update assigned booking milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            Earnings: {formatPKR(walletBalance)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {isTabActive ? 'Smart Polling (5s)' : 'Paused (tab inactive)'}
            {lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}
          </span>
          <Link
            to="/scanner"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan Booking QR</span>
          </Link>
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

      {errorMsg && (
        <div className="mt-6 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="mt-6 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {successMsg}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Provider Verification Application */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Verification Application
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload CNIC and trade certificates (Multer + Cloudinary).
                </p>
              </div>
              {!loadingProfile && (
                <div className="text-xs font-semibold shrink-0">
                  {profile?.verificationStatus === 'verified' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Verified
                    </span>
                  ) : profile?.verificationStatus === 'pending' ? (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <Clock className="w-4 h-4" />
                      Pending Review
                    </span>
                  ) : profile?.verificationStatus === 'rejected' ? (
                    <span className="inline-flex items-center gap-1 text-rose-700">
                      <AlertCircle className="w-4 h-4" />
                      Revision Needed
                    </span>
                  ) : (
                    <span className="text-slate-500">Not Submitted</span>
                  )}
                </div>
              )}
            </div>

            {profile?.reviewNote && (
              <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                <span className="font-semibold">Admin Review Note:</span> {profile.reviewNote}
              </div>
            )}

            <form
              onSubmit={appForm.handleSubmit(onSubmitApplication)}
              className="mt-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  {...appForm.register('fullName', { required: true })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Trade Category
                  </label>
                  <select
                    {...appForm.register('category')}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SERVICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Area
                  </label>
                  <select
                    {...appForm.register('area')}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SERVICE_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Experience (Years)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    {...appForm.register('experienceYears', { valueAsNumber: true })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Base Visit Rate (PKR)
                  </label>
                  <input
                    type="number"
                    min={300}
                    max={100000}
                    step={100}
                    {...appForm.register('baseRate', { valueAsNumber: true })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Skills &amp; Experience Summary
                </label>
                <textarea
                  rows={3}
                  {...appForm.register('bio')}
                  placeholder="Describe your certifications, tools, and repair specialties..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Verification Documents (JPG, PNG, WebP, or PDF, max 5MB)
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-medium text-slate-700">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span>
                    {selectedFiles && selectedFiles.length > 0
                      ? `${selectedFiles.length} file(s) selected`
                      : 'Choose CNIC / Trade Certificate files'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={(e) => setSelectedFiles(e.target.files)}
                    className="hidden"
                  />
                </label>

                {profile?.documents && profile.documents.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs font-medium text-slate-600">Submitted Documents:</p>
                    {profile.documents.map((doc, i) => (
                      <a
                        key={`${doc.publicId}-${i}`}
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 text-xs text-teal-700 hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {doc.label} ({doc.originalName})
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submittingApp}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submittingApp
                  ? 'Uploading & Submitting...'
                  : profile
                    ? 'Update Application'
                    : 'Submit for Verification'}
              </button>
            </form>
          </section>
        </div>

        {/* Right: Job Alerts + Assigned Jobs */}
        <div className="lg:col-span-7 space-y-8">
          {/* Open Job Alerts */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Available Job Alerts ({availableJobs.length})
              </h2>
              <span className="text-xs text-slate-500">
                {isVerified ? 'Live Smart Polling feed' : 'Requires Admin verification'}
              </span>
            </div>

            {!isVerified ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                Your provider profile must be approved by an Admin before you can view and accept
                open customer requests. Submit your documents on the left to begin verification.
              </div>
            ) : availableJobs.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                <p className="text-sm font-medium text-slate-800">No open requests right now</p>
                <p className="text-xs text-slate-500 mt-1">
                  New customer requests will appear here automatically every 5 seconds.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {availableJobs.map((job) => (
                  <article
                    key={job._id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-900">
                          {job.trackingNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{job.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{job.area}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateTime(job.scheduledFor)}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-1.5">
                        {job.description}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Customer: {job.customerName} · {job.address}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <span className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                        {formatPKR(job.estimatedAmount)}
                      </span>
                      <button
                        type="button"
                        disabled={busyBookingId === job._id}
                        onClick={() => handleUpdateBooking(job._id, 'Accepted')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        {busyBookingId === job._id ? 'Accepting...' : 'Accept Job'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Assigned Jobs Lifecycle */}
          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">
              Your Assigned Jobs ({assignedBookings.length})
            </h2>

            {assignedBookings.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                <p className="text-sm font-medium text-slate-800">No assigned jobs yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Accepted bookings will appear here so you can update travel and completion status.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {assignedBookings.map((booking) => {
                  const statusStyle = getStatusStyles(booking.status);
                  const nextAction = NEXT_STATUS_ACTION[booking.status];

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
                          <h3 className="text-base font-semibold text-slate-900 mt-1">
                            {booking.description}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1">
                            Customer: {booking.customerName}
                            {booking.customerPhone ? ` · ${booking.customerPhone}` : ''}
                            {booking.customerEmail ? ` · ${booking.customerEmail}` : ''}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{booking.address}</p>
                        </div>

                        <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                          >
                            {booking.status}
                          </span>
                          <span className="text-xs font-mono text-slate-700 tabular-nums">
                            {formatPKR(booking.estimatedAmount)} · {booking.paymentStatus}
                          </span>
                          <Link
                            to={`/bookings/${booking._id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                          >
                            <span>Full Details</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      {nextAction && (
                        <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                          <input
                            type="text"
                            value={statusNotes[booking._id] || ''}
                            onChange={(e) =>
                              setStatusNotes((prev) => ({
                                ...prev,
                                [booking._id]: e.target.value,
                              }))
                            }
                            placeholder="Optional progress note (e.g. Arriving in 15 mins)"
                            className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                          <button
                            type="button"
                            disabled={busyBookingId === booking._id}
                            onClick={() => handleUpdateBooking(booking._id, nextAction.next)}
                            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {busyBookingId === booking._id ? 'Updating...' : nextAction.label}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
