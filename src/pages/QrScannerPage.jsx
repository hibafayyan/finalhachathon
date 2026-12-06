import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, extractApiError } from '../services/api';
import { formatDateTime, formatPKR, getStatusStyles } from '../utils/types';

export function QrScannerPage() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const verifyingLockRef = useRef(false);

  const [cameraState, setCameraState] = useState('idle');
  const [cameraMessage, setCameraMessage] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [lastScannedRaw, setLastScannedRaw] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [result, setResult] = useState(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState((prev) => (prev === 'scanning' || prev === 'requesting' ? 'idle' : prev));
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const verifyWithBackend = useCallback(async (qrData) => {
    if (verifyingLockRef.current) return;
    verifyingLockRef.current = true;
    setVerifying(true);
    setVerifyError('');
    setResult(null);
    setLastScannedRaw(qrData);

    try {
      const res = await apiClient.post('/bookings/verify-qr', {
        qrData,
      });
      setResult(res.data);
    } catch (err) {
      setVerifyError(extractApiError(err));
    } finally {
      setVerifying(false);
      verifyingLockRef.current = false;
    }
  }, []);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (decoded && decoded.data) {
          stopCamera();
          void verifyWithBackend(decoded.data);
          return;
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [stopCamera, verifyWithBackend]);

  const startCamera = async () => {
    setVerifyError('');
    setCameraMessage('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState('unsupported');
      setCameraMessage(
        'Camera access is unavailable in this browser context (HTTPS or localhost required). Use manual tracking search or upload a QR image below.'
      );
      return;
    }

    stopCamera();
    setCameraState('requesting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState('scanning');
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setCameraState('permission-denied');
        setCameraMessage(
          'Camera permission was denied. Allow camera access in your browser settings or use manual tracking search / QR image upload.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setCameraState('no-camera');
        setCameraMessage(
          'No camera device was detected on this system. Use manual tracking search or upload a downloaded booking QR PNG.'
        );
      } else {
        setCameraState('unsupported');
        setCameraMessage(
          'Could not initialize camera stream. You can still verify bookings by uploading a QR image or entering the tracking number manually.'
        );
      }
    }
  };

  const handleImageFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setVerifyError('');
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setVerifyError('Unable to decode QR image in this browser.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (!decoded?.data) {
          setVerifyError('No valid QR code was detected in the uploaded image.');
          return;
        }
        void verifyWithBackend(decoded.data);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setVerifyError('Could not read the selected image file.');
    };

    img.src = objectUrl;
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const trimmed = manualInput.trim();
    if (!trimmed) {
      setVerifyError('Enter a booking tracking number such as SH-2026-0001.');
      return;
    }
    void verifyWithBackend(trimmed);
  };

  const statusStyle = result ? getStatusStyles(result.booking.status) : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
          <ShieldCheck className="w-4 h-4" />
          <span>Authorized Provider &amp; Admin Tool</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
          Booking QR Code Scanner
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Scan a customer&apos;s booking QR code or search by <span className="font-mono">SH-2026</span> tracking number. Verification is read-only and never alters booking status.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Camera & Manual Search */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Camera QR Scanner</h2>
              <span className="text-xs font-medium text-slate-500 capitalize">
                {cameraState.replace('-', ' ')}
              </span>
            </div>

            <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-950 flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  cameraState === 'scanning' ? 'block' : 'hidden'
                }`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraState === 'scanning' && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-teal-400 rounded-lg shadow-sm" />
                </div>
              )}

              {cameraState !== 'scanning' && (
                <div className="p-6 text-center text-slate-300 space-y-2">
                  <Camera className="w-9 h-9 mx-auto text-slate-400" />
                  <p className="text-xs font-medium text-slate-200">
                    {cameraState === 'requesting'
                      ? 'Waiting for camera permission...'
                      : 'Camera preview is stopped'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Supports mobile rear camera and desktop webcam.
                  </p>
                </div>
              )}
            </div>

            {cameraMessage && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>{cameraMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {cameraState === 'scanning' || cameraState === 'requesting' ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Stop Camera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Start Camera</span>
                </button>
              )}

              <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                <ImageUp className="w-4 h-4 text-teal-700" />
                <span>Scan QR Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </section>

          {/* Manual Tracking Search Fallback */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Manual Tracking Search
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter a booking tracking code (e.g., <span className="font-mono">SH-2026-0001</span>) if a camera is unavailable.
            </p>

            <form onSubmit={handleManualSubmit} className="mt-3 flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="SH-2026-0001"
                  aria-label="Booking tracking number"
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {verifying ? 'Verifying...' : 'Verify Booking'}
              </button>
            </form>
          </section>
        </div>

        {/* Right: Verification Result */}
        <div className="lg:col-span-7">
          {verifying ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-semibold text-slate-900">
                Validating QR payload with backend API...
              </p>
              <p className="text-xs text-slate-500 font-mono">{lastScannedRaw}</p>
            </div>
          ) : verifyError ? (
            <div className="bg-white border border-rose-200 rounded-xl p-6 space-y-2">
              <div className="flex items-center gap-2 text-rose-800 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>QR Verification Failed</span>
              </div>
              <p className="text-sm text-rose-700">{verifyError}</p>
              {lastScannedRaw && (
                <p className="text-xs text-slate-500 font-mono break-all">
                  Scanned payload: {lastScannedRaw}
                </p>
              )}
            </div>
          ) : result && statusStyle ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Booking Verified ({result.verifiedByRole.toUpperCase()} Access)</span>
                  </div>
                  <h2 className="text-xl font-bold font-mono text-slate-900 mt-1">
                    {result.booking.trackingNumber}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                  >
                    {result.booking.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setVerifyError('');
                      setManualInput('');
                    }}
                    className="px-3 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">Customer &amp; Authorized Contact</p>
                  <p className="text-slate-800 font-medium">{result.customer.name}</p>
                  {result.customer.phone && (
                    <p className="text-slate-600 font-mono">Phone: {result.customer.phone}</p>
                  )}
                  {result.customer.email && (
                    <p className="text-slate-600 break-all">Email: {result.customer.email}</p>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">Provider Information</p>
                  {result.provider ? (
                    <>
                      <p className="text-slate-800 font-medium inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-teal-700" />
                        <span>{result.provider.name}</span>
                      </p>
                      <p className="text-slate-600">
                        {result.provider.category} ·{' '}
                        <span className="capitalize">{result.provider.verificationStatus}</span>
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-500">Unassigned (Open request)</p>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">Service &amp; Location</p>
                  <p className="text-slate-800">{result.booking.category}</p>
                  <p className="text-slate-600">
                    {result.booking.area} — {result.booking.address}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">Schedule &amp; Budget</p>
                  <p className="text-slate-800 tabular-nums">
                    {formatDateTime(result.booking.scheduledFor)}
                  </p>
                  <p className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatPKR(result.booking.estimatedAmount)} · {result.booking.paymentStatus}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700">Service Description</p>
                <p className="text-sm text-slate-800 mt-1">{result.booking.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
                  Booking Status History ({result.booking.statusHistory.length})
                </h3>
                <div className="space-y-2">
                  {result.booking.statusHistory.map((entry, idx) => (
                    <div
                      key={`${entry.timestamp}-${idx}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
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
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">Ready to Verify Booking</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Start the camera to scan a booking QR code, upload a QR image, or enter a tracking number on the left to verify booking details securely.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
