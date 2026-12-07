'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Landmark,
  Clock,
} from 'lucide-react';
import {
  affiliateAdminService,
  AdminAffiliateWithdrawal,
} from '@/services/affiliate.service';

interface ManualWithdrawalModalProps {
  withdrawal: AdminAffiliateWithdrawal | null;
  onClose: () => void;
  onUpdated: (message: string) => void;
  onError: (message: string) => void;
}

function formatNaira(amount: number | undefined | null) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

export const ManualWithdrawalModal: React.FC<ManualWithdrawalModalProps> = ({
  withdrawal,
  onClose,
  onUpdated,
  onError,
}) => {
  const [status, setStatus] = useState<'Pending' | 'Approved' | 'Processing' | 'Paid' | 'Rejected'>('Approved');
  const [paymentReference, setPaymentReference] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (withdrawal) {
      setStatus(
        withdrawal.status === 'Pending'
          ? 'Approved'
          : withdrawal.status === 'Approved' || withdrawal.status === 'Processing'
          ? 'Paid'
          : withdrawal.status
      );
      setPaymentReference(withdrawal.paymentReference || '');
      setAdminNote(withdrawal.adminNote || '');
    }
  }, [withdrawal]);

  if (!withdrawal) return null;

  const copyValue = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSubmit = async (
    overrideStatus?: 'Pending' | 'Approved' | 'Processing' | 'Paid' | 'Rejected'
  ) => {
    const nextStatus = overrideStatus || status;
    setSubmitting(true);
    try {
      await affiliateAdminService.updateWithdrawal(withdrawal._id, {
        status: nextStatus,
        paymentReference: paymentReference.trim() || undefined,
        adminNote: adminNote.trim() || undefined,
      });
      onUpdated(
        nextStatus === 'Approved'
          ? `Withdrawal ${withdrawal.reference} approved. Please send ${formatNaira(withdrawal.amount)} manually to ${withdrawal.bankName} (${withdrawal.accountNumber}), then mark as Paid.`
          : nextStatus === 'Paid'
          ? `Withdrawal ${withdrawal.reference} marked as Paid (Manual Bank Transfer recorded).`
          : `Withdrawal ${withdrawal.reference} updated to ${nextStatus}.`
      );
      onClose();
    } catch (err: any) {
      onError(err?.message || 'Could not update withdrawal request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0D5C52] bg-teal-50 px-2.5 py-1 rounded-full">
              <Landmark className="w-3.5 h-3.5" />
              Manual Bank Transfer Payout
            </span>
            <h2 className="text-lg font-extrabold text-gray-900 mt-2">
              Review &amp; Pay Withdrawal Request
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Ref: <span className="font-mono font-semibold text-gray-700">{withdrawal.reference}</span> •{' '}
              {withdrawal.affiliate?.schoolName || withdrawal.affiliate?.fullName || 'Affiliate'} (
              {withdrawal.affiliate?.referralCode || '—'})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Manual Payout Notice */}
        <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
          <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Manual Payout Only — No Auto-Withdrawal</p>
            <p className="mt-0.5 text-amber-800 leading-relaxed">
              Approve the request, transfer the exact amount manually from the company bank account to the affiliate bank details below, then enter your transfer receipt reference and click <strong>Mark as Paid</strong>.
            </p>
          </div>
        </div>

        {/* Bank Details with Copy Buttons */}
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-200">
            <span className="text-gray-500 text-xs font-semibold uppercase">Amount to Send</span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold text-[#0D5C52]">
                {formatNaira(withdrawal.amount)}
              </span>
              <button
                type="button"
                onClick={() => copyValue('amount', String(withdrawal.amount))}
                className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 hover:text-[#0D5C52] cursor-pointer"
                title="Copy amount"
              >
                {copiedField === 'amount' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-500 text-xs">Bank Name</span>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-900 text-xs sm:text-sm">{withdrawal.bankName}</span>
              <button
                type="button"
                onClick={() => copyValue('bank', withdrawal.bankName)}
                className="p-1 rounded-md hover:bg-gray-200 text-gray-500 cursor-pointer"
                title="Copy bank name"
              >
                {copiedField === 'bank' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-500 text-xs">Account Name</span>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-900 text-xs sm:text-sm">{withdrawal.accountName}</span>
              <button
                type="button"
                onClick={() => copyValue('name', withdrawal.accountName)}
                className="p-1 rounded-md hover:bg-gray-200 text-gray-500 cursor-pointer"
                title="Copy account name"
              >
                {copiedField === 'name' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-500 text-xs">Account Number</span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-gray-900 tracking-wider">
                {withdrawal.accountNumber}
              </span>
              <button
                type="button"
                onClick={() => copyValue('acct', withdrawal.accountNumber)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-gray-200 text-[11px] font-semibold text-[#0D5C52] hover:bg-teal-50 cursor-pointer"
              >
                {copiedField === 'acct' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedField === 'acct' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>

        {/* Transfer Reference & Status Controls */}
        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              Payout Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full h-10 px-3.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D5C52]"
            >
              <option value="Pending">Pending Review</option>
              <option value="Approved">Approved (Ready for Manual Bank Transfer)</option>
              <option value="Processing">Processing (Transfer Initiated)</option>
              <option value="Paid">Paid (Manual Bank Transfer Completed)</option>
              <option value="Rejected">Rejected (Return Funds to Balance)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              Bank Transfer Reference / Receipt ID (When Paid)
            </label>
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. NIP-20261207-88421 or Bank Session ID"
              className="w-full h-10 px-3.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D5C52]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              Admin Note (Visible to Affiliate)
            </label>
            <textarea
              rows={2}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="e.g. Paid via GTBank manual transfer / Reason if rejected..."
              className="w-full p-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D5C52]"
            />
          </div>
        </div>

        {/* Quick One-Click Workflow Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-2">
            {withdrawal.status === 'Pending' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit('Approved')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                Approve Request
              </button>
            )}
            {withdrawal.status !== 'Paid' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit('Paid')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D5C52] hover:bg-[#09473f] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark as Paid
              </button>
            )}
            {withdrawal.status !== 'Rejected' && withdrawal.status !== 'Paid' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit('Rejected')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Reject
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit()}
            className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Save Selected Status'}
          </button>
        </div>
      </div>
    </div>
  );
};
