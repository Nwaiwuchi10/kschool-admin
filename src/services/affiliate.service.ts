import { apiClient } from './api';

export interface AdminAffiliateRow {
  _id: string;
  affiliateId: string;
  referralCode: string;
  affiliateType: 'individual' | 'school';
  fullName: string;
  email: string;
  phoneNumber: string;
  username: string;
  country?: string;
  state?: string;
  city?: string;
  schoolName?: string;
  schoolType?: string;
  approvalStatus: 'Approved' | 'Pending' | 'Suspended' | 'Deactivated';
  commissionRate: number;
  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    isVerified?: boolean;
  };
  referralsCount: number;
  paidReferralsCount: number;
  totalEarned: number;
  createdAt: string;
}

export interface AdminAffiliateWithdrawal {
  _id: string;
  reference: string;
  affiliate?: {
    _id: string;
    affiliateId: string;
    fullName: string;
    schoolName?: string;
    email: string;
    referralCode: string;
  };
  amount: number;
  bankName: string;
  accountName: string;
  accountNumber: string;
  status: 'Pending' | 'Approved' | 'Processing' | 'Paid' | 'Rejected';
  payoutMethod?: string;
  paymentReference?: string;
  adminNote?: string;
  approvedAt?: string;
  processedAt?: string;
  createdAt: string;
}

export interface AdminAffiliateReferral {
  _id: string;
  referralId: string;
  affiliateCodeUsed: string;
  affiliate?: {
    _id: string;
    affiliateId: string;
    fullName: string;
    schoolName?: string;
    referralCode: string;
    affiliateType: 'individual' | 'school';
  };
  referredName: string;
  referredEmail?: string;
  accountType: 'Student' | 'School';
  schoolName?: string;
  subscriptionStatus: string;
  paymentStatus: string;
  commissionStatus: string;
  totalPaymentsAmount: number;
  totalCommissionEarned: number;
  createdAt: string;
}

export interface AdminAffiliateCommission {
  _id: string;
  referralId: string;
  referredName: string;
  affiliate?: {
    _id: string;
    affiliateId: string;
    fullName: string;
    schoolName?: string;
    referralCode: string;
  };
  paymentReference?: string;
  transactionAmount: number;
  commissionRate: number;
  commissionEarned: number;
  status: 'Pending' | 'Approved' | 'Paid' | 'Reversed';
  createdAt: string;
}

export interface AffiliateMonthlyPerformancePoint {
  month: string;
  year: number;
  registrations: number;
  successfulReferrals: number;
  commissions: number;
}

export interface AffiliateManagerUser {
  _id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  role: string;
  permissions: string[];
  createdAt?: string;
}

export interface AdminAffiliateOverview {
  summary: {
    totalAffiliates: number;
    pendingApplications?: number;
    approvedAffiliates?: number;
    individualAffiliates: number;
    schoolAffiliates: number;
    totalReferrals: number;
    successfulPaidReferrals?: number;
    totalCommissionsEarned: number;
    totalPaidOut: number;
    pendingWithdrawalsCount: number;
    pendingWithdrawalsAmount?: number;
    defaultCommissionRate?: number;
  };
  commissionBreakdown?: {
    total: number;
    pending: number;
    approved: number;
    paid: number;
    reversed: number;
  };
  monthlyPerformance?: AffiliateMonthlyPerformancePoint[];
  affiliates: AdminAffiliateRow[];
  withdrawals: AdminAffiliateWithdrawal[];
  referrals: AdminAffiliateReferral[];
  commissions: AdminAffiliateCommission[];
}

export const affiliateAdminService = {
  async getOverview(): Promise<AdminAffiliateOverview> {
    const res = await apiClient.get<AdminAffiliateOverview>('/affiliates/admin/overview');
    return res.data;
  },

  async updateAffiliate(
    id: string,
    body: { approvalStatus?: 'Approved' | 'Pending' | 'Suspended' | 'Deactivated'; commissionRate?: number }
  ): Promise<{ message: string; affiliate: AdminAffiliateRow }> {
    const res = await apiClient.patch(`/affiliates/admin/${id}`, body);
    return res.data;
  },

  async updateWithdrawal(
    withdrawalId: string,
    body: {
      status: 'Pending' | 'Approved' | 'Processing' | 'Paid' | 'Rejected';
      adminNote?: string;
      paymentReference?: string;
    }
  ): Promise<{ message: string; withdrawal: AdminAffiliateWithdrawal }> {
    const res = await apiClient.patch(`/affiliates/admin/withdrawals/${withdrawalId}`, body);
    return res.data;
  },

  async updateCommission(
    commissionId: string,
    body: { status: 'Pending' | 'Approved' | 'Paid' | 'Reversed' }
  ): Promise<{ message: string; commission: AdminAffiliateCommission }> {
    const res = await apiClient.patch(`/affiliates/admin/commissions/${commissionId}`, body);
    return res.data;
  },

  async getManagers(): Promise<{
    managers: AffiliateManagerUser[];
    assignableStaff: AffiliateManagerUser[];
  }> {
    const res = await apiClient.get('/affiliates/admin/managers');
    return res.data;
  },

  async assignManager(payload: {
    userId?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phoneNumber?: string;
    password?: string;
  }): Promise<{
    message: string;
    manager: AffiliateManagerUser;
    temporaryPassword?: string;
  }> {
    const res = await apiClient.post('/affiliates/admin/managers', payload);
    return res.data;
  },

  async revokeManager(userId: string): Promise<{ message: string }> {
    const res = await apiClient.delete(`/affiliates/admin/managers/${userId}`);
    return res.data;
  },

  async updateAllDefaultRates(commissionRate: number): Promise<{ message: string; commissionRate: number }> {
    const res = await apiClient.patch('/affiliates/admin/settings/default-rate', { commissionRate });
    return res.data;
  },
};
