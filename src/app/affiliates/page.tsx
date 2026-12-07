'use client';

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { useResponseModal } from '@/context/ModalContext';
import { ManualWithdrawalModal } from '@/components/affiliates/ManualWithdrawalModal';
import {
  affiliateAdminService,
  AdminAffiliateOverview,
  AdminAffiliateRow,
  AdminAffiliateWithdrawal,
  AdminAffiliateCommission,
} from '@/services/affiliate.service';
import {
  Users,
  Wallet,
  Coins,
  Clock,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Edit3,
  Building2,
  User,
  Share2,
  Loader2,
  X,
  Landmark,
  Copy,
  Check,
} from 'lucide-react';

type TabKey = 'affiliates' | 'withdrawals' | 'referrals' | 'commissions';

function formatNaira(amount: number | undefined | null) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

function formatDate(d?: string) {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    Approved: 'bg-sky-50 text-sky-700 border-sky-200',
    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Active Subscriber': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Processing: 'bg-blue-50 text-blue-700 border-blue-200',
    Registered: 'bg-sky-50 text-sky-700 border-sky-200',
    Suspended: 'bg-rose-50 text-rose-700 border-rose-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Reversed: 'bg-rose-50 text-rose-700 border-rose-200',
    Deactivated: 'bg-gray-100 text-gray-600 border-gray-200',
    'Not Paid': 'bg-gray-100 text-gray-600 border-gray-200',
    'Not Earned': 'bg-gray-100 text-gray-600 border-gray-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        map[status] || 'bg-gray-50 text-gray-700 border-gray-200'
      }`}
    >
      {status}
    </span>
  );
}

function AffiliatesAdminContent() {
  const searchParams = useSearchParams();
  const { showModal } = useResponseModal();
  const initialTabParam = searchParams.get('tab') as TabKey | null;
  const validTabs: TabKey[] = ['affiliates', 'withdrawals', 'referrals', 'commissions'];

  const [data, setData] = useState<AdminAffiliateOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>(
    initialTabParam && validTabs.includes(initialTabParam) ? initialTabParam : 'affiliates'
  );
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'individual' | 'school'>('all');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [copiedAcctId, setCopiedAcctId] = useState<string | null>(null);

  // Edit affiliate modal state
  const [editingAffiliate, setEditingAffiliate] = useState<AdminAffiliateRow | null>(null);
  const [editStatus, setEditStatus] = useState<'Approved' | 'Pending' | 'Suspended' | 'Deactivated'>('Approved');
  const [editRate, setEditRate] = useState<string>('10');

  // Review withdrawal modal state (Manual Bank Transfer)
  const [reviewWithdrawal, setReviewWithdrawal] = useState<AdminAffiliateWithdrawal | null>(null);

  useEffect(() => {
    if (initialTabParam && validTabs.includes(initialTabParam)) {
      setActiveTab(initialTabParam);
    }
  }, [initialTabParam]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await affiliateAdminService.getOverview();
      setData(res);
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Failed to Load Affiliates',
        message: err.message || 'Could not retrieve affiliate programme overview.',
      });
    } finally {
      setLoading(false);
    }
  }, [showModal]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openEditAffiliate = (aff: AdminAffiliateRow) => {
    setEditingAffiliate(aff);
    setEditStatus(aff.approvalStatus);
    setEditRate(String(aff.commissionRate ?? (aff.affiliateType === 'school' ? 15 : 10)));
  };

  const handleSaveAffiliate = async () => {
    if (!editingAffiliate) return;
    setActionLoadingId(editingAffiliate._id);
    try {
      await affiliateAdminService.updateAffiliate(editingAffiliate._id, {
        approvalStatus: editStatus,
        commissionRate: Number(editRate),
      });
      setEditingAffiliate(null);
      await loadOverview();
      showModal({
        type: 'success',
        title: 'Affiliate Updated',
        message: `${editingAffiliate.fullName} has been updated successfully.`,
      });
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Update Failed',
        message: err.message || 'Could not update affiliate settings.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleQuickApproveWithdrawal = async (w: AdminAffiliateWithdrawal) => {
    setActionLoadingId(w._id);
    try {
      await affiliateAdminService.updateWithdrawal(w._id, { status: 'Approved' });
      await loadOverview();
      showModal({
        type: 'success',
        title: 'Withdrawal Approved for Manual Payout',
        message: `Request ${w.reference} is approved. Please transfer ${formatNaira(w.amount)} manually to ${w.bankName} (${w.accountNumber}), then open Review & Pay to mark it Paid.`,
      });
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Approval Failed',
        message: err.message || 'Could not approve withdrawal request.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCommissionStatus = async (
    comm: AdminAffiliateCommission,
    nextStatus: 'Approved' | 'Paid' | 'Reversed'
  ) => {
    setActionLoadingId(comm._id);
    try {
      await affiliateAdminService.updateCommission(comm._id, { status: nextStatus });
      await loadOverview();
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Commission Update Failed',
        message: err.message || 'Could not update commission status.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const q = search.trim().toLowerCase();

  const filteredAffiliates = (data?.affiliates || []).filter((a) => {
    if (typeFilter !== 'all' && a.affiliateType !== typeFilter) return false;
    if (!q) return true;
    return (
      a.fullName.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      a.referralCode.toLowerCase().includes(q) ||
      a.affiliateId.toLowerCase().includes(q) ||
      (a.schoolName || '').toLowerCase().includes(q)
    );
  });

  const filteredWithdrawals = (data?.withdrawals || []).filter((w) => {
    if (!q) return true;
    return (
      w.reference.toLowerCase().includes(q) ||
      (w.affiliate?.fullName || '').toLowerCase().includes(q) ||
      (w.affiliate?.referralCode || '').toLowerCase().includes(q) ||
      w.bankName.toLowerCase().includes(q) ||
      w.accountNumber.toLowerCase().includes(q) ||
      w.status.toLowerCase().includes(q)
    );
  });

  const filteredReferrals = (data?.referrals || []).filter((r) => {
    if (!q) return true;
    return (
      r.referredName.toLowerCase().includes(q) ||
      r.referralId.toLowerCase().includes(q) ||
      r.affiliateCodeUsed.toLowerCase().includes(q) ||
      (r.affiliate?.fullName || '').toLowerCase().includes(q)
    );
  });

  const filteredCommissions = (data?.commissions || []).filter((c) => {
    if (!q) return true;
    return (
      c.referredName.toLowerCase().includes(q) ||
      c.referralId.toLowerCase().includes(q) ||
      (c.affiliate?.fullName || '').toLowerCase().includes(q) ||
      (c.paymentReference || '').toLowerCase().includes(q)
    );
  });

  return (
    <AdminLayout
      activeNav="Affiliates"
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Affiliates' }]}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#0D5C52]/10 text-[#0D5C52] flex items-center justify-center">
                <Share2 className="w-5 h-5" />
              </span>
              Affiliate Programme Management
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage individual &amp; school affiliates, commission rates, student referrals, and manual bank transfer payouts.
            </p>
          </div>
          <button
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D5C52] hover:bg-[#09473f] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Total Affiliates
              </span>
              <span className="w-9 h-9 rounded-xl bg-teal-50 text-[#0D5C52] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-gray-900 mt-3">
              {data?.summary.totalAffiliates ?? 0}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {data?.summary.individualAffiliates ?? 0} Individual • {data?.summary.schoolAffiliates ?? 0} School
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Total Referrals
              </span>
              <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <Share2 className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-gray-900 mt-3">
              {data?.summary.totalReferrals ?? 0}
            </p>
            <p className="text-xs text-gray-500 mt-1">Students &amp; schools attributed</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Total Commissions
              </span>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Coins className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold text-gray-900 mt-3">
              {formatNaira(data?.summary.totalCommissionsEarned)}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Paid out manually: {formatNaira(data?.summary.totalPaidOut)}
            </p>
          </div>

          <div
            onClick={() => setActiveTab('withdrawals')}
            className="bg-[#0D5C52] rounded-2xl p-5 text-white shadow-xs cursor-pointer hover:bg-[#09473f] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9CD6CE]">
                Pending Manual Payouts
              </span>
              <span className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-extrabold mt-3">
              {data?.summary.pendingWithdrawalsCount ?? 0}{' '}
              <span className="text-sm font-semibold text-[#9CD6CE]">
                ({formatNaira(data?.summary.pendingWithdrawalsAmount ?? 0)})
              </span>
            </p>
            <p className="text-xs text-[#9CD6CE] mt-1">Click to review &amp; pay manually</p>
          </div>
        </div>

        {/* Main Tabbed Directory Card */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
          {/* Tabs + Search Bar */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
              {(
                [
                  { key: 'affiliates', label: 'Affiliates', count: data?.affiliates.length ?? 0 },
                  {
                    key: 'withdrawals',
                    label: 'Manual Withdrawals',
                    count: data?.withdrawals.length ?? 0,
                    badge: data?.summary.pendingWithdrawalsCount ?? 0,
                  },
                  { key: 'referrals', label: 'Referrals', count: data?.referrals.length ?? 0 },
                  { key: 'commissions', label: 'Commissions', count: data?.commissions.length ?? 0 },
                ] as { key: TabKey; label: string; count: number; badge?: number }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === tab.key
                      ? 'bg-[#0D5C52] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200/80'
                  }`}
                >
                  {tab.label}
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      activeTab === tab.key
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-gray-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                  {tab.badge && tab.badge > 0 ? (
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                  ) : null}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {activeTab === 'affiliates' && (
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="h-10 px-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-700 focus:outline-none focus:border-[#0D5C52]"
                >
                  <option value="all">All Types</option>
                  <option value="individual">Individual</option>
                  <option value="school">School</option>
                </select>
              )}
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code, bank, ref..."
                  className="w-full h-10 pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-[#0D5C52]"
                />
              </div>
            </div>
          </div>

          {/* Manual Payout Banner on Withdrawals tab */}
          {activeTab === 'withdrawals' && (
            <div className="px-5 py-3.5 bg-amber-50/90 border-b border-amber-200/70 flex items-start gap-3 text-xs text-amber-900">
              <Landmark className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Manual Bank Transfer Flow (No Auto-Withdrawal):</span>{' '}
                Approve a pending request, transfer the funds manually from your bank account to the affiliate&apos;s bank details below, then click <strong>Review &amp; Pay</strong> to record the transfer reference and mark it <strong>Paid</strong>.
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center text-gray-500">
              <Loader2 className="w-6 h-6 animate-spin text-[#0D5C52]" />
              <p className="text-sm mt-2">Loading affiliate data...</p>
            </div>
          ) : activeTab === 'affiliates' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3.5 px-5">Affiliate</th>
                    <th className="py-3.5 px-5">Type</th>
                    <th className="py-3.5 px-5">Referral Code</th>
                    <th className="py-3.5 px-5">Rate</th>
                    <th className="py-3.5 px-5">Referrals</th>
                    <th className="py-3.5 px-5">Total Earned</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredAffiliates.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-gray-500">
                        No affiliates found.
                      </td>
                    </tr>
                  ) : (
                    filteredAffiliates.map((aff) => (
                      <tr key={aff._id} className="hover:bg-gray-50/60">
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-gray-900">
                            {aff.affiliateType === 'school' && aff.schoolName
                              ? aff.schoolName
                              : aff.fullName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {aff.email} • {aff.affiliateId}
                          </div>
                        </td>
                        <td className="py-3.5 px-5">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 capitalize">
                            {aff.affiliateType === 'school' ? (
                              <Building2 className="w-3.5 h-3.5 text-amber-600" />
                            ) : (
                              <User className="w-3.5 h-3.5 text-[#0D5C52]" />
                            )}
                            {aff.affiliateType}
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <span className="font-mono font-bold text-[#0D5C52] bg-teal-50 px-2.5 py-1 rounded-lg text-xs tracking-wider">
                            {aff.referralCode}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-gray-800">
                          {aff.commissionRate}%
                        </td>
                        <td className="py-3.5 px-5 text-gray-700">
                          {aff.referralsCount}{' '}
                          <span className="text-xs text-gray-400">
                            ({aff.paidReferralsCount} paid)
                          </span>
                        </td>
                        <td className="py-3.5 px-5 font-bold text-gray-900">
                          {formatNaira(aff.totalEarned)}
                        </td>
                        <td className="py-3.5 px-5">
                          <StatusPill status={aff.approvalStatus} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            onClick={() => openEditAffiliate(aff)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-[#0D5C52] hover:text-[#0D5C52] text-xs font-semibold text-gray-700 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'withdrawals' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3.5 px-5">Ref / Date</th>
                    <th className="py-3.5 px-5">Affiliate</th>
                    <th className="py-3.5 px-5">Amount</th>
                    <th className="py-3.5 px-5">Affiliate Bank Account</th>
                    <th className="py-3.5 px-5">Status &amp; Transfer Ref</th>
                    <th className="py-3.5 px-5 text-right">Manual Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredWithdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-500">
                        No withdrawal requests yet.
                      </td>
                    </tr>
                  ) : (
                    filteredWithdrawals.map((w) => (
                      <tr key={w._id} className="hover:bg-gray-50/60">
                        <td className="py-3.5 px-5">
                          <div className="font-mono font-bold text-gray-900 text-xs">{w.reference}</div>
                          <div className="text-xs text-gray-500">{formatDate(w.createdAt)}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-gray-900">
                            {w.affiliate?.schoolName || w.affiliate?.fullName || 'Affiliate'}
                          </div>
                          <div className="text-xs text-gray-500">
                            {w.affiliate?.email} • Code {w.affiliate?.referralCode}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 font-extrabold text-gray-900 whitespace-nowrap">
                          {formatNaira(w.amount)}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-gray-800">{w.bankName}</div>
                          <div className="text-xs text-gray-500">{w.accountName}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-xs font-bold text-[#0D5C52]">
                              {w.accountNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(w.accountNumber);
                                setCopiedAcctId(w._id);
                                setTimeout(() => setCopiedAcctId(null), 1500);
                              }}
                              className="p-0.5 text-gray-400 hover:text-[#0D5C52] cursor-pointer"
                              title="Copy account number"
                            >
                              {copiedAcctId === w._id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-5">
                          <StatusPill status={w.status} />
                          {w.paymentReference ? (
                            <p className="text-[11px] font-mono text-emerald-700 mt-1">
                              Transfer Ref: {w.paymentReference}
                            </p>
                          ) : null}
                          {w.adminNote ? (
                            <p className="text-[11px] text-gray-500 mt-0.5 max-w-[200px] truncate">
                              {w.adminNote}
                            </p>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {w.status === 'Pending' && (
                              <button
                                disabled={actionLoadingId === w._id}
                                onClick={() => handleQuickApproveWithdrawal(w)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            <button
                              onClick={() => setReviewWithdrawal(w)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D5C52] hover:bg-[#09473f] text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              {w.status === 'Paid' ? 'Details' : 'Review & Pay'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'referrals' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3.5 px-5">Referral ID / Date</th>
                    <th className="py-3.5 px-5">Referred Student / School</th>
                    <th className="py-3.5 px-5">Affiliate</th>
                    <th className="py-3.5 px-5">Subscription</th>
                    <th className="py-3.5 px-5">Payment</th>
                    <th className="py-3.5 px-5">Commission Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredReferrals.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-500">
                        No referrals recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredReferrals.map((r) => (
                      <tr key={r._id} className="hover:bg-gray-50/60">
                        <td className="py-3.5 px-5">
                          <div className="font-mono text-xs font-bold text-gray-900">{r.referralId}</div>
                          <div className="text-xs text-gray-500">{formatDate(r.createdAt)}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-gray-900">{r.referredName}</div>
                          <div className="text-xs text-gray-500">{r.referredEmail || r.accountType}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-gray-800">
                            {r.affiliate?.schoolName || r.affiliate?.fullName || '—'}
                          </div>
                          <div className="text-xs font-mono text-[#0D5C52]">{r.affiliateCodeUsed}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <StatusPill status={r.subscriptionStatus} />
                        </td>
                        <td className="py-3.5 px-5">
                          <StatusPill status={r.paymentStatus} />
                        </td>
                        <td className="py-3.5 px-5 font-bold text-gray-900">
                          {formatNaira(r.totalCommissionEarned)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3.5 px-5">Date / Ref</th>
                    <th className="py-3.5 px-5">Affiliate</th>
                    <th className="py-3.5 px-5">Referred User</th>
                    <th className="py-3.5 px-5">Payment</th>
                    <th className="py-3.5 px-5">Commission</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredCommissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-500">
                        No commission records yet.
                      </td>
                    </tr>
                  ) : (
                    filteredCommissions.map((c) => (
                      <tr key={c._id} className="hover:bg-gray-50/60">
                        <td className="py-3.5 px-5">
                          <div className="text-xs font-semibold text-gray-900">{formatDate(c.createdAt)}</div>
                          <div className="text-[11px] font-mono text-gray-500">{c.referralId}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-gray-900">
                            {c.affiliate?.schoolName || c.affiliate?.fullName || '—'}
                          </div>
                          <div className="text-xs font-mono text-[#0D5C52]">{c.affiliate?.referralCode}</div>
                        </td>
                        <td className="py-3.5 px-5 text-gray-800">{c.referredName}</td>
                        <td className="py-3.5 px-5 text-gray-600">
                          {formatNaira(c.transactionAmount)} ({c.commissionRate}%)
                        </td>
                        <td className="py-3.5 px-5 font-bold text-gray-900">
                          {formatNaira(c.commissionEarned)}
                        </td>
                        <td className="py-3.5 px-5">
                          <StatusPill status={c.status} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {c.status !== 'Approved' && c.status !== 'Paid' && (
                              <button
                                disabled={actionLoadingId === c._id}
                                onClick={() => handleCommissionStatus(c, 'Approved')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            {c.status !== 'Reversed' && (
                              <button
                                disabled={actionLoadingId === c._id}
                                onClick={() => handleCommissionStatus(c, 'Reversed')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reverse
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Manage Affiliate Modal */}
      {editingAffiliate && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900">Manage Affiliate</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {editingAffiliate.fullName} ({editingAffiliate.referralCode})
                </p>
              </div>
              <button
                onClick={() => setEditingAffiliate(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                  Approval Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full h-11 px-3.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D5C52]"
                >
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Deactivated">Deactivated</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                  Commission Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={editRate}
                  onChange={(e) => setEditRate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D5C52]"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Defaults: 10% for Individual affiliates, 15% for School affiliates.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setEditingAffiliate(null)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAffiliate}
                disabled={actionLoadingId === editingAffiliate._id}
                className="px-5 py-2.5 rounded-xl bg-[#0D5C52] hover:bg-[#09473f] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {actionLoadingId === editingAffiliate._id ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Bank Transfer Withdrawal Review Modal */}
      <ManualWithdrawalModal
        withdrawal={reviewWithdrawal}
        onClose={() => setReviewWithdrawal(null)}
        onUpdated={async (msg) => {
          await loadOverview();
          showModal({
            type: 'success',
            title: 'Payout Updated',
            message: msg,
          });
        }}
        onError={(msg) =>
          showModal({
            type: 'error',
            title: 'Action Failed',
            message: msg,
          })
        }
      />
    </AdminLayout>
  );
}

export default function AffiliatesAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F7F9FA]">
          <Loader2 className="w-7 h-7 animate-spin text-[#0D5C52]" />
        </div>
      }
    >
      <AffiliatesAdminContent />
    </Suspense>
  );
}
