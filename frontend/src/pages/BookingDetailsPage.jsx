import {
  ArrowLeft,
  Calendar,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookingQrCard } from '../components/BookingQrCard';
import { useAuth } from '../context/AuthContext';
import { apiClient, extractApiError } from '../services/api';
import { formatDateTime, formatPKR, getStatusStyles } from '../utils/types';

export function BookingDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');

  const loadBooking = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get(`/bookings/${id}`);
      setBooking(res.data.booking);
      setReview(res.data.review || null);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadBooking();
  }, [loadBooking]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!booking) return;
    setSubmittingReview(true);
    setReviewMsg('');
    setError('');
    try {
      const res = await apiClient.post(`/bookings/${booking._id}/review`, {
        rating,
        comment,
      });
      setReview(res.data.review);
      setComment('');
      setReviewMsg('Thank you! Your review has been saved.');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmittingReview(false);
    }
  };

  const backHref =
    user?.role === 'admin' ? '/admin' : user?.role === 'provider' ? '/provider' : '/customer';

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-4">
        <div className="h-10 w-40 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="text-lg font-bold text-slate-900">Booking Unavailable</h1>
          <p className="text-sm text-rose-700 mt-2">{error || 'Booking could not be found.'}</p>
          <Link
            to={backHref}
            className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Workspace</span>
          </Link>
        </div>
      </div>
    );
  }

  const statusStyle = getStatusStyles(booking.status);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <Link
            to={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Workspace</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <h1 className="text-2xl font-bold font-mono text-slate-900">
              {booking.trackingNumber}
            </h1>
            <span
              className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
            >
              {booking.status}
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {booking.category} · {booking.area}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="text-xs text-slate-500">Estimated Budget</p>
          <p className="text-xl font-bold font-mono text-slate-900 tabular-nums">
            {formatPKR(booking.estimatedAmount)}
          </p>
          <p
            className={`text-xs font-semibold mt-0.5 ${
              booking.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            Payment: {booking.paymentStatus}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
          {error}
        </div>
      )}
      {reviewMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {reviewMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Details & Status History */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Service Request Details</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{booking.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 text-xs">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Neighborhood &amp; Address</p>
                  <p className="text-slate-600 mt-0.5">
                    {booking.area} — {booking.address}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Preferred Schedule</p>
                  <p className="text-slate-600 mt-0.5 tabular-nums">
                    {formatDateTime(booking.scheduledFor)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Customer Contact</p>
                  <p className="text-slate-600 mt-0.5">{booking.customerName}</p>
                  {(booking.customerPhone || booking.customerEmail) && (
                    <p className="text-slate-500 mt-0.5">
                      {[booking.customerPhone, booking.customerEmail].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Assigned Technician</p>
                  <p className="text-slate-600 mt-0.5">
                    {booking.providerName ? (
                      <span className="inline-flex items-center gap-1">
                        <span>{booking.providerName}</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                      </span>
                    ) : (
                      'Awaiting verified provider'
                    )}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Status History */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Booking Status History ({booking.statusHistory.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Append-only milestone timeline recorded on the server.
            </p>

            <div className="mt-4 space-y-3">
              {booking.statusHistory.map((entry, idx) => (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{entry.status}</span>
                    <span className="text-slate-600">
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
          </section>

          {/* Customer Review Section */}
          {booking.status === 'Completed' && (
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900">Service Review</h2>
              {review ? (
                <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: review.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                    <span className="ml-1.5 text-xs font-semibold text-slate-800">
                      {review.rating}/5
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{review.comment}</p>
                  <p className="text-xs text-slate-400">
                    Submitted by {review.customerName} on {formatDateTime(review.createdAt)}
                  </p>
                </div>
              ) : user?.role === 'customer' ? (
                <form onSubmit={handleSubmitReview} className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Rating (1 to 5)
                    </label>
                    <select
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      {[5, 4, 3, 2, 1].map((val) => (
                        <option key={val} value={val}>
                          {val} Star{val > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Feedback Comment
                    </label>
                    <textarea
                      rows={2}
                      required
                      minLength={4}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share your experience with the technician..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    {submittingReview ? 'Submitting Review...' : 'Submit Review'}
                  </button>
                </form>
              ) : (
                <p className="text-xs text-slate-500 mt-2">
                  No customer review submitted for this booking yet.
                </p>
              )}
            </section>
          )}
        </div>

        {/* Right QR Code Card */}
        <div className="lg:col-span-5">
          <BookingQrCard trackingNumber={booking.trackingNumber} />
        </div>
      </div>
    </div>
  );
}
