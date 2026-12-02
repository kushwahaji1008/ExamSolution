import { apiClient } from '@/lib/apiClient';

export interface WalletTransaction {
  id: string;
  userId: string;
  idempotencyKey: string;
  amount: number;
  type: 'CREDIT' | 'DEBIT' | string;
  description: string;
  referenceId: string;
  sourceService: string;
  timestamp: string;
}

export interface WalletTransactionsResponse {
  totalRecords: number;
  page: number;
  pageSize: number;
  transactions: WalletTransaction[];
}

export interface ReferralEntry {
  id: string;
  referredUserId: string;
  referredUserName: string;
  referralCode: string;
  coinsEarned: number;
  rewardedAt: string;
}

export interface ReferralSummaryResponse {
  referralCode: string;
  rewardPerReferral: number;
  totalReferrals: number;
  totalCoinsEarned: number;
  referredByCode?: string | null;
  welcomeBonusEarned: number;
  canApplyReferralCode: boolean;
  referrals: ReferralEntry[];
}

export interface ApplyReferralResponse {
  message: string;
  appliedCode: string;
  rewardCoins: number;
  balance: number;
}

export interface AdminUserWalletResponse {
  userId: string;
  balance: number;
  updatedAt?: string;
  totalTransactions: number;
  transactions: WalletTransaction[];
}

export interface AdminCreditCoinsRequest {
  userId: string;
  amount: number;
  reason: string;
  idempotencyKey?: string;
}

export interface AdminCreditCoinsResponse {
  message: string;
  userId: string;
  creditedAmount: number;
  balance: number;
}

export const walletApi = {
  getBalance: async (): Promise<{ balance: number; updatedAt?: string }> => {
    const { data } = await apiClient.get<{ balance: number; updatedAt?: string }>('/api/v1/Wallet/balance');
    return data;
  },

  getTransactions: async (
    page = 1,
    pageSize = 15,
    type?: 'CREDIT' | 'DEBIT' | 'ALL',
  ): Promise<WalletTransactionsResponse> => {
    const params: Record<string, string | number> = { page, pageSize };
    if (type && type !== 'ALL') {
      params.type = type;
    }
    const { data } = await apiClient.get<WalletTransactionsResponse>('/api/v1/Wallet/transactions', {
      params,
    });
    return data;
  },

  getReferralSummary: async (): Promise<ReferralSummaryResponse> => {
    const { data } = await apiClient.get<ReferralSummaryResponse>('/api/v1/Wallet/referral');
    return data;
  },

  applyReferralCode: async (referralCode: string): Promise<ApplyReferralResponse> => {
    const { data } = await apiClient.post<ApplyReferralResponse>('/api/v1/Wallet/referral/apply', {
      referralCode,
    });
    return data;
  },

  adminGetUserWallet: async (
    userId: string,
    page = 1,
    pageSize = 20,
  ): Promise<AdminUserWalletResponse> => {
    const { data } = await apiClient.get<AdminUserWalletResponse>(
      `/api/v1/Wallet/admin/user/${encodeURIComponent(userId)}`,
      { params: { page, pageSize } },
    );
    return data;
  },

  adminCreditCoins: async (
    payload: AdminCreditCoinsRequest,
  ): Promise<AdminCreditCoinsResponse> => {
    const { data } = await apiClient.post<AdminCreditCoinsResponse>(
      '/api/v1/Wallet/admin/credit',
      payload,
    );
    return data;
  },
};
