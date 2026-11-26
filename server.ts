import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import type {
  CablePlan,
  DataPlan,
  ExamProduct,
  NetworkId,
  NotificationItem,
  PriceAlert,
  ReferralCommissionEvent,
  ReferralEntry,
  TransactionRecord,
  UserProfile,
  VtuProviderName,
} from './src/types';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface InternalUser extends UserProfile {
  pinHash: string;
  biometricPublicKeySpki?: string;
}

interface PendingOtp {
  code: string;
  name?: string;
  referralCode?: string;
  expiresAt: number;
}

interface PendingChallenge {
  challenge: string;
  phone?: string;
  userId?: string;
  expiresAt: number;
}

interface ApprovalTicket {
  userId: string;
  amount: number;
  authMethod: 'fingerprint' | 'face' | 'pin';
  expiresAt: number;
  used: boolean;
}

function hashSecret(value: string, salt?: string): string {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, usedSalt, 64).toString('hex');
  return `${usedSalt}:${derived}`;
}

function verifySecret(value: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(value, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signSessionToken(payload: { userId: string; role: 'user' | 'admin'; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string): { userId: string; role: 'user' | 'admin'; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length === 13) {
    return '0' + digits.slice(3);
  }
  return digits;
}

function verifyEcdsaP256Signature(spkiBase64Url: string, challenge: string, signatureBase64Url: string): boolean {
  try {
    const spkiDer = Buffer.from(spkiBase64Url, 'base64url');
    const publicKey = crypto.createPublicKey({
      key: spkiDer,
      format: 'der',
      type: 'spki',
    });
    const sigBuf = Buffer.from(signatureBase64Url, 'base64url');
    return crypto.verify(
      'sha256',
      Buffer.from(challenge, 'utf8'),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      sigBuf
    );
  } catch {
    return false;
  }
}

function randomDigits(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += crypto.randomInt(0, 10).toString();
  }
  return out;
}

function generateMeterToken(): string {
  return [randomDigits(4), randomDigits(4), randomDigits(4), randomDigits(4), randomDigits(4)].join('-');
}

function generateExamPin(board: string): string {
  return `${board}-${randomDigits(4)}-${randomDigits(4)}-${randomDigits(4)}`;
}

// --- In-Memory Authoritative VTU Store ---
const VALID_VTU_PROVIDERS: VtuProviderName[] = ['ClubKonnect', 'VTpass', 'DataHub'];
const envProvider = process.env.VTU_ACTIVE_PROVIDER as VtuProviderName | undefined;
let activeProvider: VtuProviderName =
  envProvider && VALID_VTU_PROVIDERS.includes(envProvider) ? envProvider : 'ClubKonnect';
let vtuProviderBalance = 485200;
let electricityFee = 50;
let cableFee = 50;
let claimedAdminPasscodeHash: string | null = null;

const airtimeDiscountPct: Record<NetworkId, number> = {
  MTN: 2.5,
  AIRTEL: 2.5,
  GLO: 3.0,
  '9MOBILE': 3.0,
};

const dataPlans: DataPlan[] = [
  // MTN
  { id: 'mtn-sme-500mb', network: 'MTN', category: 'SME', name: 'MTN 500MB SME', size: '500MB', validity: '30 Days', price: 145, costPrice: 130 },
  { id: 'mtn-sme-1gb', network: 'MTN', category: 'SME', name: 'MTN 1GB SME', size: '1GB', validity: '30 Days', price: 265, costPrice: 245 },
  { id: 'mtn-sme-2gb', network: 'MTN', category: 'SME', name: 'MTN 2GB SME', size: '2GB', validity: '30 Days', price: 530, costPrice: 490 },
  { id: 'mtn-sme-5gb', network: 'MTN', category: 'SME', name: 'MTN 5GB SME', size: '5GB', validity: '30 Days', price: 1325, costPrice: 1225 },
  { id: 'mtn-cg-1gb', network: 'MTN', category: 'CG', name: 'MTN 1GB Corporate', size: '1GB', validity: '30 Days', price: 280, costPrice: 260 },
  { id: 'mtn-cg-3gb', network: 'MTN', category: 'CG', name: 'MTN 3GB Corporate', size: '3GB', validity: '30 Days', price: 840, costPrice: 780 },
  { id: 'mtn-gift-1.5gb', network: 'MTN', category: 'Gifting', name: 'MTN 1.5GB Gifting', size: '1.5GB', validity: '30 Days', price: 980, costPrice: 930 },
  { id: 'mtn-direct-4.5gb', network: 'MTN', category: 'Direct', name: 'MTN 4.5GB Direct', size: '4.5GB', validity: '30 Days', price: 1950, costPrice: 1850 },

  // AIRTEL
  { id: 'airtel-cg-500mb', network: 'AIRTEL', category: 'CG', name: 'Airtel 500MB CG', size: '500MB', validity: '30 Days', price: 150, costPrice: 135 },
  { id: 'airtel-cg-1gb', network: 'AIRTEL', category: 'CG', name: 'Airtel 1GB CG', size: '1GB', validity: '30 Days', price: 285, costPrice: 265 },
  { id: 'airtel-cg-2gb', network: 'AIRTEL', category: 'CG', name: 'Airtel 2GB CG', size: '2GB', validity: '30 Days', price: 570, costPrice: 530 },
  { id: 'airtel-sme-5gb', network: 'AIRTEL', category: 'SME', name: 'Airtel 5GB SME', size: '5GB', validity: '30 Days', price: 1400, costPrice: 1310 },
  { id: 'airtel-gift-3gb', network: 'AIRTEL', category: 'Gifting', name: 'Airtel 3GB Gifting', size: '3GB', validity: '30 Days', price: 1450, costPrice: 1380 },
  { id: 'airtel-direct-10gb', network: 'AIRTEL', category: 'Direct', name: 'Airtel 10GB Direct', size: '10GB', validity: '30 Days', price: 2920, costPrice: 2790 },
  { id: 'airtel-talkmore-150', network: 'AIRTEL', category: 'TalkMore', name: 'Airtel TalkMore ₦150', size: '₦450 + 50MB', validity: '7 Days', price: 145, costPrice: 138 },
  { id: 'airtel-talkmore-250', network: 'AIRTEL', category: 'TalkMore', name: 'Airtel TalkMore ₦250', size: '₦750 + 100MB', validity: '7 Days', price: 242, costPrice: 230 },
  { id: 'airtel-talkmore-500', network: 'AIRTEL', category: 'TalkMore', name: 'Airtel TalkMore ₦500', size: '₦1,750 + 200MB', validity: '14 Days', price: 485, costPrice: 465 },
  { id: 'airtel-talkmore-1000', network: 'AIRTEL', category: 'TalkMore', name: 'Airtel TalkMore ₦1,000', size: '₦3,500 + 500MB', validity: '30 Days', price: 970, costPrice: 935 },
  { id: 'airtel-talkmore-2000', network: 'AIRTEL', category: 'TalkMore', name: 'Airtel TalkMore ₦2,000', size: '₦7,500 + 1GB', validity: '30 Days', price: 1940, costPrice: 1875 },

  // GLO
  { id: 'glo-cg-1gb', network: 'GLO', category: 'CG', name: 'Glo 1GB Corporate', size: '1GB', validity: '30 Days', price: 255, costPrice: 235 },
  { id: 'glo-cg-2gb', network: 'GLO', category: 'CG', name: 'Glo 2GB Corporate', size: '2GB', validity: '30 Days', price: 510, costPrice: 470 },
  { id: 'glo-sme-5gb', network: 'GLO', category: 'SME', name: 'Glo 5GB SME', size: '5GB', validity: '30 Days', price: 1275, costPrice: 1180 },
  { id: 'glo-direct-3.9gb', network: 'GLO', category: 'Direct', name: 'Glo 3.9GB Direct', size: '3.9GB', validity: '30 Days', price: 960, costPrice: 910 },
  { id: 'glo-gift-7.5gb', network: 'GLO', category: 'Gifting', name: 'Glo 7.5GB Gifting', size: '7.5GB', validity: '30 Days', price: 1920, costPrice: 1830 },

  // 9MOBILE
  { id: '9mob-sme-1gb', network: '9MOBILE', category: 'SME', name: '9mobile 1GB SME', size: '1GB', validity: '30 Days', price: 210, costPrice: 190 },
  { id: '9mob-sme-2gb', network: '9MOBILE', category: 'SME', name: '9mobile 2GB SME', size: '2GB', validity: '30 Days', price: 420, costPrice: 380 },
  { id: '9mob-cg-5gb', network: '9MOBILE', category: 'CG', name: '9mobile 5GB CG', size: '5GB', validity: '30 Days', price: 1050, costPrice: 960 },
  { id: '9mob-gift-4.5gb', network: '9MOBILE', category: 'Gifting', name: '9mobile 4.5GB Gifting', size: '4.5GB', validity: '30 Days', price: 1850, costPrice: 1750 },
  { id: '9mob-direct-11gb', network: '9MOBILE', category: 'Direct', name: '9mobile 11GB Direct', size: '11GB', validity: '30 Days', price: 3750, costPrice: 3600 },
];

const cablePlans: CablePlan[] = [
  { id: 'dstv-padi', provider: 'DSTV', name: 'DStv Padi', price: 3600, costPrice: 3520 },
  { id: 'dstv-yanga', provider: 'DSTV', name: 'DStv Yanga', price: 5100, costPrice: 4990 },
  { id: 'dstv-confam', provider: 'DSTV', name: 'DStv Confam', price: 9300, costPrice: 9110 },
  { id: 'dstv-compact', provider: 'DSTV', name: 'DStv Compact', price: 15700, costPrice: 15380 },
  { id: 'gotv-smallie', provider: 'GOTV', name: 'GOtv Smallie', price: 1575, costPrice: 1535 },
  { id: 'gotv-jinja', provider: 'GOTV', name: 'GOtv Jinja', price: 3300, costPrice: 3220 },
  { id: 'gotv-jolli', provider: 'GOTV', name: 'GOtv Jolli', price: 4850, costPrice: 4740 },
  { id: 'gotv-max', provider: 'GOTV', name: 'GOtv Max', price: 7200, costPrice: 7040 },
  { id: 'startimes-nova', provider: 'STARTIMES', name: 'StarTimes Nova', price: 1900, costPrice: 1840 },
  { id: 'startimes-basic', provider: 'STARTIMES', name: 'StarTimes Basic', price: 3700, costPrice: 3600 },
  { id: 'startimes-classic', provider: 'STARTIMES', name: 'StarTimes Classic', price: 5500, costPrice: 5360 },
];

const examProducts: ExamProduct[] = [
  { id: 'WAEC', name: 'WAEC Result Checker e-PIN', description: 'Instant WAEC scratch card PIN & Serial', price: 3450, costPrice: 3300 },
  { id: 'NECO', name: 'NECO Result Token', description: 'Official NECO verification token', price: 1250, costPrice: 1120 },
  { id: 'JAMB', name: 'JAMB UTME / DE e-PIN', description: 'JAMB registration profile vending PIN', price: 6200, costPrice: 5950 },
];

const users = new Map<string, InternalUser>();
const otpStore = new Map<string, PendingOtp>();
const challengeStore = new Map<string, PendingChallenge>();
const approvalStore = new Map<string, ApprovalTicket>();
const notificationsByUser = new Map<string, NotificationItem[]>();
const referralsByUser = new Map<string, ReferralEntry[]>();
const referralCommissionsByUser = new Map<string, ReferralCommissionEvent[]>();
const priceAlerts: PriceAlert[] = [
  {
    id: 'alt_seed_1',
    userId: 'usr_sani',
    planId: 'mtn-sme-5gb',
    planName: 'MTN 5GB SME',
    network: 'MTN',
    targetPrice: 1250,
    currentPrice: 1325,
    active: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

function seedInitialData() {
  const defaultPinHash = hashSecret('1234');
  const u1: InternalUser = {
    id: 'usr_sani',
    name: 'Sani Abdullahi',
    phone: '08031234567',
    role: 'user',
    status: 'active',
    walletBalance: 15450,
    referralCode: 'ANGON-SANI24',
    referralEarnings: 615,
    referredCount: 3,
    virtualAccountBank: 'Wema Bank (Monnify)',
    virtualAccountNumber: '9948271034',
    virtualAccountName: 'Angon/Sani Abdullahi',
    hasPin: true,
    pinHash: defaultPinHash,
    biometric: null,
    createdAt: new Date(Date.now() - 86400000 * 18).toISOString(),
  };

  const u2: InternalUser = {
    id: 'usr_amina',
    name: 'Amina Yusuf',
    phone: '08029876543',
    role: 'user',
    status: 'active',
    walletBalance: 8200,
    referralCode: 'ANGON-AMINA9',
    referralEarnings: 180,
    referredCount: 1,
    virtualAccountBank: 'Moniepoint MFB',
    virtualAccountNumber: '8820194412',
    virtualAccountName: 'Angon/Amina Yusuf',
    hasPin: true,
    pinHash: defaultPinHash,
    biometric: null,
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
  };

  const u3: InternalUser = {
    id: 'usr_bello',
    name: 'Bello Ibrahim',
    phone: '07064419902',
    role: 'user',
    status: 'active',
    walletBalance: 24900,
    referralCode: 'ANGON-BELLO7',
    referralEarnings: 450,
    referredCount: 2,
    virtualAccountBank: 'Wema Bank (Monnify)',
    virtualAccountNumber: '9948279981',
    virtualAccountName: 'Angon/Bello Ibrahim',
    hasPin: true,
    pinHash: defaultPinHash,
    biometric: null,
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
  };

  users.set(u1.id, u1);
  users.set(u2.id, u2);
  users.set(u3.id, u3);

  referralsByUser.set(u1.id, [
    {
      id: 'ref_1',
      referredUserId: 'usr_amina',
      friendName: 'Amina Yusuf',
      friendPhone: '0802***6543',
      totalBonusEarned: 240,
      successfulOrdersCount: 2,
      lastEarnedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      joinedAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    },
    {
      id: 'ref_2',
      referredUserId: 'usr_bello',
      friendName: 'Bello Ibrahim',
      friendPhone: '0706***9902',
      totalBonusEarned: 225,
      successfulOrdersCount: 1,
      lastEarnedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      joinedAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    },
    {
      id: 'ref_3',
      friendName: 'Fatima Danjuma',
      friendPhone: '0814***3310',
      totalBonusEarned: 150,
      successfulOrdersCount: 1,
      lastEarnedAt: new Date(Date.now() - 86400000).toISOString(),
      joinedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
  ]);

  referralCommissionsByUser.set(u1.id, [
    {
      id: 'rc_1',
      referralId: 'ref_3',
      friendName: 'Fatima Danjuma',
      friendPhone: '0814***3310',
      serviceTitle: 'KAEDCO Prepaid Token',
      purchaseAmount: 10000,
      commissionEarned: 150,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'rc_2',
      referralId: 'ref_1',
      friendName: 'Amina Yusuf',
      friendPhone: '0802***6543',
      serviceTitle: 'KEDCO Prepaid Token',
      purchaseAmount: 10000,
      commissionEarned: 150,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'rc_3',
      referralId: 'ref_2',
      friendName: 'Bello Ibrahim',
      friendPhone: '0706***9902',
      serviceTitle: 'DStv Compact Renewal',
      purchaseAmount: 15000,
      commissionEarned: 225,
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: 'rc_4',
      referralId: 'ref_1',
      friendName: 'Amina Yusuf',
      friendPhone: '0802***6543',
      serviceTitle: 'AEDC Prepaid Token',
      purchaseAmount: 6000,
      commissionEarned: 90,
      createdAt: new Date(Date.now() - 86400000 * 9).toISOString(),
    },
  ]);

  notificationsByUser.set(u1.id, [
    {
      id: 'notif_1',
      title: 'Welcome to Angonfararbudurwa',
      titleHa: 'Barka da zuwa Angonfararbudurwa',
      message: 'Enable Fingerprint or Face ID in Profile for one-tap secure purchases.',
      messageHa: 'Kunna Yatsa ko Face ID a cikin Bayani domin ciniki cikin tsaro.',
      type: 'security',
      read: false,
      createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
  ]);
}

const transactions: TransactionRecord[] = [
  {
    id: 'tx_101',
    reference: 'ANG-261125-8841',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 2GB SME',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 530,
    discountSaved: 0,
    profit: 40,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'ClubKonnect',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'tx_102',
    reference: 'ANG-261125-7420',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'electricity',
    title: 'KEDCO Prepaid Token',
    recipient: '45091288310',
    networkOrProvider: 'KEDCO',
    customerName: 'Sani Abdullahi (Sabon Gari, Kano)',
    amount: 5050,
    discountSaved: 0,
    profit: 50,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'VTpass',
    tokenOrPin: '4920-1834-7721-9045-3112',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'tx_103',
    reference: 'ANG-261124-5102',
    userId: 'usr_amina',
    userName: 'Amina Yusuf',
    userPhone: '08029876543',
    type: 'data',
    title: 'Airtel 1GB CG',
    recipient: '08029876543',
    networkOrProvider: 'AIRTEL',
    amount: 285,
    discountSaved: 0,
    profit: 20,
    status: 'success',
    authMethod: 'face',
    providerUsed: 'DataHub',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'tx_104',
    reference: 'ANG-261123-3918',
    userId: 'usr_bello',
    userName: 'Bello Ibrahim',
    userPhone: '07064419902',
    type: 'cable',
    title: 'GOtv Jolli',
    recipient: '7029184712',
    networkOrProvider: 'GOTV',
    customerName: 'Bello Ibrahim',
    amount: 4900,
    discountSaved: 0,
    profit: 160,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'VTpass',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
];

function monthsAgoIso(monthsAgo: number, dayOfMonth: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  d.setDate(Math.min(dayOfMonth, 28));
  d.setHours(11, 20, 0, 0);
  return d.toISOString();
}

const historicalSaniTransactions: TransactionRecord[] = [
  {
    id: 'tx_hist_nov1',
    reference: 'ANG-261114-4412',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Airtel 10GB Direct',
    recipient: '07015445432',
    networkOrProvider: 'AIRTEL',
    amount: 2920,
    discountSaved: 0,
    profit: 130,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(0, 14),
  },
  {
    id: 'tx_hist_nov2',
    reference: 'ANG-261105-2104',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 5GB SME',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1325,
    discountSaved: 0,
    profit: 100,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(0, 5),
  },
  {
    id: 'tx_hist_oct1',
    reference: 'ANG-261022-9102',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Airtel 10GB Direct',
    recipient: '07015445432',
    networkOrProvider: 'AIRTEL',
    amount: 2920,
    discountSaved: 0,
    profit: 130,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'VTpass',
    createdAt: monthsAgoIso(1, 22),
  },
  {
    id: 'tx_hist_oct2',
    reference: 'ANG-261015-6631',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 5GB SME',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1325,
    discountSaved: 0,
    profit: 100,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(1, 15),
  },
  {
    id: 'tx_hist_oct3',
    reference: 'ANG-261009-3381',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Airtel TalkMore ₦1,000',
    recipient: '07015445432',
    networkOrProvider: 'AIRTEL',
    amount: 970,
    discountSaved: 0,
    profit: 35,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'DataHub',
    createdAt: monthsAgoIso(1, 9),
  },
  {
    id: 'tx_hist_oct4',
    reference: 'ANG-261003-1129',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'airtime',
    title: 'MTN ₦2,000 Airtime',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1950,
    discountSaved: 50,
    profit: 26,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(1, 3),
  },
  {
    id: 'tx_hist_sep1',
    reference: 'ANG-260924-7741',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Airtel 5GB SME',
    recipient: '07015445432',
    networkOrProvider: 'AIRTEL',
    amount: 1400,
    discountSaved: 0,
    profit: 90,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'DataHub',
    createdAt: monthsAgoIso(2, 24),
  },
  {
    id: 'tx_hist_sep2',
    reference: 'ANG-260916-5501',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 5GB SME',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1325,
    discountSaved: 0,
    profit: 100,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(2, 16),
  },
  {
    id: 'tx_hist_sep3',
    reference: 'ANG-260904-2091',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 3GB Corporate',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 840,
    discountSaved: 0,
    profit: 60,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(2, 4),
  },
  {
    id: 'tx_hist_aug1',
    reference: 'ANG-260825-8823',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Airtel 10GB Direct',
    recipient: '07015445432',
    networkOrProvider: 'AIRTEL',
    amount: 2920,
    discountSaved: 0,
    profit: 130,
    status: 'success',
    authMethod: 'fingerprint',
    providerUsed: 'VTpass',
    createdAt: monthsAgoIso(3, 25),
  },
  {
    id: 'tx_hist_aug2',
    reference: 'ANG-260812-4012',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Glo 5GB SME',
    recipient: '08051122334',
    networkOrProvider: 'GLO',
    amount: 1275,
    discountSaved: 0,
    profit: 95,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'DataHub',
    createdAt: monthsAgoIso(3, 12),
  },
  {
    id: 'tx_hist_aug3',
    reference: 'ANG-260807-1940',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'cable',
    title: 'DStv Yanga Renewal',
    recipient: '7029184712',
    networkOrProvider: 'DSTV',
    customerName: 'Sani Abdullahi',
    amount: 5150,
    discountSaved: 0,
    profit: 110,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'VTpass',
    createdAt: monthsAgoIso(3, 7),
  },
  {
    id: 'tx_hist_jul1',
    reference: 'ANG-260720-6210',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 4.5GB Direct',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1950,
    discountSaved: 0,
    profit: 100,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(4, 20),
  },
  {
    id: 'tx_hist_jul2',
    reference: 'ANG-260708-3098',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 5GB SME',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1325,
    discountSaved: 0,
    profit: 100,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(4, 8),
  },
  {
    id: 'tx_hist_jun1',
    reference: 'ANG-260619-9421',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'Airtel 3GB Gifting',
    recipient: '07015445432',
    networkOrProvider: 'AIRTEL',
    amount: 1450,
    discountSaved: 0,
    profit: 70,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'DataHub',
    createdAt: monthsAgoIso(5, 19),
  },
  {
    id: 'tx_hist_jun2',
    reference: 'ANG-260604-7710',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'data',
    title: 'MTN 5GB SME',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 1325,
    discountSaved: 0,
    profit: 100,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(5, 4),
  },
  {
    id: 'tx_hist_jun3',
    reference: 'ANG-260602-5120',
    userId: 'usr_sani',
    userName: 'Sani Abdullahi',
    userPhone: '08031234567',
    type: 'airtime',
    title: 'MTN ₦1,000 Airtime',
    recipient: '08031234567',
    networkOrProvider: 'MTN',
    amount: 975,
    discountSaved: 25,
    profit: 13,
    status: 'success',
    authMethod: 'pin',
    providerUsed: 'ClubKonnect',
    createdAt: monthsAgoIso(5, 2),
  },
];

transactions.push(...historicalSaniTransactions);

seedInitialData();

function sanitizeUser(u: InternalUser): UserProfile {
  const { pinHash: _p, biometricPublicKeySpki: _pk, ...publicUser } = u;
  return publicUser;
}

function findUserByPhone(phone: string): InternalUser | undefined {
  const normalized = normalizePhone(phone);
  for (const user of users.values()) {
    if (user.phone === normalized) return user;
  }
  return undefined;
}

interface AuthedRequest extends Request {
  authUser?: InternalUser;
  authRole?: 'user' | 'admin';
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  const user = users.get(payload.userId);
  if (!user) {
    res.status(401).json({ error: 'User account not found' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Account is suspended. Contact Angonfararbudurwa support.' });
    return;
  }
  req.authUser = user;
  req.authRole = payload.role;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.authRole !== 'admin') {
      res.status(403).json({ error: 'Admin authorization required' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- Auth Routes ---
  app.post('/api/auth/request-otp', (req: Request, res: Response) => {
    const rawPhone = String(req.body?.phone || '');
    const phone = normalizePhone(rawPhone);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : undefined;
    const referralCode = typeof req.body?.referralCode === 'string' ? req.body.referralCode.trim() : undefined;

    if (!/^0[789][01]\d{8}$/.test(phone)) {
      res.status(400).json({ error: 'Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).' });
      return;
    }

    const existing = findUserByPhone(phone);
    const code = randomDigits(6);
    otpStore.set(phone, {
      code,
      name,
      referralCode,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    res.json({
      ok: true,
      isNewUser: !existing,
      phone,
      // Returned in dev/preview sandbox so user can test OTP flow without paid SMS gateway
      previewOtp: code,
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const phone = normalizePhone(String(req.body?.phone || ''));
    const code = String(req.body?.code || '').trim();
    const pending = otpStore.get(phone);

    if (!pending || Date.now() > pending.expiresAt) {
      res.status(400).json({ error: 'OTP expired or not requested. Please request a new code.' });
      return;
    }
    if (pending.code !== code) {
      res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
      return;
    }
    otpStore.delete(phone);

    let user = findUserByPhone(phone);
    if (!user) {
      const displayName = (req.body?.name || pending.name || 'Royal Guest').toString().trim().slice(0, 60);
      const id = `usr_${crypto.randomBytes(4).toString('hex')}`;
      const newRefCode = `ANGON-${displayName.replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase() || 'VIP'}${randomDigits(2)}`;
      user = {
        id,
        name: displayName,
        phone,
        role: 'user',
        status: 'active',
        walletBalance: 1000, // Welcome bonus ₦1,000 for immediate testing
        referralCode: newRefCode,
        referralEarnings: 0,
        referredCount: 0,
        virtualAccountBank: 'Wema Bank (Monnify)',
        virtualAccountNumber: `9948${randomDigits(6)}`,
        virtualAccountName: `Angon/${displayName}`,
        hasPin: true,
        pinHash: hashSecret('1234'),
        biometric: null,
        createdAt: new Date().toISOString(),
      };
      users.set(user.id, user);
      notificationsByUser.set(user.id, [
        {
          id: `notif_${Date.now()}`,
          title: 'Welcome Bonus Credited',
          titleHa: 'An saka maka Kyautar Maraba',
          message: '₦1,000 welcome balance added. Enroll Fingerprint/Face ID in Profile for extra security.',
          messageHa: 'An saka maka ₦1,000 na maraba. Kunna Yatsa ko Face ID don karin tsaro.',
          type: 'success',
          read: false,
          createdAt: new Date().toISOString(),
        },
      ]);

      // Track referral if code matched
      const refCodeInput = (req.body?.referralCode || pending.referralCode || '').toString().trim().toUpperCase();
      if (refCodeInput) {
        for (const referrer of users.values()) {
          if (referrer.referralCode.toUpperCase() === refCodeInput && referrer.id !== user.id) {
            referrer.referredCount += 1;
            const list = referralsByUser.get(referrer.id) || [];
            list.unshift({
              id: `ref_${Date.now()}`,
              referredUserId: user.id,
              friendName: user.name,
              friendPhone: `${user.phone.slice(0, 4)}***${user.phone.slice(-4)}`,
              totalBonusEarned: 0,
              successfulOrdersCount: 0,
              joinedAt: new Date().toISOString(),
            });
            referralsByUser.set(referrer.id, list);
            break;
          }
        }
      }
    }

    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account is suspended.' });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  // --- Biometric Challenge, Enrollment, Login & Transaction Approval ---
  app.post('/api/auth/biometric/challenge', (req: Request, res: Response) => {
    const phone = req.body?.phone ? normalizePhone(String(req.body.phone)) : undefined;
    const challengeId = `chl_${crypto.randomBytes(12).toString('hex')}`;
    const challenge = crypto.randomBytes(32).toString('base64url');
    challengeStore.set(challengeId, {
      challenge,
      phone,
      expiresAt: Date.now() + 2 * 60 * 1000,
    });
    res.json({ challengeId, challenge });
  });

  app.post('/api/auth/biometric/enroll', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const { credentialId, publicKeySpki, modality, deviceLabel, requireForTransactions, requireForLogin } = req.body || {};

    if (!credentialId || !publicKeySpki || (modality !== 'fingerprint' && modality !== 'face')) {
      res.status(400).json({ error: 'Invalid biometric enrollment payload.' });
      return;
    }

    user.biometricPublicKeySpki = String(publicKeySpki);
    user.biometric = {
      enrolled: true,
      modality,
      credentialId: String(credentialId),
      deviceLabel: String(deviceLabel || 'Biometric Device'),
      enrolledAt: new Date().toISOString(),
      requireForTransactions: requireForTransactions !== false,
      requireForLogin: requireForLogin !== false,
    };

    const notifs = notificationsByUser.get(user.id) || [];
    notifs.unshift({
      id: `notif_${Date.now()}`,
      title: 'Biometric Security Enabled',
      titleHa: 'An Kunna Tsaron Biometric',
      message: `${modality === 'face' ? 'Face ID' : 'Fingerprint'} is now bound to your wallet and login.`,
      messageHa: `An hada ${modality === 'face' ? 'Fuska (Face ID)' : 'Yatsa (Fingerprint)'} da asusunka.`,
      type: 'security',
      read: false,
      createdAt: new Date().toISOString(),
    });
    notificationsByUser.set(user.id, notifs);

    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/biometric/preferences', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.biometric) {
      res.status(400).json({ error: 'Enroll biometrics first.' });
      return;
    }
    if (typeof req.body?.requireForTransactions === 'boolean') {
      user.biometric.requireForTransactions = req.body.requireForTransactions;
    }
    if (typeof req.body?.requireForLogin === 'boolean') {
      user.biometric.requireForLogin = req.body.requireForLogin;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/biometric/login', (req: Request, res: Response) => {
    const { phone, credentialId, challengeId, signature } = req.body || {};
    const normalizedPhone = normalizePhone(String(phone || ''));
    const user = findUserByPhone(normalizedPhone);
    const pendingChallenge = challengeStore.get(String(challengeId || ''));

    if (!user || !user.biometric || !user.biometricPublicKeySpki) {
      res.status(401).json({ error: 'Biometric authentication is not enrolled for this account.' });
      return;
    }
    if (user.biometric.credentialId !== credentialId) {
      res.status(401).json({ error: 'Biometric device credential mismatch.' });
      return;
    }
    if (!pendingChallenge || Date.now() > pendingChallenge.expiresAt) {
      res.status(401).json({ error: 'Biometric challenge expired. Please try again.' });
      return;
    }
    challengeStore.delete(String(challengeId));

    const verified = verifyEcdsaP256Signature(
      user.biometricPublicKeySpki,
      pendingChallenge.challenge,
      String(signature || '')
    );
    if (!verified) {
      res.status(401).json({ error: 'Cryptographic biometric signature verification failed.' });
      return;
    }

    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account is suspended.' });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/pin', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const newPin = String(req.body?.newPin || '').trim();
    if (!/^\d{4}$/.test(newPin)) {
      res.status(400).json({ error: 'Transaction PIN must be exactly 4 digits.' });
      return;
    }
    user.pinHash = hashSecret(newPin);
    user.hasPin = true;
    res.json({ ok: true, user: sanitizeUser(user) });
  });

  app.post('/api/auth/approve-action', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const amount = Number(req.body?.amount || 0);
    const method = req.body?.method as 'biometric' | 'pin';

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Invalid transaction amount.' });
      return;
    }

    let authMethod: 'fingerprint' | 'face' | 'pin' = 'pin';

    if (method === 'biometric') {
      const { challengeId, signature, credentialId } = req.body || {};
      const pendingChallenge = challengeStore.get(String(challengeId || ''));
      if (!user.biometric || !user.biometricPublicKeySpki || user.biometric.credentialId !== credentialId) {
        res.status(401).json({ error: 'Biometric credential not active on this account.' });
        return;
      }
      if (!pendingChallenge || Date.now() > pendingChallenge.expiresAt) {
        res.status(401).json({ error: 'Approval challenge expired.' });
        return;
      }
      challengeStore.delete(String(challengeId));
      const verified = verifyEcdsaP256Signature(
        user.biometricPublicKeySpki,
        pendingChallenge.challenge,
        String(signature || '')
      );
      if (!verified) {
        res.status(401).json({ error: 'Biometric signature could not be verified.' });
        return;
      }
      authMethod = user.biometric.modality;
    } else if (method === 'pin') {
      const pin = String(req.body?.pin || '').trim();
      if (!verifySecret(pin, user.pinHash)) {
        res.status(401).json({ error: 'Incorrect 4-digit Transaction PIN.' });
        return;
      }
      authMethod = 'pin';
    } else {
      res.status(400).json({ error: 'Unsupported authorization method.' });
      return;
    }

    const approvalToken = `apr_${crypto.randomBytes(16).toString('hex')}`;
    approvalStore.set(approvalToken, {
      userId: user.id,
      amount,
      authMethod,
      expiresAt: Date.now() + 2 * 60 * 1000,
      used: false,
    });

    res.json({ approvalToken, authMethod });
  });

  // --- Bootstrap Data for Authenticated User ---
  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const userTransactions = transactions.filter((tx) => tx.userId === user.id);
    const notifications = notificationsByUser.get(user.id) || [];
    const referrals = referralsByUser.get(user.id) || [];
    const referralCommissions = referralCommissionsByUser.get(user.id) || [];
    const userPriceAlerts = priceAlerts
      .filter((a) => a.userId === user.id)
      .map((a) => {
        const plan = dataPlans.find((p) => p.id === a.planId);
        return {
          ...a,
          currentPrice: plan ? plan.price : a.currentPrice,
        };
      });

    res.json({
      user: sanitizeUser(user),
      dataPlans,
      cablePlans,
      examProducts,
      airtimeDiscountPct,
      electricityFee,
      cableFee,
      activeProvider,
      transactions: userTransactions,
      notifications,
      referrals,
      referralCommissions,
      priceAlerts: userPriceAlerts,
    });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const list = notificationsByUser.get(user.id) || [];
    for (const item of list) item.read = true;
    res.json({ notifications: list });
  });

  // --- Data Plan Price Threshold Alerts ---
  app.post('/api/price-alerts', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const planId = String(req.body?.planId || '');
    const targetPrice = Number(req.body?.targetPrice || 0);

    const plan = dataPlans.find((p) => p.id === planId);
    if (!plan) {
      res.status(400).json({ error: 'Selected data plan not found.' });
      return;
    }
    if (!Number.isFinite(targetPrice) || targetPrice < 50 || targetPrice > 100000) {
      res.status(400).json({ error: 'Target price must be between ₦50 and ₦100,000.' });
      return;
    }

    const existing = priceAlerts.find((a) => a.userId === user.id && a.planId === planId);
    const isAlreadyBelow = plan.price < targetPrice;

    if (existing) {
      existing.targetPrice = Math.round(targetPrice);
      existing.currentPrice = plan.price;
      existing.active = !isAlreadyBelow;
      existing.triggeredAt = isAlreadyBelow ? new Date().toISOString() : undefined;
      res.json({ alert: existing });
      return;
    }

    const alert: PriceAlert = {
      id: `alt_${crypto.randomBytes(4).toString('hex')}`,
      userId: user.id,
      planId: plan.id,
      planName: plan.name,
      network: plan.network,
      targetPrice: Math.round(targetPrice),
      currentPrice: plan.price,
      active: !isAlreadyBelow,
      triggeredAt: isAlreadyBelow ? new Date().toISOString() : undefined,
      createdAt: new Date().toISOString(),
    };
    priceAlerts.unshift(alert);

    if (isAlreadyBelow) {
      const notifs = notificationsByUser.get(user.id) || [];
      notifs.unshift({
        id: `notif_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        title: `Price Drop Alert: ${plan.name}`,
        titleHa: `Farashi Ya Sauko: ${plan.name}`,
        message: `${plan.name} is already ₦${plan.price.toLocaleString()} (below your ₦${alert.targetPrice.toLocaleString()} limit).`,
        messageHa: `${plan.name} ya sauko zuwa ₦${plan.price.toLocaleString()} (kasa da ₦${alert.targetPrice.toLocaleString()}).`,
        type: 'success',
        read: false,
        createdAt: new Date().toISOString(),
      });
      notificationsByUser.set(user.id, notifs);
    }

    res.json({ alert });
  });

  app.delete('/api/price-alerts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const idx = priceAlerts.findIndex((a) => a.id === req.params.id && a.userId === user.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Price alert not found.' });
      return;
    }
    priceAlerts.splice(idx, 1);
    res.json({ ok: true });
  });

  // --- Wallet & Referrals ---
  app.post('/api/wallet/fund', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const amount = Number(req.body?.amount || 0);
    const method = String(req.body?.method || 'transfer');

    if (!Number.isFinite(amount) || amount < 100 || amount > 500000) {
      res.status(400).json({ error: 'Funding amount must be between ₦100 and ₦500,000.' });
      return;
    }

    user.walletBalance = Number((user.walletBalance + amount).toFixed(2));
    const providerUsed =
      method === 'card' ? 'Paystack' : method === 'ussd' ? 'USSD' : 'Monnify Virtual';

    const tx: TransactionRecord = {
      id: `tx_${crypto.randomBytes(4).toString('hex')}`,
      reference: `ANG-FND-${randomDigits(6)}`,
      userId: user.id,
      userName: user.name,
      userPhone: user.phone,
      type: 'wallet_fund',
      title:
        method === 'card'
          ? 'Card Wallet Funding'
          : method === 'ussd'
            ? 'USSD Wallet Funding'
            : 'Bank Transfer Deposit',
      recipient: user.virtualAccountNumber,
      networkOrProvider: providerUsed,
      amount,
      discountSaved: 0,
      profit: 0,
      status: 'success',
      authMethod: 'system',
      providerUsed,
      createdAt: new Date().toISOString(),
    };
    transactions.unshift(tx);

    const notifs = notificationsByUser.get(user.id) || [];
    notifs.unshift({
      id: `notif_${Date.now()}`,
      title: 'Wallet Funded',
      titleHa: 'An Saka Kudi a Asusu',
      message: `₦${amount.toLocaleString()} credited via ${providerUsed}.`,
      messageHa: `An kara ₦${amount.toLocaleString()} ta hanyar ${providerUsed}.`,
      type: 'success',
      read: false,
      createdAt: new Date().toISOString(),
    });
    notificationsByUser.set(user.id, notifs);

    res.json({ user: sanitizeUser(user), transaction: tx, notifications: notifs });
  });

  app.post('/api/referral/claim', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (user.referralEarnings <= 0) {
      res.status(400).json({ error: 'No referral earnings available to claim.' });
      return;
    }
    const claimed = user.referralEarnings;
    user.walletBalance = Number((user.walletBalance + claimed).toFixed(2));
    user.referralEarnings = 0;

    const tx: TransactionRecord = {
      id: `tx_${crypto.randomBytes(4).toString('hex')}`,
      reference: `ANG-REF-${randomDigits(6)}`,
      userId: user.id,
      userName: user.name,
      userPhone: user.phone,
      type: 'referral_claim',
      title: 'Referral Commission Claim',
      recipient: user.phone,
      networkOrProvider: 'Angon Rewards',
      amount: claimed,
      discountSaved: 0,
      profit: 0,
      status: 'success',
      authMethod: 'system',
      providerUsed: 'Monnify Virtual',
      createdAt: new Date().toISOString(),
    };
    transactions.unshift(tx);

    res.json({ user: sanitizeUser(user), transaction: tx });
  });

  // --- Customer Verification (Cable IUC / Meter Number) ---
  app.post('/api/vtu/verify-customer', requireAuth, (req: AuthedRequest, res: Response) => {
    const service = String(req.body?.service || '');
    const number = String(req.body?.number || '').replace(/\s+/g, '');
    const provider = String(req.body?.provider || '');

    if (number.length < 8 || number.length > 15) {
      res.status(400).json({ error: 'Enter a valid 8–15 digit Smartcard or Meter number.' });
      return;
    }

    const northernNames = [
      'Alhaji Musa Garba',
      'Hajiya Zainab Umar',
      'Malam Lawal Bashir',
      'Kabiru Shehu Maitama',
      'Hauwa Sadiq Bello',
    ];
    const hashIdx = number.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % northernNames.length;
    const customerName = northernNames[hashIdx];
    const address =
      service === 'electricity'
        ? `${provider} Zone · Plot ${number.slice(-2)} Ahmadu Bello Way`
        : `${provider} Active Decoder`;

    res.json({ ok: true, customerName, address });
  });

  // --- Authoritative VTU Purchase Route ---
  app.post('/api/vtu/purchase', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const {
      type,
      recipient,
      networkOrProvider,
      planId,
      amount: requestedAmount,
      quantity,
      customerName,
      approvalToken,
    } = req.body || {};

    const ticket = approvalStore.get(String(approvalToken || ''));
    if (!ticket || ticket.used || ticket.userId !== user.id || Date.now() > ticket.expiresAt) {
      res.status(403).json({ error: 'Transaction requires fresh Biometric or PIN authorization.' });
      return;
    }

    let authoritativePrice = 0;
    let costPrice = 0;
    let discountSaved = 0;
    let title = '';
    let tokenOrPin: string | undefined;

    if (type === 'data') {
      const plan = dataPlans.find((p) => p.id === planId);
      if (!plan) {
        res.status(400).json({ error: 'Selected data plan does not exist.' });
        return;
      }
      if (!/^0[789][01]\d{8}$/.test(normalizePhone(String(recipient || '')))) {
        res.status(400).json({ error: 'Enter a valid 11-digit recipient phone number.' });
        return;
      }
      authoritativePrice = plan.price;
      costPrice = plan.costPrice;
      title = plan.name;
    } else if (type === 'airtime') {
      const net = String(networkOrProvider || '') as NetworkId;
      const pct = airtimeDiscountPct[net];
      const faceValue = Number(requestedAmount || 0);
      if (pct === undefined || !Number.isFinite(faceValue) || faceValue < 50 || faceValue > 50000) {
        res.status(400).json({ error: 'Airtime amount must be between ₦50 and ₦50,000.' });
        return;
      }
      if (!/^0[789][01]\d{8}$/.test(normalizePhone(String(recipient || '')))) {
        res.status(400).json({ error: 'Enter a valid 11-digit recipient phone number.' });
        return;
      }
      discountSaved = Number(((faceValue * pct) / 100).toFixed(2));
      authoritativePrice = Number((faceValue - discountSaved).toFixed(2));
      costPrice = Number((faceValue * 0.962).toFixed(2));
      title = `${net} ₦${faceValue.toLocaleString()} Airtime`;
    } else if (type === 'cable') {
      const plan = cablePlans.find((p) => p.id === planId);
      if (!plan) {
        res.status(400).json({ error: 'Selected Cable TV bouquet not found.' });
        return;
      }
      authoritativePrice = plan.price + cableFee;
      costPrice = plan.costPrice;
      title = `${plan.name} Renewal`;
    } else if (type === 'electricity') {
      const unitsAmount = Number(requestedAmount || 0);
      if (!Number.isFinite(unitsAmount) || unitsAmount < 500 || unitsAmount > 200000) {
        res.status(400).json({ error: 'Electricity amount must be between ₦500 and ₦200,000.' });
        return;
      }
      authoritativePrice = unitsAmount + electricityFee;
      costPrice = unitsAmount * 0.985;
      title = `${networkOrProvider} Electricity Token`;
      tokenOrPin = generateMeterToken();
    } else if (type === 'exam') {
      const exam = examProducts.find((e) => e.id === planId);
      const qty = Math.max(1, Math.min(10, Math.floor(Number(quantity || 1))));
      if (!exam) {
        res.status(400).json({ error: 'Selected exam board not found.' });
        return;
      }
      authoritativePrice = exam.price * qty;
      costPrice = exam.costPrice * qty;
      title = `${exam.id} e-PIN (x${qty})`;
      tokenOrPin = Array.from({ length: qty }, () => generateExamPin(exam.id)).join(' | ');
    } else {
      res.status(400).json({ error: 'Invalid service type.' });
      return;
    }

    if (Math.abs(ticket.amount - authoritativePrice) > 1) {
      res.status(403).json({ error: 'Approval amount mismatch. Please re-authorize.' });
      return;
    }

    if (user.walletBalance < authoritativePrice) {
      res.status(400).json({ error: 'Insufficient wallet balance. Please fund your wallet.' });
      return;
    }

    // Consume approval ticket and debit atomically
    ticket.used = true;
    user.walletBalance = Number((user.walletBalance - authoritativePrice).toFixed(2));
    vtuProviderBalance = Number(Math.max(0, vtuProviderBalance - costPrice).toFixed(2));

    const profit = Number(Math.max(0, authoritativePrice - costPrice).toFixed(2));
    const tx: TransactionRecord = {
      id: `tx_${crypto.randomBytes(4).toString('hex')}`,
      reference: `ANG-${randomDigits(6)}-${randomDigits(4)}`,
      userId: user.id,
      userName: user.name,
      userPhone: user.phone,
      type,
      title,
      recipient: String(recipient || user.phone),
      networkOrProvider: String(networkOrProvider || ''),
      amount: authoritativePrice,
      discountSaved,
      profit,
      status: 'success',
      authMethod: ticket.authMethod,
      providerUsed: activeProvider,
      tokenOrPin,
      customerName: customerName ? String(customerName) : undefined,
      createdAt: new Date().toISOString(),
    };
    transactions.unshift(tx);

    // Reward referrer 1.5% commission on every successful VTU order
    const referrerEntry = Array.from(referralsByUser.entries()).find(([, entries]) =>
      entries.some((e) => e.referredUserId === user.id || e.friendName === user.name)
    );
    if (referrerEntry) {
      const [referrerId, entries] = referrerEntry;
      const referrer = users.get(referrerId);
      if (referrer) {
        const bonus = Number((authoritativePrice * 0.015).toFixed(2));
        referrer.referralEarnings = Number((referrer.referralEarnings + bonus).toFixed(2));
        const item = entries.find((e) => e.referredUserId === user.id || e.friendName === user.name);
        if (item) {
          item.totalBonusEarned = Number((item.totalBonusEarned + bonus).toFixed(2));
          item.successfulOrdersCount = (item.successfulOrdersCount || 0) + 1;
          item.lastEarnedAt = tx.createdAt;

          const events = referralCommissionsByUser.get(referrerId) || [];
          events.unshift({
            id: `rc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
            referralId: item.id,
            friendName: item.friendName,
            friendPhone: item.friendPhone,
            serviceTitle: tx.title,
            purchaseAmount: authoritativePrice,
            commissionEarned: bonus,
            createdAt: tx.createdAt,
          });
          referralCommissionsByUser.set(referrerId, events);
        }
      }
    }

    const notifs = notificationsByUser.get(user.id) || [];
    notifs.unshift({
      id: `notif_${Date.now()}`,
      title: `${title} Successful`,
      titleHa: `${title} Ya Yi Nasara`,
      message: `Sent to ${tx.recipient} via ${activeProvider}. Balance: ₦${user.walletBalance.toLocaleString()}.`,
      messageHa: `An tura zuwa ${tx.recipient}. Ragowar kudi: ₦${user.walletBalance.toLocaleString()}.`,
      type: 'success',
      read: false,
      createdAt: new Date().toISOString(),
    });
    notificationsByUser.set(user.id, notifs);

    res.json({
      user: sanitizeUser(user),
      transaction: tx,
      notifications: notifs,
    });
  });

  // --- Admin Auth & Management Console Routes ---
  app.get('/api/admin/status', requireAuth, (_req: AuthedRequest, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      requiresClaim: !envConfigured && !claimedAdminPasscodeHash,
    });
  });

  app.post('/api/admin/claim-or-login', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const passcode = String(req.body?.passcode || '').trim();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (passcode.length < 4) {
      res.status(400).json({ error: 'Passcode must be at least 4 characters.' });
      return;
    }

    if (envPasscode) {
      const envBuf = Buffer.from(envPasscode);
      const inputBuf = Buffer.from(passcode);
      if (envBuf.length !== inputBuf.length || !crypto.timingSafeEqual(envBuf, inputBuf)) {
        res.status(401).json({ error: 'Invalid Admin passcode.' });
        return;
      }
    } else if (!claimedAdminPasscodeHash) {
      // First-run bootstrap claim
      claimedAdminPasscodeHash = hashSecret(passcode);
    } else if (!verifySecret(passcode, claimedAdminPasscodeHash)) {
      res.status(401).json({ error: 'Invalid Admin passcode.' });
      return;
    }

    const adminToken = signSessionToken({
      userId: user.id,
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({ adminToken });
  });

  app.get('/api/admin/overview', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const allUsers = Array.from(users.values()).map(sanitizeUser);
    const vtuSales = transactions.filter((t) => t.type !== 'wallet_fund' && t.type !== 'referral_claim');
    const totalRevenue = vtuSales.reduce((sum, t) => sum + t.amount, 0);
    const netProfit = vtuSales.reduce((sum, t) => sum + t.profit, 0);
    const totalWalletFloat = allUsers.reduce((sum, u) => sum + u.walletBalance, 0);

    res.json({
      stats: {
        totalRevenue,
        netProfit,
        totalUsers: allUsers.length,
        totalTransactions: transactions.length,
        totalWalletFloat,
        providerBalance: vtuProviderBalance,
      },
      activeProvider,
      airtimeDiscountPct,
      electricityFee,
      cableFee,
      users: allUsers,
      transactions,
      dataPlans,
      cablePlans,
      examProducts,
    });
  });

  app.post('/api/admin/users/:id/wallet', requireAdmin, (req: AuthedRequest, res: Response) => {
    const target = users.get(req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const delta = Number(req.body?.amount || 0);
    const action = req.body?.action === 'debit' ? 'debit' : 'credit';
    if (!Number.isFinite(delta) || delta <= 0) {
      res.status(400).json({ error: 'Amount must be greater than zero.' });
      return;
    }
    if (action === 'debit' && target.walletBalance < delta) {
      res.status(400).json({ error: 'User balance is lower than debit amount.' });
      return;
    }
    target.walletBalance = Number(
      (action === 'credit' ? target.walletBalance + delta : target.walletBalance - delta).toFixed(2)
    );
    res.json({ user: sanitizeUser(target) });
  });

  app.post('/api/admin/users/:id/status', requireAdmin, (req: AuthedRequest, res: Response) => {
    const target = users.get(req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    target.status = target.status === 'active' ? 'suspended' : 'active';
    res.json({ user: sanitizeUser(target) });
  });

  app.post('/api/admin/pricing', requireAdmin, (req: AuthedRequest, res: Response) => {
    const { planId, newPrice, airtimeNetwork, airtimeDiscount } = req.body || {};

    if (planId && typeof newPrice === 'number' && newPrice > 0) {
      const rounded = Math.round(newPrice);
      const plan = dataPlans.find((p) => p.id === planId);
      if (plan) {
        plan.price = rounded;
        // Evaluate all active price alerts for this data plan
        for (const alert of priceAlerts) {
          if (alert.planId === plan.id) {
            alert.currentPrice = rounded;
            if (alert.active && rounded < alert.targetPrice) {
              alert.active = false;
              alert.triggeredAt = new Date().toISOString();
              const notifs = notificationsByUser.get(alert.userId) || [];
              notifs.unshift({
                id: `notif_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
                title: `Price Drop Alert: ${plan.name}`,
                titleHa: `Farashi Ya Sauko: ${plan.name}`,
                message: `${plan.name} dropped to ₦${rounded.toLocaleString()}, below your ₦${alert.targetPrice.toLocaleString()} limit!`,
                messageHa: `${plan.name} ya sauko zuwa ₦${rounded.toLocaleString()}, kasa da iyakar ₦${alert.targetPrice.toLocaleString()}!`,
                type: 'success',
                read: false,
                createdAt: new Date().toISOString(),
              });
              notificationsByUser.set(alert.userId, notifs);
            }
          }
        }
      }
      const cPlan = cablePlans.find((p) => p.id === planId);
      if (cPlan) {
        cPlan.price = rounded;
      }
    }

    if (airtimeNetwork && typeof airtimeDiscount === 'number' && airtimeDiscount >= 0 && airtimeDiscount <= 15) {
      const net = airtimeNetwork as NetworkId;
      if (net in airtimeDiscountPct) {
        airtimeDiscountPct[net] = Number(airtimeDiscount.toFixed(1));
      }
    }

    res.json({ ok: true, dataPlans, cablePlans, airtimeDiscountPct });
  });

  app.post('/api/admin/provider', requireAdmin, (req: AuthedRequest, res: Response) => {
    const provider = req.body?.provider as VtuProviderName;
    if (provider !== 'ClubKonnect' && provider !== 'VTpass' && provider !== 'DataHub') {
      res.status(400).json({ error: 'Unsupported VTU provider.' });
      return;
    }
    activeProvider = provider;
    res.json({ ok: true, activeProvider });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get(['/manifest.webmanifest', '/manifest.json'], (_req: Request, res: Response) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'manifest.webmanifest');
    const pubPath = path.resolve(process.cwd(), 'public', 'manifest.webmanifest');
    const target = process.env.NODE_ENV === 'production' && fs.existsSync(prodPath) ? prodPath : pubPath;
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.sendFile(target);
  });

  app.get('/sw.js', (_req: Request, res: Response) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'sw.js');
    const pubPath = path.resolve(process.cwd(), 'public', 'sw.js');
    const target = process.env.NODE_ENV === 'production' && fs.existsSync(prodPath) ? prodPath : pubPath;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(target);
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Access-Control-Allow-Origin', '*');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Angonfararbudurwa VTU Server running on port ${PORT}`);
  });
}

startServer();
