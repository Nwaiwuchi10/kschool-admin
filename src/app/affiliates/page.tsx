'use client';

import React, { useEffect, useState, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useResponseModal } from '@/context/ModalContext';
import { ManualWithdrawalModal } from '@/components/affiliates/ManualWithdrawalModal';
import {
  affiliateAdminService,
  AdminAffiliateOverview,
  AdminAffiliateRow,
  AdminAffiliateWithdrawal,
  AdminAffiliateCommission,
  AffiliateManagerUser,
} from '@/services/affiliate.service';
import {
  LayoutDashboard,
  Users,
  Link2,
  Coins,
  Wallet,
  SlidersHorizontal,
  BarChart3,
  Bell,
  UserCircle,
  LogOut,
  Shield,
  PanelLeft,
  Search,
  RefreshCw,
  Calendar,
  Clock,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Edit3,
  X,
  UserPlus,
  Trash2,
  Download,
  Landmark,
  Copy,
  Check,
  ArrowLeft,
  Menu,
  GraduationCap,
  Loader2,
  XCircle,
} from 'lucide-react';

type SectionKey =
  | 'overview'
  | 'affiliates'
  | 'referrals'
  | 'commissions'
  | 'withdrawals'
  | 'managers'
  | 'settings'
  | 'reports'
  | 'notifications';

function formatNaira(amount: number | undefined | null) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

