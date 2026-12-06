import { Download, QrCode, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export function buildBookingQrPayload(trackingNumber) {
  return `SAHULAT:BOOKING:${trackingNumber.trim().toUpperCase()}`;
}

export function BookingQrCard({ trackingNumber, compact = false }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [error, setError] = useState('');

  const payload = buildBookingQrPayload(trackingNumber);

  useEffect(() => {
    let active = true;
    setError('');
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setError('Unable to generate booking QR code.');
      });

    return () => {
      active = false;
    };
  }, [payload]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `sahulat-booking-${trackingNumber}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <QrCode className="w-4 h-4 text-teal-700" />
            <span>Booking Verification QR Code</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Linked strictly to <span className="font-mono font-semibold text-slate-800">{trackingNumber}</span>. Contains no personal customer details.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center justify-center p-4 bg-slate-50 border border-slate-200 rounded-lg">
        {error ? (
          <p className="text-xs text-rose-700">{error}</p>
        ) : qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`Verification QR code for booking ${trackingNumber}`}
            className={`${compact ? 'w-36 h-36' : 'w-48 h-48'} rounded-md border border-slate-200 bg-white p-1.5`}
          />
        ) : (
          <div className={`${compact ? 'w-36 h-36' : 'w-48 h-48'} bg-slate-200 animate-pulse rounded-md`} />
        )}

        <p className="mt-3 text-xs font-mono font-semibold text-slate-900 tracking-wide">
          {trackingNumber}
        </p>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
          <span>Verified on backend by Provider or Admin</span>
        </div>

        <button
          type="button"
          disabled={!qrDataUrl}
          onClick={handleDownload}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download QR Code</span>
        </button>
      </div>
    </div>
  );
}
