import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Clock,
  Copy,
  Fingerprint,
  Gift,
  Globe,
  KeyRound,
  LogOut,
  Moon,
  ScanFace,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Language,
  ReferralCommissionEvent,
  ReferralEntry,
  ThemeMode,
  TransactionRecord,
  UserProfile,
} from '../types';
import { t } from '../i18n/translations';
import { requestPushNotificationPermission } from '../services/notifications';
import { PWAInstallButton } from './PWAInstallButton';
import { DataSpendChart } from './DataSpendChart';

interface ProfileViewProps {
  lang: Language;
  theme: ThemeMode;
  token: string;
  user: UserProfile;
  transactions: TransactionRecord[];
  referrals: ReferralEntry[];
  referralCommissions: ReferralCommissionEvent[];
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenEnrollBiometric: () => void;
  onOpenAdmin: () => void;
  onOpenWallet: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onShowToast: (title: string, msg: string) => void;
  onSignOut: () => void;
}

type ProfileSubTab = 'account' | 'referrals';

function formatTimestamp(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(lang === 'ha' ? 'en-NG' : 'en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ProfileView({
  lang,
  theme,
  token,
  user,
  transactions,
  referrals,
  referralCommissions,
  onToggleLang,
  onToggleTheme,
  onOpenEnrollBiometric,
  onOpenAdmin,
  onOpenWallet,
  onUserUpdated,
  onShowToast,
  onSignOut,
}: ProfileViewProps) {
  const [profileTab, setProfileTab] = useState<ProfileSubTab>('account');
  const [newPin, setNewPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [pushStatus, setPushStatus] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );

  const totalCommissionEarned = useMemo(
    () => referrals.reduce((sum, item) => sum + item.totalBonusEarned, 0),
    [referrals]
  );

  async function toggleBiometricPref(field: 'requireForTransactions' | 'requireForLogin') {
    if (!user.biometric) return;
    try {
      const res = await fetch('/api/auth/biometric/preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          [field]: !user.biometric[field],
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onUserUpdated(data.user);
      }
    } catch {
      // Ignore transient error
    }
  }

  async function handleUpdatePin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) return;
    setSavingPin(true);
    try {
      const res = await fetch('/api/auth/pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPin }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onUserUpdated(data.user);
        setNewPin('');
        onShowToast(
          lang === 'ha' ? 'An Canza PIN' : 'PIN Updated',
          lang === 'ha' ? 'An adana sabuwar lambar PIN.' : 'Your 4-digit transaction PIN has been updated.'
        );
      }
    } finally {
      setSavingPin(false);
    }
  }

  async function handleEnablePush() {
    const result = await requestPushNotificationPermission();
    setPushStatus(result);
    if (result === 'granted') {
      onShowToast(
        lang === 'ha' ? 'An Kunna Sanarwa' : 'Push Notifications Active',
        lang === 'ha'
          ? 'Za ka samu sanarwa duk lokacin da ciniki ya yi nasara.'
          : 'You will receive instant push alerts on successful purchases.'
      );
    }
  }

  function handleCopyReferralCode() {
    navigator.clipboard?.writeText(user.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Profile Section Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Profile Sections"
          className="inline-flex p-1 bg-[#F4F0FA] dark:bg-[#130C20] border border-[#E6DDF2] dark:border-[#2E2144] rounded-xl self-start"
        >
          <button
            role="tab"
            type="button"
            aria-selected={profileTab === 'account'}
            onClick={() => setProfileTab('account')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              profileTab === 'account'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-[#1A1025] dark:hover:text-[#F5F2FA]'
            }`}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'accountSecurityTab')}</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={profileTab === 'referrals'}
            onClick={() => setProfileTab('referrals')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              profileTab === 'referrals'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-[#1A1025] dark:hover:text-[#F5F2FA]'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'referralHistoryTab')}</span>
            <span className="font-mono text-xs tabular-nums opacity-75">({referrals.length})</span>
          </button>
        </div>
      </div>

      {profileTab === 'account' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Biometric & Security Center */}
          <div className="lg:col-span-7 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F1ECF8] dark:border-[#2E2144]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#3B0764] dark:bg-[#6B21A8] text-[#F3D27A] flex items-center justify-center font-display font-bold text-lg">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">{user.name}</h2>
                  <p className="font-mono text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{user.phone}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t(lang, 'signOut')}</span>
              </button>
            </div>

            {/* Biometric Security */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#581C87] dark:text-[#F3D27A]" />
                  <div>
                    <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                      {t(lang, 'securityCenter')}
                    </h3>
                    <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'biometricDescription')}</p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#3B0764] dark:bg-[#6B21A8] text-[#F3D27A] flex items-center justify-center shrink-0">
                    {user.biometric?.modality === 'face' ? (
                      <ScanFace className="w-5 h-5" />
                    ) : (
                      <Fingerprint className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#1A1025] dark:text-[#F5F2FA]">
                      {user.biometric?.enrolled ? t(lang, 'biometricActive') : t(lang, 'enrollBiometric')}
                    </div>
                    <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                      {user.biometric?.enrolled
                        ? user.biometric.deviceLabel
                        : lang === 'ha'
                          ? 'Saita Yatsa ko Face ID don saurin ciniki'
                          : 'Bind Fingerprint or Face ID to this device'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenEnrollBiometric}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {user.biometric?.enrolled
                    ? lang === 'ha'
                      ? 'Sake Saitawa'
                      : 'Re-Enroll'
                    : t(lang, 'enrollBiometric')}
                </button>
              </div>

              {user.biometric?.enrolled && (
                <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144] border border-[#ECE6F5] dark:border-[#2E2144] rounded-xl px-4">
                  <label className="min-h-[52px] py-2 flex items-center justify-between gap-4 cursor-pointer">
                    <span className="text-sm text-[#1A1025] dark:text-[#F5F2FA]">
                      {lang === 'ha' ? 'Tabbatar da Ciniki da Biometric' : 'Approve VTU Purchases with Biometrics'}
                    </span>
                    <input
                      type="checkbox"
                      checked={user.biometric.requireForTransactions}
                      onChange={() => toggleBiometricPref('requireForTransactions')}
                      className="w-5 h-5 accent-[#3B0764] dark:accent-[#D4AF37]"
                    />
                  </label>
                  <label className="min-h-[52px] py-2 flex items-center justify-between gap-4 cursor-pointer">
                    <span className="text-sm text-[#1A1025] dark:text-[#F5F2FA]">
                      {lang === 'ha' ? 'Shiga Asusu da Biometric' : 'One-Tap Biometric Sign-In'}
                    </span>
                    <input
                      type="checkbox"
                      checked={user.biometric.requireForLogin}
                      onChange={() => toggleBiometricPref('requireForLogin')}
                      className="w-5 h-5 accent-[#3B0764] dark:accent-[#D4AF37]"
                    />
                  </label>
                </div>
              )}

              {/* Update 4-Digit PIN */}
              <form onSubmit={handleUpdatePin} className="pt-2 flex items-end gap-3">
                <div className="flex-1 space-y-1.5">
                  <label className="text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#581C87] dark:text-[#F3D27A]" />
                    <span>{lang === 'ha' ? 'Canza Lambar Sirri (PIN 4)' : 'Update 4-Digit Transaction PIN'}</span>
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full min-h-[44px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] tracking-widest focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPin || newPin.length !== 4}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#3B0764] dark:border-[#D4AF37]/70 text-[#3B0764] dark:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] disabled:opacity-50 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {t(lang, 'savePrice')}
                </button>
              </form>
            </div>
          </div>

          {/* Preferences, Referral Shortcut & Admin Entry */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-3">
              <button
                type="button"
                onClick={onToggleTheme}
                className="w-full min-h-[52px] px-4 rounded-xl border border-[#ECE6F5] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] flex items-center justify-between text-sm font-medium text-[#1A1025] dark:text-[#F5F2FA] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#F3D27A]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#581C87]" />
                  )}
                  <span>{t(lang, 'themeLabel')}</span>
                </span>
                <span className="font-semibold text-[#3B0764] dark:text-[#F3D27A]">
                  {theme === 'dark' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleLang}
                className="w-full min-h-[52px] px-4 rounded-xl border border-[#ECE6F5] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] flex items-center justify-between text-sm font-medium text-[#1A1025] dark:text-[#F5F2FA] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[#581C87] dark:text-[#E9D5FF]" />
                  <span>{t(lang, 'languageLabel')}</span>
                </span>
                <span className="font-semibold text-[#3B0764] dark:text-[#E9D5FF]">
                  {lang === 'ha' ? 'Hausa' : 'English'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleEnablePush}
                className="w-full min-h-[52px] px-4 rounded-xl border border-[#ECE6F5] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] flex items-center justify-between text-sm font-medium text-[#1A1025] dark:text-[#F5F2FA] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Bell className="w-4 h-4 text-[#581C87] dark:text-[#E9D5FF]" />
                  <span>{pushStatus === 'granted' ? t(lang, 'pushActive') : t(lang, 'enablePush')}</span>
                </span>
                <span className="text-xs font-semibold text-[#CA8A04] dark:text-[#F3D27A]">
                  {pushStatus === 'granted' ? 'ON' : 'Enable'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setProfileTab('referrals')}
                className="w-full min-h-[52px] px-4 rounded-xl border border-[#ECE6F5] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] flex items-center justify-between text-sm font-medium text-[#1A1025] dark:text-[#F5F2FA] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Gift className="w-4 h-4 text-[#581C87] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'referralHistoryTab')}</span>
                </span>
                <span className="font-mono text-xs font-semibold text-[#15803D] dark:text-emerald-400 tabular-nums flex items-center gap-1.5">
                  <span>₦{totalCommissionEarned.toLocaleString('en-NG')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <PWAInstallButton lang={lang} variant="card" />

              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full min-h-[52px] px-4 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#D4AF37] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] flex items-center justify-between text-sm font-semibold text-[#3B0764] dark:text-[#F3D27A] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <SlidersHorizontal className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'adminPortal')}</span>
                </span>
                <span className="text-xs">{lang === 'ha' ? 'Bude' : 'Open'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-12">
            <DataSpendChart lang={lang} theme={theme} transactions={transactions} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Referral Summary & Invite Code Header */}
          <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#F1ECF8] dark:border-[#2E2144]">
              <div className="space-y-1">
                <h2 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA] flex items-center gap-2">
                  <Gift className="w-5 h-5 text-[#CA8A04] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'referralHistoryTab')}</span>
                </h2>
                <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'referralDesc')}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="px-3.5 py-2 rounded-xl bg-[#FAF8FC] dark:bg-[#130C20] border border-[#E6DDF2] dark:border-[#2E2144] flex items-center gap-2.5">
                  <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                    {lang === 'ha' ? 'Lamba:' : 'Code:'}
                  </span>
                  <span className="font-mono text-xs sm:text-sm font-bold text-[#3B0764] dark:text-[#F3D27A]">
                    {user.referralCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyReferralCode}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedCode ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'totalInvited')}</div>
                <div className="font-mono font-bold text-2xl text-[#1A1025] dark:text-[#F5F2FA] tabular-nums mt-1">
                  {referrals.length}
                </div>
              </div>

              <div className="sm:border-l sm:border-[#F1ECF8] dark:sm:border-[#2E2144] sm:pl-6">
                <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'totalCommissionEarned')}</div>
                <div className="font-mono font-bold text-2xl text-[#15803D] dark:text-emerald-400 tabular-nums mt-1">
                  +₦{totalCommissionEarned.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                </div>
              </div>

              <div className="sm:border-l sm:border-[#F1ECF8] dark:sm:border-[#2E2144] sm:pl-6 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'availableToClaim')}</div>
                  <div className="font-mono font-bold text-2xl text-[#3B0764] dark:text-[#F3D27A] tabular-nums mt-1">
                    ₦{user.referralEarnings.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                {user.referralEarnings > 0 && (
                  <button
                    type="button"
                    onClick={onOpenWallet}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#CA8A04] hover:bg-[#A16207] dark:bg-[#D4AF37] dark:hover:bg-[#CA8A04] text-white dark:text-[#1A1025] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    {t(lang, 'claimEarnings')}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 2-Column Referral Details: Invited Users + Commission Earned Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Invited Users List */}
            <section className="lg:col-span-6 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#F1ECF8] dark:border-[#2E2144]">
                <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#581C87] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'invitedUsersTitle')}</span>
                </h3>
                <span className="font-mono text-xs text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
                  {referrals.length}
                </span>
              </div>

              {referrals.length === 0 ? (
                <p className="py-8 text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-center leading-relaxed">
                  {t(lang, 'noReferralsHistory')}
                </p>
              ) : (
                <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
                  {referrals.map((ref) => {
                    const orderCount = ref.successfulOrdersCount ?? (ref.totalBonusEarned > 0 ? 1 : 0);
                    return (
                      <div key={ref.id} className="py-3.5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#FAF5FF] dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] font-display font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                            {ref.friendName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA] truncate">
                              {ref.friendName}
                            </div>
                            <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span className="font-mono">{ref.friendPhone}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {t(lang, 'invitedOn')} {formatTimestamp(ref.joinedAt, lang)}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#6B5F7A] dark:text-[#B4A7C9] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                              {orderCount > 0 ? (
                                <>
                                  <span>
                                    {orderCount}{' '}
                                    {orderCount === 1
                                      ? t(lang, 'singleOrderLabel')
                                      : t(lang, 'successfulOrdersLabel')}
                                  </span>
                                  {ref.lastEarnedAt && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {t(lang, 'lastCommission')} {formatTimestamp(ref.lastEarnedAt, lang)}
                                      </span>
                                    </>
                                  )}
                                </>
                              ) : (
                                <span>{t(lang, 'noCommissionYet')}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono font-bold text-sm tabular-nums ${
                              ref.totalBonusEarned > 0
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                            }`}
                          >
                            +₦{ref.totalBonusEarned.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Commission Earned Per Successful Referral (with Timestamps) */}
            <section className="lg:col-span-6 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#F1ECF8] dark:border-[#2E2144]">
                <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#581C87] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'commissionHistoryTitle')}</span>
                </h3>
                <span className="font-mono text-xs text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
                  {referralCommissions.length}
                </span>
              </div>

              {referralCommissions.length === 0 ? (
                <p className="py-8 text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-center leading-relaxed">
                  {t(lang, 'noCommissionEvents')}
                </p>
              ) : (
                <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
                  {referralCommissions.map((ev) => (
                    <div key={ev.id} className="py-3.5 flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <div className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA] truncate">
                          {ev.friendName}
                        </div>
                        <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          <span>{ev.serviceTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t(lang, 'orderLabel')} ₦{ev.purchaseAmount.toLocaleString('en-NG')}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
                          {formatTimestamp(ev.createdAt, lang)}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-sm text-[#15803D] dark:text-emerald-400 tabular-nums">
                          +₦{ev.commissionEarned.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-[#6B5F7A] dark:text-[#B4A7C9] font-mono tabular-nums mt-0.5">
                          1.5%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
