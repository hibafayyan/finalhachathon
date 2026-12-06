import { Printer, X } from 'lucide-react';
import { formatDateTime, formatPKR } from '../utils/types';

export function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-teal-700">Sahulat Payment Receipt</p>
            <h2 className="text-lg font-bold text-slate-900 font-mono mt-0.5">
              {receipt.receiptNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Booking Tracking ID</span>
            <span className="font-mono font-semibold text-slate-900">{receipt.trackingNumber}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Customer</span>
            <span className="font-medium text-slate-900">{receipt.customerName}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Service Provider</span>
            <span className="font-medium text-slate-900">{receipt.providerName}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Service Category</span>
            <span className="font-medium text-slate-900">{receipt.category}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Payment Method</span>
            <span className="font-medium text-slate-900">{receipt.method}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Issued At</span>
            <span className="text-slate-900 tabular-nums">{formatDateTime(receipt.createdAt)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Idempotency Key</span>
            <span className="font-mono text-xs text-slate-600 truncate max-w-[220px]">
              {receipt.idempotencyKey}
            </span>
          </div>
          <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
            <span className="font-semibold text-slate-900">Amount Paid</span>
            <span className="text-xl font-bold font-mono text-teal-800 tabular-nums">
              {formatPKR(receipt.amount)}
            </span>
          </div>
        </div>

        <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
          Simulated Transaction Notice: This receipt records a simulated Sahulat Wallet debit for
          hackathon evaluation. No real banking or payment gateway charge occurred.
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