function formatDate(d?: string) {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function DotBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; text: string; dot: string }> = {
    Approved: { bg: 'bg-[#e6f6ee]', text: 'text-[#0f6b5b]', dot: 'bg-[#129b7b]' },
    Paid: { bg: 'bg-[#e6f6ee]', text: 'text-[#0f6b5b]', dot: 'bg-[#129b7b]' },
    Completed: { bg: 'bg-[#e6f6ee]', text: 'text-[#0f6b5b]', dot: 'bg-[#129b7b]' },
    'Active Subscriber': { bg: 'bg-[#e6f6ee]', text: 'text-[#0f6b5b]', dot: 'bg-[#129b7b]' },
    Pending: { bg: 'bg-[#fcf2da]', text: 'text-[#8a5d10]', dot: 'bg-[#d4921c]' },
    Processing: { bg: 'bg-[#e8f2fc]', text: 'text-[#1c5b96]', dot: 'bg-[#2c7bc4]' },
    'Under review': { bg: 'bg-[#e8f2fc]', text: 'text-[#1c5b96]', dot: 'bg-[#2c7bc4]' },
    Registered: { bg: 'bg-[#e8f2fc]', text: 'text-[#1c5b96]', dot: 'bg-[#2c7bc4]' },
    Rejected: { bg: 'bg-[#fdecec]', text: 'text-[#a12c29]', dot: 'bg-[#cf4642]' },
    Suspended: { bg: 'bg-[#fdecec]', text: 'text-[#a12c29]', dot: 'bg-[#cf4642]' },
    Reversed: { bg: 'bg-[#fdecec]', text: 'text-[#a12c29]', dot: 'bg-[#cf4642]' },
    'Not Paid': { bg: 'bg-[#f1f4f2]', text: 'text-[#526b65]', dot: 'bg-[#7d948e]' },
    Unpaid: { bg: 'bg-[#fcf2da]', text: 'text-[#8a5d10]', dot: 'bg-[#d4921c]' },
    'Not Earned': { bg: 'bg-[#f1f4f2]', text: 'text-[#526b65]', dot: 'bg-[#7d948e]' },
    Deactivated: { bg: 'bg-[#f1f4f2]', text: 'text-[#526b65]', dot: 'bg-[#7d948e]' },
  };
  const s = styles[status] || { bg: 'bg-[#f1f4f2]', text: 'text-[#526b65]', dot: 'bg-[#7d948e]' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

const SECTION_TITLES: Record<SectionKey, string> = {
  overview: 'Dashboard',
  affiliates: 'Manage Affiliates',
  referrals: 'Referral Management',
  commissions: 'Commission Management',
  withdrawals: 'Withdrawal Requests',
  managers: 'Affiliate Managers',
  settings: 'Affiliate Settings',
  reports: 'Reports & Analytics',
  notifications: 'Notifications',
};

function AffiliateAdminConsoleContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logout, isAuthenticated, isLoading: authLoading } = useAuth();
  const { showModal } = useResponseModal();

  const tabParam = searchParams.get('tab') as SectionKey | null;
  const validSections: SectionKey[] = [
    'overview',
    'affiliates',
    'referrals',
    'commissions',
    'withdrawals',
    'managers',
    'settings',
    'reports',
    'notifications',
  ];

  const [section, setSection] = useState<SectionKey>(
    tabParam && validSections.includes(tabParam) ? tabParam : 'overview'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Live backend data
  const [data, setData] = useState<AdminAffiliateOverview | null>(null);
  const [managers, setManagers] = useState<AffiliateManagerUser[]>([]);
  const [assignableStaff, setAssignableStaff] = useState<AffiliateManagerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Dashboard Filters (matching Figma)
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<'all' | '30' | '90' | '180'>('180');
  const [affiliateTypeFilter, setAffiliateTypeFilter] = useState<'all' | 'individual' | 'school'>('all');
  const [applicationStatusFilter, setApplicationStatusFilter] = useState<string>('all');
  const [commissionStatusFilter, setCommissionStatusFilter] = useState<string>('all');

  // Modals
  const [viewingAffiliate, setViewingAffiliate] = useState<AdminAffiliateRow | null>(null);
  const [editingAffiliate, setEditingAffiliate] = useState<AdminAffiliateRow | null>(null);
  const [editStatus, setEditStatus] = useState<'Approved' | 'Pending' | 'Suspended' | 'Deactivated'>('Approved');
  const [editRate, setEditRate] = useState<string>('10');
  const [reviewWithdrawal, setReviewWithdrawal] = useState<AdminAffiliateWithdrawal | null>(null);

  // Assign Affiliate Manager form state
  const [assignMode, setAssignMode] = useState<'new' | 'existing'>('new');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [mgrFirstName, setMgrFirstName] = useState('');
  const [mgrLastName, setMgrLastName] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrPhone, setMgrPhone] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');
  const [isAssigningMgr, setIsAssigningMgr] = useState(false);
  const [createdMgrCredentials, setCreatedMgrCredentials] = useState<{
    email: string;
    password: string;
    name: string;
  } | null>(null);

  // Settings default rate
  const [uniformRate, setUniformRate] = useState('10');
  const [savingRate, setSavingRate] = useState(false);

  const isMainAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const isAffiliateManager = user?.role === 'affiliate_manager';

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (tabParam && validSections.includes(tabParam)) {
      setSection(tabParam);
    }
  }, [tabParam]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, managersRes] = await Promise.all([
        affiliateAdminService.getOverview(),
        affiliateAdminService.getManagers().catch(() => ({ managers: [], assignableStaff: [] })),
      ]);
      setData(overviewRes);
      setManagers(managersRes.managers || []);
      setAssignableStaff(managersRes.assignableStaff || []);
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Failed to Load Affiliate Data',
        message: err?.message || 'Could not retrieve affiliate programme overview.',
      });
    } finally {
      setLoading(false);
    }
  }, [showModal]);

  useEffect(() => {
    if (isAuthenticated) {
      loadAll();
    }
  }, [isAuthenticated, loadAll]);

  const resetFilters = () => {
    setSearch('');
    setDateRange('180');
    setAffiliateTypeFilter('all');
    setApplicationStatusFilter('all');
    setCommissionStatusFilter('all');
  };

  const cutoffMs = useMemo(() => {
    if (dateRange === 'all') return 0;
    return Date.now() - Number(dateRange) * 24 * 60 * 60 * 1000;
  }, [dateRange]);

  const q = search.trim().toLowerCase();

  const filteredAffiliates = useMemo(() => {
    return (data?.affiliates || []).filter((a) => {
      if (affiliateTypeFilter !== 'all' && a.affiliateType !== affiliateTypeFilter) return false;
      if (applicationStatusFilter !== 'all' && a.approvalStatus !== applicationStatusFilter) return false;
      if (cutoffMs && a.createdAt && new Date(a.createdAt).getTime() < cutoffMs) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.referralCode.toLowerCase().includes(q) ||
        a.affiliateId.toLowerCase().includes(q) ||
        (a.schoolName || '').toLowerCase().includes(q)
      );
    });
  }, [data?.affiliates, affiliateTypeFilter, applicationStatusFilter, cutoffMs, q]);

  const filteredReferrals = useMemo(() => {
    return (data?.referrals || []).filter((r) => {
      if (affiliateTypeFilter !== 'all' && r.affiliate?.affiliateType && r.affiliate.affiliateType !== affiliateTypeFilter) {
        return false;
      }
      if (commissionStatusFilter !== 'all' && r.commissionStatus !== commissionStatusFilter) return false;
      if (cutoffMs && r.createdAt && new Date(r.createdAt).getTime() < cutoffMs) return false;
      if (!q) return true;
      return (
        r.referredName.toLowerCase().includes(q) ||
        r.referralId.toLowerCase().includes(q) ||
        r.affiliateCodeUsed.toLowerCase().includes(q) ||
        (r.affiliate?.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [data?.referrals, affiliateTypeFilter, commissionStatusFilter, cutoffMs, q]);

  const filteredCommissions = useMemo(() => {
    return (data?.commissions || []).filter((c) => {
      if (commissionStatusFilter !== 'all' && c.status !== commissionStatusFilter) return false;
      if (cutoffMs && c.createdAt && new Date(c.createdAt).getTime() < cutoffMs) return false;
      if (!q) return true;
      return (
        c.referredName.toLowerCase().includes(q) ||
        c.referralId.toLowerCase().includes(q) ||
        (c.affiliate?.fullName || '').toLowerCase().includes(q) ||
        (c.paymentReference || '').toLowerCase().includes(q)
      );
    });
  }, [data?.commissions, commissionStatusFilter, cutoffMs, q]);

  const filteredWithdrawals = useMemo(() => {
    return (data?.withdrawals || []).filter((w) => {
      if (cutoffMs && w.createdAt && new Date(w.createdAt).getTime() < cutoffMs) return false;
      if (!q) return true;
      return (
        w.reference.toLowerCase().includes(q) ||
        (w.affiliate?.fullName || '').toLowerCase().includes(q) ||
        (w.affiliate?.schoolName || '').toLowerCase().includes(q) ||
        (w.affiliate?.referralCode || '').toLowerCase().includes(q) ||
        w.bankName.toLowerCase().includes(q) ||
        w.accountNumber.toLowerCase().includes(q) ||
        w.status.toLowerCase().includes(q)
      );
    });
  }, [data?.withdrawals, cutoffMs, q]);

  // Actions
  const handleQuickAffiliateStatus = async (
    aff: AdminAffiliateRow,
    nextStatus: 'Approved' | 'Suspended' | 'Deactivated'
  ) => {
    setActionLoadingId(aff._id);
    try {
      await affiliateAdminService.updateAffiliate(aff._id, { approvalStatus: nextStatus });
      await loadAll();
      showModal({
        type: 'success',
        title: `Affiliate ${nextStatus}`,
        message: `${aff.fullName} (${aff.affiliateId}) has been marked as ${nextStatus}.`,
      });
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Update Failed',
        message: err?.message || 'Could not update affiliate status.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const openEditAffiliate = (aff: AdminAffiliateRow) => {
    setEditingAffiliate(aff);
    setEditStatus(aff.approvalStatus);
    setEditRate(String(aff.commissionRate ?? 10));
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
      await loadAll();
      showModal({
        type: 'success',
        title: 'Affiliate Updated',
        message: `${editingAffiliate.fullName} updated successfully.`,
      });
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Update Failed',
        message: err?.message || 'Unable to save affiliate changes.',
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
      await loadAll();
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Commission Update Failed',
        message: err?.message || 'Unable to update commission.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAssignManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAssigningMgr(true);
    setCreatedMgrCredentials(null);
    try {
      if (assignMode === 'existing') {
        if (!selectedStaffId) {
          showModal({ type: 'error', title: 'Select Staff', message: 'Please select an existing staff member to assign.' });
          return;
        }
        const res = await affiliateAdminService.assignManager({ userId: selectedStaffId });
        setSelectedStaffId('');
        await loadAll();
        showModal({ type: 'success', title: 'Affiliate Manager Assigned', message: res.message });
      } else {
        if (!mgrFirstName.trim() || !mgrLastName.trim() || !mgrEmail.trim()) {
          showModal({
            type: 'error',
            title: 'Missing Information',
            message: 'Please enter First Name, Last Name, and Email Address.',
          });
          return;
        }
        const res = await affiliateAdminService.assignManager({
          firstName: mgrFirstName.trim(),
          lastName: mgrLastName.trim(),
          email: mgrEmail.trim(),
          phoneNumber: mgrPhone.trim() || undefined,
          password: mgrPassword.trim() || undefined,
        });
        if (res.temporaryPassword) {
          setCreatedMgrCredentials({
            name: `${mgrFirstName.trim()} ${mgrLastName.trim()}`,
            email: mgrEmail.trim().toLowerCase(),
            password: res.temporaryPassword,
          });
        }
        setMgrFirstName('');
        setMgrLastName('');
        setMgrEmail('');
        setMgrPhone('');
        setMgrPassword('');
        await loadAll();
        showModal({ type: 'success', title: 'Affiliate Manager Assigned', message: res.message });
      }
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Assignment Failed',
        message: err?.message || 'Could not assign Affiliate Manager.',
      });
    } finally {
      setIsAssigningMgr(false);
    }
  };

  const handleRevokeManager = (mgr: AffiliateManagerUser) => {
    showModal({
      type: 'warning',
      title: 'Revoke Affiliate Manager Access',
      message: `Remove Affiliate Programme management access from ${mgr.fullName} (${mgr.email})?`,
      confirmText: 'Revoke Access',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await affiliateAdminService.revokeManager(mgr._id);
          await loadAll();
        } catch (err: any) {
          showModal({
            type: 'error',
            title: 'Revoke Failed',
            message: err?.message || 'Could not revoke manager access.',
          });
        }
      },
    });
  };

  const handleApplyUniformRate = async () => {
    const val = Number(uniformRate);
    if (isNaN(val) || val < 0 || val > 100) return;
    setSavingRate(true);
    try {
      const res = await affiliateAdminService.updateAllDefaultRates(val);
      await loadAll();
      showModal({
        type: 'success',
        title: 'Commission Rates Updated',
        message: res.message,
      });
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Update Failed',
        message: err?.message || 'Unable to update default commission rate.',
      });
    } finally {
      setSavingRate(false);
    }
  };

  const handleExportCsv = () => {
    if (!data?.affiliates) return;
    const headers = [
      'Affiliate ID',
      'Name',
      'Type',
      'Referral Code',
      'Commission Rate (%)',
      'Referrals',
      'Paid Referrals',
      'Total Earned (NGN)',
      'Status',
    ];
    const rows = data.affiliates.map((a) => [
      a.affiliateId,
      `"${(a.affiliateType === 'school' && a.schoolName ? a.schoolName : a.fullName).replace(/"/g, '""')}"`,
      a.affiliateType,
      a.referralCode,
      a.commissionRate,
      a.referralsCount,
      a.paidReferralsCount,
      a.totalEarned,
      a.approvalStatus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kschoolmate-affiliate-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = () => {
    showModal({
      type: 'warning',
      title: 'Confirm Logout',
      message: 'Are you sure you want to log out of the KSCHOOLMATE Admin Console?',
      confirmText: 'Log Out',
      cancelText: 'Cancel',
      onConfirm: () => logout(),
    });
  };

  // Monthly Performance Chart computation (exact Figma dual-axis grouped bars + amber trend line)
  const monthlySeries = useMemo(() => {
    if (data?.monthlyPerformance && data.monthlyPerformance.length > 0) {
      return data.monthlyPerformance;
    }
    return [
      { month: 'Jan', year: 2026, registrations: 0, successfulReferrals: 0, commissions: 0 },
      { month: 'Feb', year: 2026, registrations: 0, successfulReferrals: 0, commissions: 0 },
      { month: 'Mar', year: 2026, registrations: 0, successfulReferrals: 0, commissions: 0 },
      { month: 'Apr', year: 2026, registrations: 0, successfulReferrals: 0, commissions: 0 },
      { month: 'May', year: 2026, registrations: 0, successfulReferrals: 0, commissions: 0 },
      { month: 'Jun', year: 2026, registrations: 0, successfulReferrals: 0, commissions: 0 },
    ];
  }, [data?.monthlyPerformance]);

  const maxCount = Math.max(
    10,
    ...monthlySeries.map((m) => Math.max(m.registrations, m.successfulReferrals))
  );
  const maxComm = Math.max(10000, ...monthlySeries.map((m) => m.commissions));

  const chartW = 680;
  const chartH = 210;
  const padL = 42;
  const padR = 54;
  const padT = 16;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const commPoints = monthlySeries.map((m, idx) => {
    const groupW = plotW / monthlySeries.length;
    const cx = padL + idx * groupW + groupW / 2;
    const cy = padT + plotH - (m.commissions / maxComm) * plotH;
    return { cx, cy, ...m };
  });
  const commLinePath = commPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx} ${p.cy}`).join(' ');

  const displayName =
    user?.firstName && user?.lastName
      ? `${user.firstName} ${user.lastName}`
      : user?.firstName || user?.email?.split('@')[0] || 'Administrator';
  const roleLabel = isAffiliateManager ? 'Affiliate Manager' : 'Programme admin';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  const pendingAppsCount =
    data?.summary.pendingApplications ??
    (data?.affiliates || []).filter((a) => a.approvalStatus === 'Pending').length;
  const approvedAffCount =
    data?.summary.approvedAffiliates ??
    (data?.affiliates || []).filter((a) => a.approvalStatus === 'Approved').length;
  const paidRefsCount =
    data?.summary.successfulPaidReferrals ??
    (data?.referrals || []).filter((r) => r.paymentStatus === 'Paid').length;
  const pendingWithdrawalsCount = data?.summary.pendingWithdrawalsCount ?? 0;

  const allProgrammeNav: { key: SectionKey; label: string; icon: any; badge?: number; adminOnly?: boolean }[] = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'affiliates', label: 'Manage Affiliates', icon: Users, badge: pendingAppsCount || undefined },
    { key: 'referrals', label: 'Referral Management', icon: Link2 },
    { key: 'commissions', label: 'Commission Management', icon: Coins },
    { key: 'withdrawals', label: 'Withdrawal Requests', icon: Wallet, badge: pendingWithdrawalsCount || undefined },
    { key: 'managers', label: 'Affiliate Managers', icon: UserPlus, adminOnly: true },
    { key: 'settings', label: 'Affiliate Settings', icon: SlidersHorizontal },
    { key: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  ];
  const programmeNav = allProgrammeNav.filter((item) => !item.adminOnly || isMainAdmin);

  const renderSidebarContent = (onSelect?: () => void) => (
    <div className="flex flex-col h-full px-3 py-4 text-[#d4e7e0]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      {/* Sidebar Header */}
      <div className="flex items-center gap-2.5 px-1 pb-3">
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="bg-[#1d4641] hover:bg-[#255952] text-[#e4f8ef] p-2 rounded-[8px] transition-colors cursor-pointer shrink-0"
          title="Toggle sidebar"
        >
          <PanelLeft className="w-[18px] h-[18px]" />
        </button>
        {!sidebarCollapsed && (
          <span className="font-semibold text-[13px] text-[#f1fbf6] truncate">
            Admin workspace
          </span>
        )}
      </div>

      {/* PROGRAMME Label */}
      {!sidebarCollapsed && (
        <p className="px-2 pt-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a5c7bc]">
          PROGRAMME
        </p>
      )}

      <nav className="space-y-1 flex-1 overflow-y-auto">
        {programmeNav.map((item) => {
          const Icon = item.icon;
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSection(item.key);
                onSelect?.();
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-[8px] text-[12px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#23524b] text-white'
                  : 'text-[#d4e7e0] hover:bg-[#163f3b] hover:text-white'
              }`}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-[17px] h-[17px] shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!sidebarCollapsed && item.badge ? (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#f8edcf] text-[#775613]">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}

        {/* ACCOUNT Label */}
        {!sidebarCollapsed && (
          <p className="px-2 pt-5 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a5c7bc]">
            ACCOUNT
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setSection('notifications');
            onSelect?.();
          }}
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-[8px] text-[12px] font-semibold transition-colors cursor-pointer ${
            section === 'notifications'
              ? 'bg-[#23524b] text-white'
              : 'text-[#d4e7e0] hover:bg-[#163f3b] hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-[17px] h-[17px] shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Notifications</span>}
          </span>
          {!sidebarCollapsed && pendingAppsCount + pendingWithdrawalsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#f8edcf] text-[#775613]">
              {pendingAppsCount + pendingWithdrawalsCount}
            </span>
          )}
        </button>

        <Link
          href="/settings?tab=account"
          className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-[8px] text-[12px] font-semibold text-[#d4e7e0] hover:bg-[#163f3b] hover:text-white transition-colors"
        >
          <UserCircle className="w-[17px] h-[17px] shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Admin Profile</span>}
        </Link>

        {isMainAdmin && (
          <Link
            href="/dashboard"
            className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-[8px] text-[12px] font-semibold text-[#bdebd8] hover:bg-[#163f3b] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-[17px] h-[17px] shrink-0" />
            {!sidebarCollapsed && <span className="truncate">School Admin Portal</span>}
          </Link>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-[8px] text-[12px] font-semibold text-[#d4e7e0] hover:bg-[#163f3b] hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-[17px] h-[17px] shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Logout</span>}
        </button>
      </nav>

      {/* Bottom Restricted Pill */}
      <div className="pt-3">
        <div className="bg-[#1b403b] flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[#bdebd8] text-[11px] font-semibold">
          <Shield className="w-4 h-4 shrink-0" />
          {!sidebarCollapsed && (
            <span className="truncate">
              {isAffiliateManager ? 'Affiliate Manager' : 'Administrators only'}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen flex bg-[#f3f7f4] text-[#112f2b]"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-[#0d302e] shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[70px]' : 'w-[222px]'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-[250px] max-w-[82vw] bg-[#0d302e] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-[#1d4641] text-white"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent(() => setMobileNavOpen(false))}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar (Exact Figma Match) */}
        <header className="bg-white border-b border-[#dde8e2] sticky top-0 z-30 px-4 sm:px-7 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-[#e8f5ee] text-[#0f655e] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <div className="bg-[#0f766e] p-[7px] rounded-[9px] text-white">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <div
                  className="font-extrabold text-[15px] sm:text-[16px] text-[#112f2b] tracking-tight"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  KSCHOOLMATE
                </div>
                <div className="text-[9px] font-semibold tracking-[1px] text-[#0f655e] uppercase">
                  ADMIN CONSOLE
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-[13px] min-w-0 pl-1">
              <span className="text-[#67837b]">/</span>
              <span className="font-semibold text-[#112f2b] truncate">
                {SECTION_TITLES[section]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Search */}
            <div className="hidden md:flex items-center gap-2 bg-[#f6f9f7] border border-[#dde8e2] rounded-[8px] px-2.5 py-2 w-[210px] lg:w-[240px]">
              <Search className="w-4 h-4 text-[#46615c] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search affiliates, IDs…"
                className="bg-transparent text-[12px] text-[#112f2b] placeholder:text-[#46615c] focus:outline-none w-full"
              />
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setSection('notifications')}
              className="relative bg-[#e8f5ee] hover:bg-[#d7eee2] text-[#0f655e] p-2 rounded-[8px] transition-colors cursor-pointer"
              title="Affiliate alerts"
            >
              <Bell className="w-[17px] h-[17px]" />
              {pendingAppsCount + pendingWithdrawalsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#d4921c] text-white text-[9px] font-bold flex items-center justify-center">
                  {pendingAppsCount + pendingWithdrawalsCount}
                </span>
              )}
            </button>

            {/* Profile Identity */}
            <div className="flex items-center gap-2 pl-1">
              <div className="w-8 h-8 rounded-full bg-[#d5eee4] text-[#0f655e] font-bold text-xs flex items-center justify-center shrink-0">
                {initials || 'AD'}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-[12px] font-semibold text-[#112f2b]">{displayName}</div>
                <div className="text-[10px] text-[#46615c]">{roleLabel}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 px-4 sm:px-7 py-5 sm:py-6 max-w-[1320px] w-full mx-auto space-y-5">
          {/* =================================================================
              SECTION 1: OVERVIEW (EXACT FIGMA KSCHOOLMATE_Affiliate_Admin_Dashboard)
              ================================================================= */}
          {section === 'overview' && (
            <>
              {/* Hero Banner */}
              <div className="bg-[#123d39] rounded-[14px] px-5 sm:px-6 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[1.15px] uppercase text-[#b8ebd9]">
                    <Shield className="w-3.5 h-3.5" />
                    <span>AFFILIATE PROGRAMME &nbsp;/&nbsp; ADMIN</span>
                  </div>
                  <h1
                    className="text-[26px] sm:text-[34px] font-semibold text-white leading-tight"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    Affiliate Admin Dashboard
                  </h1>
                  <p className="text-[13px] sm:text-[14px] text-[#d0e8e0]">
                    Monitor referrals, manage commissions (10% standard rate), and process manual bank payouts.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 self-start sm:self-center bg-[#23534c] text-[#e4f8ef] text-[11px] font-semibold px-3 py-2 rounded-[7px] shrink-0">
                  <Shield className="w-3.5 h-3.5" />
                  <span>{isAffiliateManager ? 'Assigned Affiliate Manager' : 'Admin access only'}</span>
                </div>
              </div>

              {/* Filters Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#112f2b]">Filters</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={loadAll}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#46615c] hover:text-[#0f655e] cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f655e] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Reset filters
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="bg-white border border-[#dde8e2] rounded-[8px] px-3 py-2">
                    <label className="block text-[10px] font-semibold text-[#46615c]">Date Range</label>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-[#46615c] shrink-0" />
                      <select
                        value={dateRange}
                        onChange={(e) => setDateRange(e.target.value as any)}
                        className="w-full bg-transparent text-[12px] font-semibold text-[#112f2b] focus:outline-none cursor-pointer"
                      >
                        <option value="180">Last 6 months</option>
                        <option value="90">Last 90 days</option>
                        <option value="30">Last 30 days</option>
                        <option value="all">All time</option>
                      </select>
                    </div>
                  </div>

                  <div className="bg-white border border-[#dde8e2] rounded-[8px] px-3 py-2">
                    <label className="block text-[10px] font-semibold text-[#46615c]">Affiliate Type</label>
                    <select
                      value={affiliateTypeFilter}
                      onChange={(e) => setAffiliateTypeFilter(e.target.value as any)}
                      className="w-full mt-0.5 bg-transparent text-[12px] font-semibold text-[#112f2b] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All types</option>
                      <option value="individual">Individual (10%)</option>
                      <option value="school">School (10%)</option>
                    </select>
                  </div>

                  <div className="bg-white border border-[#dde8e2] rounded-[8px] px-3 py-2">
                    <label className="block text-[10px] font-semibold text-[#46615c]">Application Status</label>
                    <select
                      value={applicationStatusFilter}
                      onChange={(e) => setApplicationStatusFilter(e.target.value)}
                      className="w-full mt-0.5 bg-transparent text-[12px] font-semibold text-[#112f2b] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All applications</option>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Suspended">Suspended</option>
                      <option value="Deactivated">Deactivated</option>
                    </select>
                  </div>

                  <div className="bg-white border border-[#dde8e2] rounded-[8px] px-3 py-2">
                    <label className="block text-[10px] font-semibold text-[#46615c]">Commission Status</label>
                    <select
                      value={commissionStatusFilter}
                      onChange={(e) => setCommissionStatusFilter(e.target.value)}
                      className="w-full mt-0.5 bg-transparent text-[12px] font-semibold text-[#112f2b] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All commissions</option>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Paid">Paid</option>
                      <option value="Reversed">Reversed</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Programme Overview — 8 KPI Cards (Exact Figma 2×4 Grid) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2
                    className="text-[20px] sm:text-[22px] font-semibold text-[#112f2b]"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    Programme overview
                  </h2>
                  <span className="bg-[#e8f5ee] text-[#0f655e] text-[11px] font-semibold px-2.5 py-1 rounded-[6px]">
                    10% uniform rate · Live data
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {/* 1. Total Affiliates */}
                  <div className="bg-white border border-[#dde8e2] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e8f5ee] text-[#0f655e] p-1.5 rounded-[7px]">
                        <Users className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Total Affiliates</span>
                    </div>
                    <div
                      className="text-[28px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {(data?.summary.totalAffiliates ?? 0).toLocaleString()}
                    </div>
                    <p className="text-[11px] text-[#46615c]">All registered</p>
                  </div>

                  {/* 2. Pending Affiliate Applications */}
                  <div
                    onClick={() => setSection('affiliates')}
                    className="bg-white border border-[#dde8e2] hover:border-[#d4921c] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="bg-[#f8edcf] text-[#8a5d10] p-1.5 rounded-[7px]">
                        <Clock className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Pending Affiliate Applications</span>
                    </div>
                    <div
                      className="text-[28px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {pendingAppsCount.toLocaleString()}
                    </div>
                    <p className="text-[11px] font-semibold text-[#775613]">Needs review</p>
                  </div>

                  {/* 3. Approved Affiliates */}
                  <div className="bg-white border border-[#dde8e2] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e8f5ee] text-[#0f655e] p-1.5 rounded-[7px]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Approved Affiliates</span>
                    </div>
                    <div
                      className="text-[28px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {approvedAffCount.toLocaleString()}
                    </div>
                    <p className="text-[11px] text-[#46615c]">Active affiliates</p>
                  </div>

                  {/* 4. Total Referrals */}
                  <div className="bg-white border border-[#dde8e2] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e8f5ee] text-[#0f655e] p-1.5 rounded-[7px]">
                        <Link2 className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Total Referrals</span>
                    </div>
                    <div
                      className="text-[28px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {(data?.summary.totalReferrals ?? 0).toLocaleString()}
                    </div>
                    <p className="text-[11px] text-[#46615c]">All registrations</p>
                  </div>

                  {/* 5. Successful Paid Referrals */}
                  <div className="bg-white border border-[#dde8e2] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e8f5ee] text-[#0f655e] p-1.5 rounded-[7px]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Successful Paid Referrals</span>
                    </div>
                    <div
                      className="text-[28px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {paidRefsCount.toLocaleString()}
                    </div>
                    <p className="text-[11px] text-[#46615c]">Payment confirmed</p>
                  </div>

                  {/* 6. Total Commissions Generated */}
                  <div className="bg-white border border-[#dde8e2] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e8f5ee] text-[#0f655e] p-1.5 rounded-[7px]">
                        <Coins className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Total Commissions Generated</span>
                    </div>
                    <div
                      className="text-[26px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {formatNaira(data?.summary.totalCommissionsEarned)}
                    </div>
                    <p className="text-[11px] text-[#46615c]">Across all statuses</p>
                  </div>

                  {/* 7. Pending Withdrawals */}
                  <div
                    onClick={() => setSection('withdrawals')}
                    className="bg-white border border-[#dde8e2] hover:border-[#d4921c] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="bg-[#f8edcf] text-[#8a5d10] p-1.5 rounded-[7px]">
                        <Wallet className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Pending Withdrawals</span>
                    </div>
                    <div
                      className="text-[28px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {pendingWithdrawalsCount.toLocaleString()}
                    </div>
                    <p className="text-[11px] font-semibold text-[#775613]">
                      Awaiting manual payout ({formatNaira(data?.summary.pendingWithdrawalsAmount)})
                    </p>
                  </div>

                  {/* 8. Total Amount Withdrawn */}
                  <div className="bg-white border border-[#dde8e2] rounded-[11px] p-3.5 min-h-[118px] flex flex-col justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e8f5ee] text-[#0f655e] p-1.5 rounded-[7px]">
                        <Landmark className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#46615c]">Total Amount Withdrawn</span>
                    </div>
                    <div
                      className="text-[26px] font-semibold text-[#112f2b] leading-tight mt-1"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {formatNaira(data?.summary.totalPaidOut)}
                    </div>
                    <p className="text-[11px] text-[#46615c]">Completed manual payouts</p>
                  </div>
                </div>
              </div>

              {/* Charts Row: Monthly Performance + Commission Overview */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                {/* Monthly Performance Combo Chart */}
                <div className="xl:col-span-8 bg-white border border-[#dde8e2] rounded-[14px] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                    <div>
                      <h3
                        className="text-[17px] font-semibold text-[#112f2b]"
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                      >
                        Monthly performance
                      </h3>
                      <p className="text-[12px] text-[#46615c]">Affiliate activity and commissions</p>
                    </div>
                    <span className="bg-[#e8f5ee] text-[#0f655e] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-[6px]">
                      {monthlySeries[0]?.month} – {monthlySeries[monthlySeries.length - 1]?.month}{' '}
                      {monthlySeries[monthlySeries.length - 1]?.year}
                    </span>
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#46615c] mb-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#7bc9ad]" />
                      Registrations
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0f6b63]" />
                      Successful referrals
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-[#b0751e]" />
                      Commissions (₦)
                    </span>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[460px] h-[220px]">
                      {/* Horizontal gridlines + Y labels */}
                      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                        const y = padT + plotH - ratio * plotH;
                        const countVal = Math.round(maxCount * ratio);
                        const commVal = Math.round(maxComm * ratio);
                        const commLabel =
                          commVal >= 1000000
                            ? `₦${(commVal / 1000000).toFixed(1)}M`
                            : commVal >= 1000
                            ? `₦${Math.round(commVal / 1000)}K`
                            : `₦${commVal}`;
                        return (
                          <g key={ratio}>
                            <line
                              x1={padL}
                              x2={chartW - padR}
                              y1={y}
                              y2={y}
                              stroke="#edf3f0"
                              strokeWidth="1"
                            />
                            <text x={padL - 8} y={y + 3} textAnchor="end" fill="#67837b" fontSize="10">
                              {countVal}
                            </text>
                            <text x={chartW - padR + 8} y={y + 3} textAnchor="start" fill="#67837b" fontSize="10">
                              {commLabel}
                            </text>
                          </g>
                        );
                      })}

                      {/* Bars */}
                      {monthlySeries.map((m, idx) => {
                        const groupW = plotW / monthlySeries.length;
                        const center = padL + idx * groupW + groupW / 2;
                        const barW = 14;
                        const regH = Math.max(2, (m.registrations / maxCount) * plotH);
                        const paidH = Math.max(2, (m.successfulReferrals / maxCount) * plotH);
                        return (
                          <g key={`${m.month}-${m.year}`}>
                            <rect
                              x={center - barW - 2}
                              y={padT + plotH - regH}
                              width={barW}
                              height={regH}
                              rx={3}
                              fill="#7bc9ad"
                            />
                            <rect
                              x={center + 2}
                              y={padT + plotH - paidH}
                              width={barW}
                              height={paidH}
                              rx={3}
                              fill="#0f6b63"
                            />
                            <text
                              x={center}
                              y={chartH - 8}
                              textAnchor="middle"
                              fill="#46615c"
                              fontSize="11"
                              fontWeight="600"
                            >
                              {m.month}
                            </text>
                          </g>
                        );
                      })}

                      {/* Commission trend line */}
                      {commLinePath && (
                        <path
                          d={commLinePath}
                          fill="none"
                          stroke="#b0751e"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {commPoints.map((p) => (
                        <circle
                          key={`${p.month}-${p.year}-dot`}
                          cx={p.cx}
                          cy={p.cy}
                          r="3.5"
                          fill="#ffffff"
                          stroke="#b0751e"
                          strokeWidth="2"
                        />
                      ))}
                    </svg>
                  </div>
                </div>

                {/* Commission Overview Card */}
                <div className="xl:col-span-4 bg-white border border-[#dde8e2] rounded-[14px] p-5 flex flex-col justify-between">
                  <div>
                    <h3
                      className="text-[17px] font-semibold text-[#112f2b]"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      Commission overview
                    </h3>
                    <p className="text-[12px] text-[#46615c]">Breakdown by current status</p>

                    <div className="mt-4 bg-[#e8f5ee] rounded-[11px] p-4">
                      <p className="text-[11px] font-semibold text-[#0f655e]">Total Commission Generated</p>
                      <p
                        className="text-[26px] font-semibold text-[#112f2b] mt-0.5"
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                      >
                        {formatNaira(data?.commissionBreakdown?.total ?? data?.summary.totalCommissionsEarned)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 divide-y divide-[#eef3f0] text-[12px]">
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-[#46615c] font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#d4921c]" />
                        Pending Commissions
                      </span>
                      <span className="font-bold text-[#112f2b]">
                        {formatNaira(data?.commissionBreakdown?.pending ?? 0)}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-[#46615c] font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#3db38b]" />
                        Approved Commissions
                      </span>
                      <span className="font-bold text-[#112f2b]">
                        {formatNaira(data?.commissionBreakdown?.approved ?? 0)}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-[#46615c] font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#0f6b63]" />
                        Paid Commissions
                      </span>
                      <span className="font-bold text-[#112f2b]">
                        {formatNaira(data?.commissionBreakdown?.paid ?? 0)}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-[#46615c] font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#cf4642]" />
                        Reversed Commissions
                      </span>
                      <span className="font-bold text-[#112f2b]">
                        {formatNaira(data?.commissionBreakdown?.reversed ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions Strip */}
              <div className="bg-white border border-[#dde8e2] rounded-[14px] p-5 space-y-3">
                <h3
                  className="text-[16px] font-semibold text-[#112f2b]"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  Quick actions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
                  {[
                    { label: 'Review Affiliate Applications', icon: CheckCircle2, target: 'affiliates' as SectionKey },
                    { label: 'Manage Affiliates', icon: Users, target: 'affiliates' as SectionKey },
                    { label: 'Review Withdrawal Requests', icon: Wallet, target: 'withdrawals' as SectionKey },
                    ...(isMainAdmin
                      ? [{ label: 'Assign Affiliate Manager', icon: UserPlus, target: 'managers' as SectionKey }]
                      : [{ label: 'Manage Commission Rates', icon: SlidersHorizontal, target: 'settings' as SectionKey }]),
                    { label: 'Generate Reports', icon: BarChart3, target: 'reports' as SectionKey },
                  ].map((qa) => {
                    const Icon = qa.icon;
                    return (
                      <button
                        key={qa.label}
                        type="button"
                        onClick={() => setSection(qa.target)}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[9px] bg-[#f6f9f7] hover:bg-[#e8f5ee] border border-[#dde8e2] text-[12px] font-semibold text-[#112f2b] transition-colors cursor-pointer text-left"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-3.5 h-3.5 text-[#0f655e] shrink-0" />
                          <span className="truncate">{qa.label}</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#0f655e] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Table 1: Recent Affiliate Registrations */}
              <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
                <div className="p-5 flex items-center justify-between gap-3">
                  <div>
                    <h3
                      className="text-[17px] font-semibold text-[#112f2b]"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      Recent affiliate registrations
                    </h3>
                    <p className="text-[12px] text-[#46615c]">
                      Review the latest applications to join the programme.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('affiliates')}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0f655e] hover:underline cursor-pointer shrink-0"
                  >
                    <span>View All Affiliates</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead>
                      <tr className="bg-[#f3f7f4] border-y border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                        <th className="py-3 px-5">Affiliate Name</th>
                        <th className="py-3 px-4">Affiliate ID</th>
                        <th className="py-3 px-4">Affiliate Type</th>
                        <th className="py-3 px-4">Registration Date</th>
                        <th className="py-3 px-4">Email Address</th>
                        <th className="py-3 px-4">Application Status</th>
                        <th className="py-3 px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                      {filteredAffiliates.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#5e716d]">
                            No affiliate registrations found.
                          </td>
                        </tr>
                      ) : (
                        filteredAffiliates.slice(0, 5).map((aff) => (
                          <tr key={aff._id} className="hover:bg-[#fafcfb]">
                            <td className="py-3.5 px-5 font-semibold text-[#112f2b]">
                              {aff.affiliateType === 'school' && aff.schoolName ? aff.schoolName : aff.fullName}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[#46615c]">{aff.affiliateId}</td>
                            <td className="py-3.5 px-4 capitalize text-[#46615c]">{aff.affiliateType}</td>
                            <td className="py-3.5 px-4 text-[#46615c]">{formatDate(aff.createdAt)}</td>
                            <td className="py-3.5 px-4 text-[#46615c]">{aff.email}</td>
                            <td className="py-3.5 px-4">
                              <DotBadge status={aff.approvalStatus} />
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setViewingAffiliate(aff)}
                                  className="px-2.5 py-1 rounded-[6px] bg-[#f3f7f4] hover:bg-[#e5efe9] text-[#112f2b] font-semibold text-[11px] cursor-pointer"
                                >
                                  View
                                </button>
                                {aff.approvalStatus === 'Pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={actionLoadingId === aff._id}
                                      onClick={() => handleQuickAffiliateStatus(aff, 'Approved')}
                                      className="px-2.5 py-1 rounded-[6px] bg-[#e6f6ee] hover:bg-[#d1eedf] text-[#0f6b5b] font-semibold text-[11px] cursor-pointer"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      disabled={actionLoadingId === aff._id}
                                      onClick={() => handleQuickAffiliateStatus(aff, 'Suspended')}
                                      className="px-2.5 py-1 rounded-[6px] bg-[#fdecec] hover:bg-[#fad8d8] text-[#a12c29] font-semibold text-[11px] cursor-pointer"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Table 2: Recent Referral Activities */}
              <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
                <div className="p-5 flex items-center justify-between gap-3">
                  <div>
                    <h3
                      className="text-[17px] font-semibold text-[#112f2b]"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      Recent referral activities
                    </h3>
                    <p className="text-[12px] text-[#46615c]">
                      Track registrations, payments, and commission outcomes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('referrals')}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0f655e] hover:underline cursor-pointer shrink-0"
                  >
                    <span>View All Referrals</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-[#f3f7f4] border-y border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                        <th className="py-3 px-5">Student or School Referral ID</th>
                        <th className="py-3 px-4">Affiliate Name</th>
                        <th className="py-3 px-4">Affiliate Code</th>
                        <th className="py-3 px-4">Registration Date</th>
                        <th className="py-3 px-4">Payment Status</th>
                        <th className="py-3 px-5">Commission Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                      {filteredReferrals.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[#5e716d]">
                            No referral activities recorded yet.
                          </td>
                        </tr>
                      ) : (
                        filteredReferrals.slice(0, 5).map((r) => (
                          <tr key={r._id} className="hover:bg-[#fafcfb]">
                            <td className="py-3.5 px-5">
                              <div className="font-mono font-semibold text-[#112f2b]">{r.referralId}</div>
                              <div className="text-[11px] text-[#5e716d]">{r.referredName}</div>
                            </td>
                            <td className="py-3.5 px-4 text-[#112f2b] font-medium">
                              {r.affiliate?.schoolName || r.affiliate?.fullName || '—'}
                            </td>
                            <td className="py-3.5 px-4 font-mono font-semibold text-[#0f655e]">
                              {r.affiliateCodeUsed}
                            </td>
                            <td className="py-3.5 px-4 text-[#46615c]">{formatDate(r.createdAt)}</td>
                            <td className="py-3.5 px-4">
                              <DotBadge status={r.paymentStatus} />
                            </td>
                            <td className="py-3.5 px-5">
                              <DotBadge status={r.commissionStatus} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Table 3: Withdrawal Requests (Manual Bank Transfer Payouts) */}
              <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3
                        className="text-[17px] font-semibold text-[#112f2b]"
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                      >
                        Withdrawal requests
                      </h3>
                      <p className="text-[12px] text-[#46615c]">
                        Review payout requests, approve, and send funds manually to the affiliate&apos;s bank account.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('withdrawals')}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0f655e] hover:underline cursor-pointer shrink-0"
                    >
                      <span>View All Withdrawals</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {pendingWithdrawalsCount > 0 && (
                    <div className="bg-[#f8edcf] border border-[#ebd79f] rounded-[9px] px-3.5 py-2.5 flex items-center gap-2 text-[12px] font-semibold text-[#775613]">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        {pendingWithdrawalsCount} pending request{pendingWithdrawalsCount === 1 ? '' : 's'} need administrator attention (Manual bank transfer — no automatic third-party withdrawal).
                      </span>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-[#f3f7f4] border-y border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                        <th className="py-3 px-5">Affiliate Name</th>
                        <th className="py-3 px-4">Bank Account</th>
                        <th className="py-3 px-4">Withdrawal Amount</th>
                        <th className="py-3 px-4">Request Date</th>
                        <th className="py-3 px-4">Withdrawal Status</th>
                        <th className="py-3 px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                      {filteredWithdrawals.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[#5e716d]">
                            No withdrawal requests submitted yet.
                          </td>
                        </tr>
                      ) : (
                        filteredWithdrawals.slice(0, 5).map((w) => (
                          <tr key={w._id} className="hover:bg-[#fafcfb]">
                            <td className="py-3.5 px-5">
                              <div className="font-semibold text-[#112f2b]">
                                {w.affiliate?.schoolName || w.affiliate?.fullName || 'Affiliate'}
                              </div>
                              <div className="text-[11px] font-mono text-[#5e716d]">{w.reference}</div>
                            </td>
                            <td className="py-3.5 px-4 text-[#46615c]">
                              <div>{w.bankName}</div>
                              <div className="text-[11px] font-mono text-[#0f655e]">{w.accountNumber}</div>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#112f2b]">
                              {formatNaira(w.amount)}
                            </td>
                            <td className="py-3.5 px-4 text-[#46615c]">{formatDate(w.createdAt)}</td>
                            <td className="py-3.5 px-4">
                              <DotBadge status={w.status} />
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => setReviewWithdrawal(w)}
                                className={`px-3 py-1.5 rounded-[7px] text-[11px] font-semibold cursor-pointer ${
                                  w.status === 'Paid'
                                    ? 'bg-[#f3f7f4] text-[#112f2b] hover:bg-[#e5efe9]'
                                    : 'bg-[#fcf2da] text-[#8a5d10] hover:bg-[#f6e3b3]'
                                }`}
                              >
                                {w.status === 'Paid' ? 'View' : 'Review & Pay'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* =================================================================
              SECTION 2: MANAGE AFFILIATES
              ================================================================= */}
          {section === 'affiliates' && (
            <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
              <div className="p-5 border-b border-[#e6efe9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                    Manage Affiliates
                  </h2>
                  <p className="text-[12px] text-[#46615c]">
                    Approve applications, inspect profiles, or customize individual affiliate commission rates (default 10%).
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={affiliateTypeFilter}
                    onChange={(e) => setAffiliateTypeFilter(e.target.value as any)}
                    className="h-9 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12px] font-semibold text-[#112f2b]"
                  >
                    <option value="all">All types</option>
                    <option value="individual">Individual</option>
                    <option value="school">School</option>
                  </select>
                  <select
                    value={applicationStatusFilter}
                    onChange={(e) => setApplicationStatusFilter(e.target.value)}
                    className="h-9 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12px] font-semibold text-[#112f2b]"
                  >
                    <option value="all">All statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Deactivated">Deactivated</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#f3f7f4] border-b border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                      <th className="py-3 px-5">Affiliate</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Rate</th>
                      <th className="py-3 px-4">Referrals</th>
                      <th className="py-3 px-4">Total Earned</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                    {filteredAffiliates.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-[#5e716d]">
                          No affiliates match the current filters.
                        </td>
                      </tr>
                    ) : (
                      filteredAffiliates.map((aff) => (
                        <tr key={aff._id} className="hover:bg-[#fafcfb]">
                          <td className="py-3.5 px-5">
                            <div className="font-semibold text-[#112f2b]">
                              {aff.affiliateType === 'school' && aff.schoolName ? aff.schoolName : aff.fullName}
                            </div>
                            <div className="text-[11px] text-[#5e716d]">
                              {aff.email} • {aff.affiliateId}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 capitalize text-[#46615c]">{aff.affiliateType}</td>
                          <td className="py-3.5 px-4 font-mono font-bold text-[#0f655e]">{aff.referralCode}</td>
                          <td className="py-3.5 px-4 font-semibold text-[#112f2b]">{aff.commissionRate}%</td>
                          <td className="py-3.5 px-4 text-[#46615c]">
                            {aff.referralsCount} <span className="text-[11px] text-[#7c908b]">({aff.paidReferralsCount} paid)</span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#112f2b]">{formatNaira(aff.totalEarned)}</td>
                          <td className="py-3.5 px-4">
                            <DotBadge status={aff.approvalStatus} />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingAffiliate(aff)}
                                className="px-2.5 py-1 rounded-[6px] bg-[#f3f7f4] hover:bg-[#e5efe9] text-[#112f2b] font-semibold text-[11px] cursor-pointer"
                              >
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditAffiliate(aff)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#0f655e] hover:bg-[#0c524c] text-white font-semibold text-[11px] cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                Manage
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 3: REFERRAL MANAGEMENT
              ================================================================= */}
          {section === 'referrals' && (
            <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
              <div className="p-5 border-b border-[#e6efe9]">
                <h2 className="text-[20px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                  Referral Management
                </h2>
                <p className="text-[12px] text-[#46615c]">
                  Every student and school registered with an affiliate referral code.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="bg-[#f3f7f4] border-b border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                      <th className="py-3 px-5">Referral ID / Date</th>
                      <th className="py-3 px-4">Referred Student / School</th>
                      <th className="py-3 px-4">Affiliate</th>
                      <th className="py-3 px-4">Subscription</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-5">Commission Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                    {filteredReferrals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-[#5e716d]">
                          No referrals recorded yet.
                        </td>
                      </tr>
                    ) : (
                      filteredReferrals.map((r) => (
                        <tr key={r._id} className="hover:bg-[#fafcfb]">
                          <td className="py-3.5 px-5">
                            <div className="font-mono font-bold text-[#112f2b]">{r.referralId}</div>
                            <div className="text-[11px] text-[#5e716d]">{formatDate(r.createdAt)}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#112f2b]">{r.referredName}</div>
                            <div className="text-[11px] text-[#5e716d]">{r.referredEmail || r.accountType}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#112f2b]">
                              {r.affiliate?.schoolName || r.affiliate?.fullName || '—'}
                            </div>
                            <div className="text-[11px] font-mono text-[#0f655e]">{r.affiliateCodeUsed}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <DotBadge status={r.subscriptionStatus} />
                          </td>
                          <td className="py-3.5 px-4">
                            <DotBadge status={r.paymentStatus} />
                          </td>
                          <td className="py-3.5 px-5 font-bold text-[#112f2b]">
                            {formatNaira(r.totalCommissionEarned)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 4: COMMISSION MANAGEMENT
              ================================================================= */}
          {section === 'commissions' && (
            <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
              <div className="p-5 border-b border-[#e6efe9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                    Commission Management
                  </h2>
                  <p className="text-[12px] text-[#46615c]">
                    Approve, audit, or reverse generated affiliate commissions (10% standard rate).
                  </p>
                </div>
                <select
                  value={commissionStatusFilter}
                  onChange={(e) => setCommissionStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12px] font-semibold text-[#112f2b]"
                >
                  <option value="all">All statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Paid">Paid</option>
                  <option value="Reversed">Reversed</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[#f3f7f4] border-b border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                      <th className="py-3 px-5">Date / Ref</th>
                      <th className="py-3 px-4">Affiliate</th>
                      <th className="py-3 px-4">Referred User</th>
                      <th className="py-3 px-4">Payment / Rate</th>
                      <th className="py-3 px-4">Commission</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                    {filteredCommissions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-[#5e716d]">
                          No commission entries found.
                        </td>
                      </tr>
                    ) : (
                      filteredCommissions.map((c) => (
                        <tr key={c._id} className="hover:bg-[#fafcfb]">
                          <td className="py-3.5 px-5">
                            <div className="font-semibold text-[#112f2b]">{formatDate(c.createdAt)}</div>
                            <div className="text-[11px] font-mono text-[#5e716d]">{c.referralId}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#112f2b]">
                              {c.affiliate?.schoolName || c.affiliate?.fullName || '—'}
                            </div>
                            <div className="text-[11px] font-mono text-[#0f655e]">{c.affiliate?.referralCode}</div>
                          </td>
                          <td className="py-3.5 px-4 text-[#46615c]">{c.referredName}</td>
                          <td className="py-3.5 px-4 text-[#46615c]">
                            {formatNaira(c.transactionAmount)} ({c.commissionRate}%)
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#112f2b]">
                            {formatNaira(c.commissionEarned)}
                          </td>
                          <td className="py-3.5 px-4">
                            <DotBadge status={c.status} />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {c.status !== 'Approved' && c.status !== 'Paid' && (
                                <button
                                  type="button"
                                  disabled={actionLoadingId === c._id}
                                  onClick={() => handleCommissionStatus(c, 'Approved')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#e6f6ee] hover:bg-[#d1eedf] text-[#0f6b5b] text-[11px] font-semibold cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  Approve
                                </button>
                              )}
                              {c.status !== 'Reversed' && (
                                <button
                                  type="button"
                                  disabled={actionLoadingId === c._id}
                                  onClick={() => handleCommissionStatus(c, 'Reversed')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#fdecec] hover:bg-[#fad8d8] text-[#a12c29] text-[11px] font-semibold cursor-pointer"
                                >
                                  <XCircle className="w-3 h-3" />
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
            </div>
          )}

          {/* =================================================================
              SECTION 5: WITHDRAWAL REQUESTS (MANUAL BANK TRANSFER)
              ================================================================= */}
          {section === 'withdrawals' && (
            <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
              <div className="p-5 border-b border-[#e6efe9] space-y-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                    Withdrawal Requests (Manual Bank Payouts)
                  </h2>
                  <p className="text-[12px] text-[#46615c]">
                    Approve requests, manually transfer funds to the affiliate&apos;s bank account, then record the transfer receipt reference and mark Paid.
                  </p>
                </div>
                <div className="bg-[#f8edcf] border border-[#ebd79f] rounded-[9px] px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-[#775613]">
                  <Landmark className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Manual Payout Policy:</strong> No automatic third-party transfers are triggered. Every withdrawal is verified, approved, paid manually via bank transfer, and marked <strong>Paid</strong> by an authorised administrator or assigned Affiliate Manager.
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#f3f7f4] border-b border-[#e6efe9] text-[11px] font-semibold text-[#46615c]">
                      <th className="py-3 px-5">Ref / Date</th>
                      <th className="py-3 px-4">Affiliate</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Affiliate Bank Details</th>
                      <th className="py-3 px-4">Status &amp; Transfer Ref</th>
                      <th className="py-3 px-5 text-right">Manual Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0] text-[12px]">
                    {filteredWithdrawals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-[#5e716d]">
                          No withdrawal requests found.
                        </td>
                      </tr>
                    ) : (
                      filteredWithdrawals.map((w) => (
                        <tr key={w._id} className="hover:bg-[#fafcfb]">
                          <td className="py-3.5 px-5">
                            <div className="font-mono font-bold text-[#112f2b]">{w.reference}</div>
                            <div className="text-[11px] text-[#5e716d]">{formatDate(w.createdAt)}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#112f2b]">
                              {w.affiliate?.schoolName || w.affiliate?.fullName || 'Affiliate'}
                            </div>
                            <div className="text-[11px] text-[#5e716d]">
                              {w.affiliate?.email} • Code {w.affiliate?.referralCode}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#112f2b]">{formatNaira(w.amount)}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#112f2b]">{w.bankName}</div>
                            <div className="text-[11px] text-[#5e716d]">{w.accountName}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono font-bold text-[#0f655e]">{w.accountNumber}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(w.accountNumber);
                                  setCopiedKey(w._id);
                                  setTimeout(() => setCopiedKey(null), 1500);
                                }}
                                className="text-[#5e716d] hover:text-[#0f655e] cursor-pointer"
                                title="Copy account number"
                              >
                                {copiedKey === w._id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <DotBadge status={w.status} />
                            {w.paymentReference ? (
                              <div className="text-[11px] font-mono text-[#0f6b5b] mt-1">
                                Ref: {w.paymentReference}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => setReviewWithdrawal(w)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] bg-[#0f655e] hover:bg-[#0c524c] text-white font-semibold text-[11px] cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              {w.status === 'Paid' ? 'Details' : 'Review & Pay'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 6: AFFILIATE MANAGERS (ADMIN ASSIGNS DEDICATED MANAGERS)
              ================================================================= */}
          {section === 'managers' && isMainAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Assign Form Card */}
              <div className="lg:col-span-5 bg-white border border-[#dde8e2] rounded-[14px] p-5 space-y-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0f655e] bg-[#e8f5ee] px-2.5 py-1 rounded-full">
                    <UserPlus className="w-3 h-3" />
                    Manager Delegation
                  </span>
                  <h2
                    className="text-[19px] font-semibold text-[#112f2b] mt-2"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    Assign Affiliate Manager
                  </h2>
                  <p className="text-[12px] text-[#46615c] mt-0.5">
                    Assigned managers can sign into the Admin Console and manage ONLY the Affiliate Dashboard, referrals, commissions, and manual withdrawal requests.
                  </p>
                </div>

                <div className="flex items-center gap-2 p-1 rounded-[9px] bg-[#f3f7f4]">
                  <button
                    type="button"
                    onClick={() => setAssignMode('new')}
                    className={`flex-1 py-2 rounded-[7px] text-[12px] font-semibold cursor-pointer transition-colors ${
                      assignMode === 'new' ? 'bg-[#0f655e] text-white' : 'text-[#46615c]'
                    }`}
                  >
                    Create New Manager
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssignMode('existing')}
                    className={`flex-1 py-2 rounded-[7px] text-[12px] font-semibold cursor-pointer transition-colors ${
                      assignMode === 'existing' ? 'bg-[#0f655e] text-white' : 'text-[#46615c]'
                    }`}
                  >
                    Assign Existing Staff
                  </button>
                </div>

                <form onSubmit={handleAssignManager} className="space-y-3">
                  {assignMode === 'existing' ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-[#46615c] mb-1">
                        Select Staff Member
                      </label>
                      <select
                        value={selectedStaffId}
                        onChange={(e) => setSelectedStaffId(e.target.value)}
                        className="w-full h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12.5px] text-[#112f2b]"
                      >
                        <option value="">Choose staff member...</option>
                        {assignableStaff.map((st) => (
                          <option key={st._id} value={st._id}>
                            {st.fullName} ({st.email})
                          </option>
                        ))}
                      </select>
                      {assignableStaff.length === 0 && (
                        <p className="text-[11px] text-[#5e716d] mt-1.5">
                          No unassigned staff members found. Use &ldquo;Create New Manager&rdquo; to invite a dedicated Affiliate Manager.
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#46615c] mb-1">First Name *</label>
                          <input
                            type="text"
                            value={mgrFirstName}
                            onChange={(e) => setMgrFirstName(e.target.value)}
                            placeholder="e.g. Nneka"
                            className="w-full h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12.5px] text-[#112f2b] focus:bg-white focus:border-[#0f655e] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#46615c] mb-1">Last Name *</label>
                          <input
                            type="text"
                            value={mgrLastName}
                            onChange={(e) => setMgrLastName(e.target.value)}
                            placeholder="e.g. Adeyemi"
                            className="w-full h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12.5px] text-[#112f2b] focus:bg-white focus:border-[#0f655e] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#46615c] mb-1">Email Address *</label>
                        <input
                          type="email"
                          value={mgrEmail}
                          onChange={(e) => setMgrEmail(e.target.value)}
                          placeholder="manager@kschoolmate.com"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12.5px] text-[#112f2b] focus:bg-white focus:border-[#0f655e] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#46615c] mb-1">Phone Number (optional)</label>
                        <input
                          type="text"
                          value={mgrPhone}
                          onChange={(e) => setMgrPhone(e.target.value)}
                          placeholder="+234 800 000 0000"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12.5px] text-[#112f2b] focus:bg-white focus:border-[#0f655e] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#46615c] mb-1">
                          Initial Password (optional — auto-generated if left blank)
                        </label>
                        <input
                          type="text"
                          value={mgrPassword}
                          onChange={(e) => setMgrPassword(e.target.value)}
                          placeholder="Min 6 characters or leave blank"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[12.5px] text-[#112f2b] focus:bg-white focus:border-[#0f655e] focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={isAssigningMgr}
                    className="w-full h-10 rounded-[9px] bg-[#0f655e] hover:bg-[#0c524c] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    {isAssigningMgr ? 'Assigning...' : 'Assign Affiliate Manager'}
                  </button>
                </form>

                {createdMgrCredentials && (
                  <div className="rounded-[10px] bg-[#e8f5ee] border border-[#c3e5d5] p-3.5 text-[12px] space-y-1.5">
                    <p className="font-bold text-[#0f655e]">
                      Login Credentials for {createdMgrCredentials.name}
                    </p>
                    <div className="flex justify-between">
                      <span className="text-[#46615c]">Email:</span>
                      <span className="font-mono font-bold text-[#112f2b]">{createdMgrCredentials.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#46615c]">Password:</span>
                      <span className="font-mono font-bold text-[#112f2b]">{createdMgrCredentials.password}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `KSCHOOLMATE Affiliate Manager Login\nEmail: ${createdMgrCredentials.email}\nPassword: ${createdMgrCredentials.password}`
                        );
                        setCopiedKey('mgr-creds');
                        setTimeout(() => setCopiedKey(null), 1800);
                      }}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0f655e] hover:underline cursor-pointer"
                    >
                      {copiedKey === 'mgr-creds' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'mgr-creds' ? 'Copied credentials' : 'Copy login details'}
                    </button>
                  </div>
                )}
              </div>

              {/* Assigned Managers List */}
              <div className="lg:col-span-7 bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
                <div className="p-5 border-b border-[#e6efe9] flex items-center justify-between">
                  <div>
                    <h3 className="text-[17px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                      Assigned Affiliate Managers ({managers.length})
                    </h3>
                    <p className="text-[12px] text-[#46615c]">
                      Managers who can sign into the Admin Console to oversee the Affiliate Programme.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-[#eef3f0]">
                  {managers.length === 0 ? (
                    <div className="py-12 px-5 text-center text-[12.5px] text-[#5e716d]">
                      No Affiliate Managers assigned yet. Use the form on the left to assign a dedicated manager.
                    </div>
                  ) : (
                    managers.map((mgr) => (
                      <div key={mgr._id} className="p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-[#fafcfb]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#e8f5ee] text-[#0f655e] font-bold text-xs flex items-center justify-center shrink-0">
                            {(mgr.firstName?.[0] || mgr.email[0] || 'M').toUpperCase()}
                            {(mgr.lastName?.[0] || '').toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[13px] text-[#112f2b] truncate">{mgr.fullName}</div>
                            <div className="text-[11.5px] text-[#5e716d] truncate">
                              {mgr.email} {mgr.phoneNumber ? `• ${mgr.phoneNumber}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <DotBadge status={mgr.role === 'affiliate_manager' ? 'Approved' : 'Registered'} />
                          <button
                            type="button"
                            onClick={() => handleRevokeManager(mgr)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] bg-[#fdecec] hover:bg-[#fad8d8] text-[#a12c29] text-[11px] font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Revoke
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 7: AFFILIATE SETTINGS (10% UNIFORM COMMISSION + MANUAL PAYOUT)
              ================================================================= */}
          {section === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-[#dde8e2] rounded-[14px] p-5 space-y-4">
                <div>
                  <h2 className="text-[19px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                    Commission Rate Policy
                  </h2>
                  <p className="text-[12px] text-[#46615c]">
                    Both Personal (Individual) and School affiliates earn a uniform <strong>10%</strong> commission by default.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-[11px] bg-[#f3f7f4] border border-[#dde8e2]">
                    <p className="text-[11px] font-semibold text-[#46615c]">Individual Affiliate Rate</p>
                    <p className="text-[28px] font-semibold text-[#0f655e] mt-1" style={{ fontFamily: "'Outfit', sans-serif" }}>
                      10%
                    </p>
                    <p className="text-[11px] text-[#5e716d]">Standard default</p>
                  </div>
                  <div className="p-4 rounded-[11px] bg-[#f3f7f4] border border-[#dde8e2]">
                    <p className="text-[11px] font-semibold text-[#46615c]">School Affiliate Rate</p>
                    <p className="text-[28px] font-semibold text-[#0f655e] mt-1" style={{ fontFamily: "'Outfit', sans-serif" }}>
                      10%
                    </p>
                    <p className="text-[11px] text-[#5e716d]">Standard default</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#eef3f0] space-y-2.5">
                  <label className="block text-[11.5px] font-semibold text-[#112f2b]">
                    Sync All Existing Affiliates to Uniform Commission Rate (%)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={uniformRate}
                      onChange={(e) => setUniformRate(e.target.value)}
                      className="w-28 h-10 px-3 rounded-[8px] border border-[#dde8e2] bg-[#f6f9f7] text-[13px] font-bold text-[#112f2b]"
                    />
                    <button
                      type="button"
                      disabled={savingRate}
                      onClick={handleApplyUniformRate}
                      className="h-10 px-4 rounded-[8px] bg-[#0f655e] hover:bg-[#0c524c] text-white text-[12px] font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {savingRate ? 'Updating...' : 'Apply to All Affiliates'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#dde8e2] rounded-[14px] p-5 space-y-4">
                <div>
                  <h2 className="text-[19px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                    Payout &amp; Withdrawal Rules
                  </h2>
                  <p className="text-[12px] text-[#46615c]">
                    Active disbursement policy for the KSCHOOLMATE Affiliate Programme.
                  </p>
                </div>
                <div className="space-y-3 text-[12.5px]">
                  <div className="p-3.5 rounded-[10px] bg-[#f3f7f4] flex items-center justify-between">
                    <span className="text-[#46615c] font-medium">Disbursement Mode</span>
                    <span className="font-bold text-[#0f655e]">Manual Bank Transfer (Admin Approved)</span>
                  </div>
                  <div className="p-3.5 rounded-[10px] bg-[#f3f7f4] flex items-center justify-between">
                    <span className="text-[#46615c] font-medium">Auto-Withdrawal / 3rd-Party API</span>
                    <span className="font-bold text-[#a12c29]">Disabled</span>
                  </div>
                  <div className="p-3.5 rounded-[10px] bg-[#f3f7f4] flex items-center justify-between">
                    <span className="text-[#46615c] font-medium">Minimum Withdrawal Threshold</span>
                    <span className="font-bold text-[#112f2b]">₦10,000</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 8: REPORTS & ANALYTICS
              ================================================================= */}
          {section === 'reports' && (
            <div className="bg-white border border-[#dde8e2] rounded-[14px] overflow-hidden">
              <div className="p-5 border-b border-[#e6efe9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                    Affiliate Reports &amp; Analytics
                  </h2>
                  <p className="text-[12px] text-[#46615c]">
                    Top-performing affiliates ranked by total commissions earned.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#0f655e] hover:bg-[#0c524c] text-white text-[12px] font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export CSV Report
                </button>
              </div>
              <div className="divide-y divide-[#eef3f0]">
                {!data?.affiliates?.length ? (
                  <div className="py-12 text-center text-[12.5px] text-[#5e716d]">
                    No affiliate analytics available yet.
                  </div>
                ) : (
                  [...data.affiliates]
                    .sort((a, b) => (b.totalEarned || 0) - (a.totalEarned || 0))
                    .map((aff, i) => (
                      <div key={aff._id} className="p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-[#fafcfb]">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-[#e8f5ee] text-[#0f655e] font-bold text-xs flex items-center justify-center">
                            #{i + 1}
                          </span>
                          <div>
                            <div className="font-semibold text-[13px] text-[#112f2b]">
                              {aff.affiliateType === 'school' && aff.schoolName ? aff.schoolName : aff.fullName}
                            </div>
                            <div className="text-[11px] text-[#5e716d]">
                              Code: <span className="font-mono text-[#0f655e]">{aff.referralCode}</span> • {aff.referralsCount} referrals ({aff.paidReferralsCount} paid)
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[14px] text-[#0f655e]">{formatNaira(aff.totalEarned)}</div>
                          <div className="text-[11px] text-[#5e716d]">{aff.commissionRate}% rate</div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 9: NOTIFICATIONS
              ================================================================= */}
          {section === 'notifications' && (
            <div className="bg-white border border-[#dde8e2] rounded-[14px] p-5 space-y-4">
              <div>
                <h2 className="text-[20px] font-semibold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                  Affiliate Programme Alerts
                </h2>
                <p className="text-[12px] text-[#46615c]">
                  Items requiring administrator or affiliate manager review.
                </p>
              </div>
              <div className="space-y-2.5">
                {pendingWithdrawalsCount > 0 && (
                  <div className="p-4 rounded-[10px] bg-[#fcf2da] border border-[#ebd79f] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-bold text-[#775613]">
                        {pendingWithdrawalsCount} Manual Withdrawal Request{pendingWithdrawalsCount === 1 ? '' : 's'} Pending
                      </p>
                      <p className="text-[12px] text-[#8a5d10]">
                        Total pending payout: {formatNaira(data?.summary.pendingWithdrawalsAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('withdrawals')}
                      className="px-3.5 py-2 rounded-[8px] bg-[#0f655e] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Review Queue
                    </button>
                  </div>
                )}
                {pendingAppsCount > 0 && (
                  <div className="p-4 rounded-[10px] bg-[#e8f5ee] border border-[#cde6d8] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-bold text-[#0f655e]">
                        {pendingAppsCount} Affiliate Application{pendingAppsCount === 1 ? '' : 's'} Awaiting Approval
                      </p>
                      <p className="text-[12px] text-[#46615c]">Review and approve pending applicants.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('affiliates')}
                      className="px-3.5 py-2 rounded-[8px] bg-[#0f655e] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Review Applications
                    </button>
                  </div>
                )}
                {pendingWithdrawalsCount === 0 && pendingAppsCount === 0 && (
                  <div className="py-10 text-center text-[13px] text-[#5e716d]">
                    All caught up! No pending affiliate applications or withdrawal requests right now.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Restriction Notice (Exact Figma Match) */}
          <div className="pt-2 pb-6 flex items-center gap-2 text-[11px] text-[#5e716d]">
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>
              Restricted to authorised administrators and assigned affiliate managers. All affiliate payouts are processed manually via bank transfer.
            </span>
          </div>
        </main>
      </div>

      {/* View Affiliate Details Modal */}
      {viewingAffiliate && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                  Affiliate Profile
                </h3>
                <p className="text-xs text-[#5e716d]">{viewingAffiliate.affiliateId}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingAffiliate(null)}
                className="p-1.5 rounded-lg text-[#5e716d] hover:bg-[#f3f7f4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-[#eef3f0] text-[12.5px]">
              <div className="py-2 flex justify-between">
                <span className="text-[#5e716d]">Name</span>
                <span className="font-semibold text-[#112f2b]">{viewingAffiliate.fullName}</span>
              </div>
              {viewingAffiliate.schoolName && (
                <div className="py-2 flex justify-between">
                  <span className="text-[#5e716d]">School</span>
                  <span className="font-semibold text-[#112f2b]">{viewingAffiliate.schoolName}</span>
                </div>
              )}
              <div className="py-2 flex justify-between">
                <span className="text-[#5e716d]">Type</span>
                <span className="capitalize font-semibold text-[#112f2b]">{viewingAffiliate.affiliateType}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#5e716d]">Email</span>
                <span className="font-semibold text-[#112f2b]">{viewingAffiliate.email}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#5e716d]">Phone</span>
                <span className="font-semibold text-[#112f2b]">{viewingAffiliate.phoneNumber || '—'}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#5e716d]">Referral Code</span>
                <span className="font-mono font-bold text-[#0f655e]">{viewingAffiliate.referralCode}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#5e716d]">Commission Rate</span>
                <span className="font-bold text-[#112f2b]">{viewingAffiliate.commissionRate}%</span>
              </div>
              <div className="py-2 flex justify-between items-center">
                <span className="text-[#5e716d]">Status</span>
                <DotBadge status={viewingAffiliate.approvalStatus} />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewingAffiliate;
                  setViewingAffiliate(null);
                  openEditAffiliate(target);
                }}
                className="px-4 py-2 rounded-[8px] bg-[#0f655e] text-white text-xs font-semibold cursor-pointer"
              >
                Edit Status / Rate
              </button>
              <button
                type="button"
                onClick={() => setViewingAffiliate(null)}
                className="px-4 py-2 rounded-[8px] bg-[#f3f7f4] text-[#112f2b] text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Affiliate Modal */}
      {editingAffiliate && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#112f2b]" style={{ fontFamily: "'Outfit', sans-serif" }}>
                  Manage Affiliate
                </h2>
                <p className="text-xs text-[#5e716d] mt-0.5">
                  {editingAffiliate.fullName} ({editingAffiliate.referralCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAffiliate(null)}
                className="p-1.5 rounded-lg text-[#5e716d] hover:bg-[#f3f7f4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#46615c] mb-1.5">
                  Application / Account Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#dde8e2] text-sm focus:outline-none focus:border-[#0f655e]"
                >
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Deactivated">Deactivated</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#46615c] mb-1.5">
                  Commission Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={editRate}
                  onChange={(e) => setEditRate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#dde8e2] text-sm focus:outline-none focus:border-[#0f655e]"
                />
                <p className="text-xs text-[#5e716d] mt-1">
                  Standard default: 10% for both Personal (Individual) and School affiliates.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingAffiliate(null)}
                className="px-4 py-2.5 rounded-xl border border-[#dde8e2] text-sm font-semibold text-[#112f2b] hover:bg-[#f3f7f4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAffiliate}
                disabled={actionLoadingId === editingAffiliate._id}
                className="px-5 py-2.5 rounded-xl bg-[#0f655e] hover:bg-[#0c524c] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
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
          await loadAll();
          showModal({
            type: 'success',
            title: 'Manual Payout Updated',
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
    </div>
  );
}

export default function AffiliatesAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f3f7f4]">
          <Loader2 className="w-7 h-7 animate-spin text-[#0f655e]" />
        </div>
      }
    >
      <AffiliateAdminConsoleContent />
    </Suspense>
  );
}
