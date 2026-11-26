export type Language = 'ha' | 'en';
export type ThemeMode = 'light' | 'dark';

export type NetworkId = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';
export type DataCategory = 'SME' | 'Gifting' | 'Direct' | 'CG' | 'TalkMore';
export type CableProviderId = 'DSTV' | 'GOTV' | 'STARTIMES';
export type ElectricityDiscoId = 'KEDCO' | 'KAEDCO' | 'AEDC' | 'JED' | 'IKEDC' | 'EKEDC';
export type ExamBoardId = 'WAEC' | 'NECO' | 'JAMB';
export type VtuProviderName = 'ClubKonnect' | 'VTpass' | 'DataHub';
export type BiometricModality = 'fingerprint' | 'face';

export type ServiceTab = 'data' | 'airtime' | 'cable' | 'electricity' | 'exam';
export type AppTab = 'home' | 'buy' | 'history' | 'wallet' | 'profile' | 'admin';

export interface BiometricEnrollment {
  enrolled: boolean;
  modality: BiometricModality;
  credentialId: string;
  deviceLabel: string;
  enrolledAt: string;
  requireForTransactions: boolean;
  requireForLogin: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  walletBalance: number;
  referralCode: string;
  referralEarnings: number;
  referredCount: number;
  virtualAccountBank: string;
  virtualAccountNumber: string;
  virtualAccountName: string;
  hasPin: boolean;
  biometric: BiometricEnrollment | null;
  createdAt: string;
}

export interface DataPlan {
  id: string;
  network: NetworkId;
  category: DataCategory;
  name: string;
  size: string;
  validity: string;
  price: number;
  costPrice: number;
}

export interface CablePlan {
  id: string;
  provider: CableProviderId;
  name: string;
  price: number;
  costPrice: number;
}

export interface ExamProduct {
  id: ExamBoardId;
  name: string;
  description: string;
  price: number;
  costPrice: number;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  userId: string;
  userName: string;
  userPhone: string;
  type: 'data' | 'airtime' | 'cable' | 'electricity' | 'exam' | 'wallet_fund' | 'referral_claim';
  title: string;
  recipient: string;
  networkOrProvider?: string;
  amount: number;
  discountSaved: number;
  profit: number;
  status: 'success' | 'pending' | 'failed';
  authMethod: 'fingerprint' | 'face' | 'pin' | 'system';
  providerUsed: VtuProviderName | 'Monnify Virtual' | 'Paystack' | 'USSD';
  tokenOrPin?: string;
  customerName?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  titleHa: string;
  message: string;
  messageHa: string;
  type: 'success' | 'info' | 'security';
  read: boolean;
  createdAt: string;
}

export interface ReferralEntry {
  id: string;
  referredUserId?: string;
  friendName: string;
  friendPhone: string;
  totalBonusEarned: number;
  successfulOrdersCount?: number;
  lastEarnedAt?: string;
  joinedAt: string;
}

export interface ReferralCommissionEvent {
  id: string;
  referralId: string;
  friendName: string;
  friendPhone: string;
  serviceTitle: string;
  purchaseAmount: number;
  commissionEarned: number;
  createdAt: string;
}

export interface PriceAlert {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  network: NetworkId;
  targetPrice: number;
  currentPrice: number;
  active: boolean;
  triggeredAt?: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalRevenue: number;
    netProfit: number;
    totalUsers: number;
    totalTransactions: number;
    totalWalletFloat: number;
    providerBalance: number;
  };
  activeProvider: VtuProviderName;
  airtimeDiscountPct: Record<NetworkId, number>;
  electricityFee: number;
  cableFee: number;
  users: UserProfile[];
  transactions: TransactionRecord[];
  dataPlans: DataPlan[];
  cablePlans: CablePlan[];
  examProducts: ExamProduct[];
}

export interface PendingPurchasePayload {
  type: 'data' | 'airtime' | 'cable' | 'electricity' | 'exam';
  title: string;
  recipient: string;
  amount: number;
  discountSaved: number;
  networkOrProvider: string;
  planId?: string;
  meterType?: 'prepaid' | 'postpaid';
  quantity?: number;
  customerName?: string;
}
