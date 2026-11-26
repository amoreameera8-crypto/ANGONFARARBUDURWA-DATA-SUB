import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  Gift,
  GraduationCap,
  Home,
  Moon,
  Plus,
  ScanFace,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sun,
  Tv,
  User,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  AppTab,
  CablePlan,
  DataPlan,
  ExamProduct,
  Language,
  NetworkId,
  NotificationItem,
  PendingPurchasePayload,
  PriceAlert,
  ReferralCommissionEvent,
  ReferralEntry,
  ServiceTab,
  ThemeMode,
  TransactionRecord,
  UserProfile,
  VtuProviderName,
} from './types';
import { t } from './i18n/translations';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo, NetworkEmblem } from './components/NetworkBadge';
import { BiometricAuthModal } from './components/BiometricAuthModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ServicesView } from './components/ServicesView';
import { WalletView } from './components/WalletView';
import { HistoryView } from './components/HistoryView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboard } from './components/AdminDashboard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { triggerBrowserPushNotification } from './services/notifications';

interface ToastBanner {
  id: number;
  title: string;
  message: string;
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved = localStorage.getItem('angon_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch {
      // Ignore storage failures
    }
    return 'light';
  });
  const [token, setToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [dataPlans, setDataPlans] = useState<DataPlan[]>([]);
  const [cablePlans, setCablePlans] = useState<CablePlan[]>([]);
  const [examProducts, setExamProducts] = useState<ExamProduct[]>([]);
  const [airtimeDiscountPct, setAirtimeDiscountPct] = useState<Record<NetworkId, number>>({
    MTN: 2.5,
    AIRTEL: 2.5,
    GLO: 3.0,
    '9MOBILE': 3.0,
  });
  const [electricityFee, setElectricityFee] = useState(50);
  const [cableFee, setCableFee] = useState(50);
  const [activeProvider, setActiveProvider] = useState<VtuProviderName>('ClubKonnect');
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralEntry[]>([]);
  const [referralCommissions, setReferralCommissions] = useState<ReferralCommissionEvent[]>([]);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifsInitializedRef = useRef(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [serviceTab, setServiceTab] = useState<ServiceTab>('data');
  const [hideBalance, setHideBalance] = useState(false);
  const [copiedVirtual, setCopiedVirtual] = useState(false);

  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchasePayload | null>(null);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<TransactionRecord | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const showToast = useCallback((title: string, message: string) => {
    const id = Date.now();
    setToast({ id, title, message });
    triggerBrowserPushNotification(title, message);
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const fetchBootstrap = useCallback(async (authToken: string) => {
    const res = await fetch('/api/bootstrap', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    setUser(data.user);
    setDataPlans(data.dataPlans);
    setCablePlans(data.cablePlans);
    setExamProducts(data.examProducts);
    setAirtimeDiscountPct(data.airtimeDiscountPct);
    setElectricityFee(data.electricityFee);
    setCableFee(data.cableFee);
    setActiveProvider(data.activeProvider);
    setTransactions(data.transactions);
    setNotifications(data.notifications);
    setReferrals(data.referrals);
    setReferralCommissions(data.referralCommissions || []);
    setPriceAlerts(data.priceAlerts || []);

    const incomingNotifs: NotificationItem[] = data.notifications || [];
    if (!notifsInitializedRef.current) {
      for (const n of incomingNotifs) seenNotifIdsRef.current.add(n.id);
      notifsInitializedRef.current = true;
    } else {
      for (const n of incomingNotifs) {
        if (!n.read && !seenNotifIdsRef.current.has(n.id)) {
          seenNotifIdsRef.current.add(n.id);
          showToast(
            lang === 'ha' ? n.titleHa : n.title,
            lang === 'ha' ? n.messageHa : n.message
          );
        }
      }
    }
  }, [lang, showToast]);

  useEffect(() => {
    if (!token) return;
    fetchBootstrap(token);
    const interval = setInterval(() => {
      fetchBootstrap(token);
    }, 12000);
    return () => clearInterval(interval);
  }, [token, fetchBootstrap]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('angon_theme', theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  function handleToggleLang() {
    setLang((prev) => (prev === 'en' ? 'ha' : 'en'));
  }

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  function openService(svc: ServiceTab) {
    setServiceTab(svc);
    setActiveTab('buy');
  }

  async function executeApprovedPurchase(
    approvalToken: string,
    _authMethod: 'fingerprint' | 'face' | 'pin'
  ) {
    if (!token || !pendingPurchase) return;
    const payload = pendingPurchase;
    setPendingPurchase(null);

    try {
      const res = await fetch('/api/vtu/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...payload,
          approvalToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(lang === 'ha' ? 'An Sami Matsala' : 'Purchase Failed', data.error || 'Error');
        return;
      }

      setUser(data.user);
      setTransactions((prev) => [data.transaction, ...prev]);
      for (const n of data.notifications || []) {
        seenNotifIdsRef.current.add(n.id);
      }
      setNotifications(data.notifications);
      setSelectedReceipt(data.transaction);

      showToast(
        lang === 'ha' ? `${data.transaction.title} Ya Yi Nasara` : `${data.transaction.title} Successful`,
        lang === 'ha'
          ? `An tura zuwa ${data.transaction.recipient}. Ragowa: ₦${data.user.walletBalance.toLocaleString()}`
          : `Delivered to ${data.transaction.recipient}. Balance: ₦${data.user.walletBalance.toLocaleString()}`
      );
    } catch {
      showToast('Network Error', 'Unable to complete VTU transaction.');
    }
  }

  async function handleOpenNotifications() {
    setShowNotifications((prev) => !prev);
    if (token && notifications.some((n) => !n.read)) {
      await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }

  if (!token || !user) {
    return (
      <AuthScreen
        lang={lang}
        theme={theme}
        onToggleLang={handleToggleLang}
        onToggleTheme={handleToggleTheme}
        onAuthenticated={(newToken, loggedUser) => {
          setToken(newToken);
          setUser(loggedUser);
        }}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#F8F7FA] dark:bg-[#0F0A18] text-[#1A1025] dark:text-[#F5F2FA] pb-20 lg:pb-10 transition-colors duration-200">
      <OfflineIndicator lang={lang} />
      {/* Real Push Notification Slide-Down Toast */}
      {toast && (
        <div
          role="status"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-[#3B0764] text-white rounded-2xl border border-[#D4AF37] shadow-2xl p-4 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-[#581C87] text-[#F3D27A] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display font-bold text-sm text-[#F3D27A]">{toast.title}</div>
            <div className="text-xs text-[#F5F3FF] mt-0.5">{toast.message}</div>
          </div>
        </div>
      )}

      {/* Top Navigation Bar (Desktop 3-Zone Contract + Compact Mobile Header) */}
      <header className="sticky top-0 z-30 pt-safe bg-white/95 dark:bg-[#191127]/95 backdrop-blur-md border-b border-[#E6DDF2] dark:border-[#2E2144]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <BrandLogo size={34} />
            <span className="font-display font-bold text-base sm:text-lg text-[#3B0764] dark:text-[#F3D27A]">
              Angonfararbudurwa
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
            {(
              [
                ['home', t(lang, 'navHome')],
                ['buy', t(lang, 'navBuy')],
                ['history', t(lang, 'navHistory')],
                ['wallet', t(lang, 'navWallet')],
                ['admin', t(lang, 'navAdmin')],
              ] as Array<[AppTab, string]>
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabId
                    ? 'border-[#3B0764] text-[#3B0764] dark:border-[#D4AF37] dark:text-[#F3D27A]'
                    : 'border-transparent hover:text-[#1A1025] dark:hover:text-[#F5F2FA]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Action / Theme / Install / Notification + Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} />

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? t(lang, 'switchToLight') : t(lang, 'switchToDark')}
              title={theme === 'dark' ? t(lang, 'switchToLight') : t(lang, 'switchToDark')}
              className="min-w-[38px] min-h-[38px] rounded-xl border border-[#E2D9EE] dark:border-[#2E2144] flex items-center justify-center text-[#3B0764] dark:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleToggleLang}
              className="min-h-[38px] px-3 rounded-xl border border-[#E2D9EE] dark:border-[#2E2144] text-xs font-semibold text-[#3B0764] dark:text-[#E9D5FF] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] whitespace-nowrap shrink-0 transition-colors"
            >
              {lang === 'ha' ? 'HA' : 'EN'}
            </button>

            <button
              type="button"
              onClick={handleOpenNotifications}
              aria-label="Notifications"
              className="relative min-w-[38px] min-h-[38px] rounded-xl border border-[#E2D9EE] dark:border-[#2E2144] flex items-center justify-center text-[#3B0764] dark:text-[#E9D5FF] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#CA8A04] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="hidden lg:inline-flex min-h-[40px] px-4 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#F3D27A]" />
              <span>{user.name.split(' ')[0]}</span>
            </button>
          </div>
        </div>

        {/* Notifications Popover */}
        {showNotifications && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 relative">
            <div className="absolute right-4 sm:right-6 top-2 w-80 sm:w-96 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] shadow-xl p-4 z-40 space-y-3">
              <div className="flex items-center justify-between border-b border-[#F1ECF8] dark:border-[#2E2144] pb-2">
                <span className="font-display font-bold text-sm text-[#1A1025] dark:text-[#F5F2FA]">
                  {lang === 'ha' ? 'Sanarwa' : 'Notifications'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs font-semibold text-[#581C87] dark:text-[#F3D27A]"
                >
                  {t(lang, 'close')}
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
                {notifications.length === 0 ? (
                  <p className="py-4 text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-center">No notifications</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="py-2.5 space-y-0.5">
                      <div className="text-xs font-semibold text-[#1A1025] dark:text-[#F5F2FA]">
                        {lang === 'ha' ? n.titleHa : n.title}
                      </div>
                      <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                        {lang === 'ha' ? n.messageHa : n.message}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Columns: Royal Balance Card + OPay-style Quick Services */}
            <div className="lg:col-span-7 space-y-6">
              {/* Royal Purple & Gold Balance Card */}
              <section className="rounded-3xl bg-gradient-to-br from-[#3B0764] via-[#4C1D95] to-[#581C87] dark:from-[#2A064A] dark:via-[#3B0764] dark:to-[#4C1D95] text-white p-6 sm:p-7 border border-[#D4AF37]/40 dark:border-[#D4AF37]/50 shadow-lg space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#F3D27A] font-medium">
                      {lang === 'ha' ? `Sannu, ${user.name}` : `Welcome, ${user.name}`}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-[#E9D5FF]">{t(lang, 'walletBalance')}</span>
                      <button
                        type="button"
                        onClick={() => setHideBalance((v) => !v)}
                        aria-label="Toggle balance visibility"
                        className="p-1 rounded-lg hover:bg-white/10 text-[#E9D5FF]"
                      >
                        {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="font-mono font-bold text-3xl sm:text-4xl text-white tabular-nums mt-1">
                      {hideBalance
                        ? '₦••••••••'
                        : `₦${user.walletBalance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('wallet')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#CA8A04] text-[#1A1025] font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t(lang, 'fundWallet')}</span>
                  </button>
                </div>

                {/* Virtual Account Bar */}
                <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-[#E9D5FF]">{user.virtualAccountBank}: </span>
                    <span className="font-mono font-bold text-white tracking-wider tabular-nums">
                      {user.virtualAccountNumber}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(user.virtualAccountNumber);
                      setCopiedVirtual(true);
                      setTimeout(() => setCopiedVirtual(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-[#F3D27A] font-semibold hover:underline"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedVirtual ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                  </button>
                </div>
              </section>

              {/* Quick Services Grid */}
              <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-base sm:text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                    {t(lang, 'quickServices')}
                  </h2>
                  <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'tagline')}</span>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                  {[
                    {
                      label: t(lang, 'buyData'),
                      icon: <Wifi className="w-5 h-5" />,
                      onClick: () => openService('data'),
                    },
                    {
                      label: t(lang, 'buyAirtime'),
                      icon: <Smartphone className="w-5 h-5" />,
                      onClick: () => openService('airtime'),
                    },
                    {
                      label: t(lang, 'cableTv'),
                      icon: <Tv className="w-5 h-5" />,
                      onClick: () => openService('cable'),
                    },
                    {
                      label: t(lang, 'electricity'),
                      icon: <Zap className="w-5 h-5" />,
                      onClick: () => openService('electricity'),
                    },
                    {
                      label: t(lang, 'examPins'),
                      icon: <GraduationCap className="w-5 h-5" />,
                      onClick: () => openService('exam'),
                    },
                    {
                      label: t(lang, 'referrals'),
                      icon: <Gift className="w-5 h-5" />,
                      onClick: () => setActiveTab('wallet'),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="min-h-[82px] p-2.5 rounded-2xl border border-[#F1ECF8] dark:border-[#2E2144] hover:border-[#D4AF37] dark:hover:border-[#D4AF37] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] flex flex-col items-center justify-center gap-2 text-center transition-colors"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] flex items-center justify-center">
                        {item.icon}
                      </div>
                      <span className="text-xs font-semibold text-[#1A1025] dark:text-[#F5F2FA] leading-tight">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Popular SME Data Quick Picks */}
              <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                    {lang === 'ha' ? 'Farashin Data Mai Sauki' : 'Top SME & CG Data Deals'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => openService('data')}
                    className="text-xs font-semibold text-[#581C87] dark:text-[#F3D27A] hover:underline"
                  >
                    {t(lang, 'viewAll')}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {dataPlans.slice(0, 4).map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => {
                        setPendingPurchase({
                          type: 'data',
                          title: plan.name,
                          recipient: user.phone,
                          amount: plan.price,
                          discountSaved: 0,
                          networkOrProvider: plan.network,
                          planId: plan.id,
                        });
                      }}
                      className="p-3.5 rounded-xl border border-[#ECE6F5] dark:border-[#2E2144] hover:border-[#3B0764] dark:hover:border-[#D4AF37] hover:bg-[#FAF5FF] dark:hover:bg-[#271842] text-left space-y-2 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <NetworkEmblem network={plan.network} size="sm" />
                        <span className="font-mono font-bold text-sm text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                          ₦{plan.price}
                        </span>
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm text-[#1A1025] dark:text-[#F5F2FA]">
                          {plan.size} {plan.category}
                        </div>
                        <div className="text-[11px] text-[#6B5F7A] dark:text-[#B4A7C9]">{plan.validity}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Right 5 Columns: Biometric Guard Prompt + Recent Transactions */}
            <div className="lg:col-span-5 space-y-6">
              {/* Biometric Security Status Banner */}
              <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] text-[#3B0764] dark:text-[#F3D27A] flex items-center justify-center shrink-0">
                    {user.biometric?.modality === 'face' ? (
                      <ScanFace className="w-5 h-5" />
                    ) : (
                      <Fingerprint className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <div className="font-display font-bold text-sm text-[#1A1025] dark:text-[#F5F2FA]">
                      {user.biometric?.enrolled
                        ? t(lang, 'biometricActive')
                        : t(lang, 'enrollBiometric')}
                    </div>
                    <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] mt-0.5">
                      {user.biometric?.enrolled
                        ? user.biometric.deviceLabel
                        : lang === 'ha'
                          ? 'Kunna Yatsa ko Face ID don kare asusunka'
                          : 'Protect every purchase with Fingerprint or Face ID'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowEnrollModal(true)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {user.biometric?.enrolled
                    ? lang === 'ha'
                      ? 'Saita'
                      : 'Manage'
                    : lang === 'ha'
                      ? 'Kunna'
                      : 'Enable'}
                </button>
              </section>

              {/* Recent Transactions Feed */}
              <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                    {t(lang, 'recentTransactions')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-xs font-semibold text-[#581C87] dark:text-[#F3D27A] hover:underline"
                  >
                    {t(lang, 'viewAll')}
                  </button>
                </div>

                {transactions.length === 0 ? (
                  <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] py-4 text-center">
                    {t(lang, 'noTransactions')}
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
                    {transactions.slice(0, 5).map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => setSelectedReceipt(tx)}
                        className="w-full min-h-[58px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8FC] dark:hover:bg-[#231836] rounded-xl px-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#FAF5FF] dark:bg-[#231836] text-[#3B0764] dark:text-[#E9D5FF] flex items-center justify-center shrink-0">
                            <ArrowUpRight className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-xs sm:text-sm text-[#1A1025] dark:text-[#F5F2FA] truncate">
                              {tx.title}
                            </div>
                            <div className="text-[11px] text-[#6B5F7A] dark:text-[#B4A7C9] flex items-center gap-1.5">
                              <span className="font-mono">{tx.recipient}</span>
                              {(tx.authMethod === 'fingerprint' || tx.authMethod === 'face') && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <ShieldCheck className="w-3 h-3 text-[#CA8A04] dark:text-[#F3D27A]" />
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono font-bold text-xs sm:text-sm text-[#1A1025] dark:text-[#F5F2FA] tabular-nums shrink-0">
                          ₦{tx.amount.toLocaleString('en-NG')}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'buy' && (
          <ServicesView
            lang={lang}
            token={token}
            userName={user.name}
            userPhone={user.phone}
            initialTab={serviceTab}
            dataPlans={dataPlans}
            cablePlans={cablePlans}
            examProducts={examProducts}
            airtimeDiscountPct={airtimeDiscountPct}
            electricityFee={electricityFee}
            cableFee={cableFee}
            activeProvider={activeProvider}
            priceAlerts={priceAlerts}
            transactions={transactions}
            onPriceAlertsChanged={() => fetchBootstrap(token)}
            onShowToast={showToast}
            onInitiatePurchase={(payload) => setPendingPurchase(payload)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            lang={lang}
            transactions={transactions}
            onSelectReceipt={(tx) => setSelectedReceipt(tx)}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletView
            lang={lang}
            token={token}
            user={user}
            onWalletUpdated={() => fetchBootstrap(token)}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            lang={lang}
            theme={theme}
            token={token}
            user={user}
            transactions={transactions}
            referrals={referrals}
            referralCommissions={referralCommissions}
            onToggleLang={handleToggleLang}
            onToggleTheme={handleToggleTheme}
            onOpenEnrollBiometric={() => setShowEnrollModal(true)}
            onOpenAdmin={() => setActiveTab('admin')}
            onOpenWallet={() => setActiveTab('wallet')}
            onUserUpdated={(updated) => setUser(updated)}
            onShowToast={showToast}
            onSignOut={() => {
              setToken(null);
              setAdminToken(null);
              setUser(null);
              seenNotifIdsRef.current.clear();
              notifsInitializedRef.current = false;
            }}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard
            lang={lang}
            token={token}
            adminToken={adminToken}
            onAdminAuthenticated={(newAdminToken) => setAdminToken(newAdminToken)}
            onPricingOrProviderChanged={() => fetchBootstrap(token)}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar: Home, Buy, History, Wallet, Profile */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white/95 dark:bg-[#191127]/95 backdrop-blur-md border-t border-[#E6DDF2] dark:border-[#2E2144] grid grid-cols-5 min-h-[4rem]"
      >
        {(
          [
            { id: 'home', label: t(lang, 'navHome'), icon: <Home className="w-5 h-5" /> },
            { id: 'buy', label: t(lang, 'navBuy'), icon: <ShoppingBag className="w-5 h-5" /> },
            { id: 'history', label: t(lang, 'navHistory'), icon: <Clock className="w-5 h-5" /> },
            { id: 'wallet', label: t(lang, 'navWallet'), icon: <Wallet className="w-5 h-5" /> },
            { id: 'profile', label: t(lang, 'navProfile'), icon: <User className="w-5 h-5" /> },
          ] as Array<{ id: AppTab; label: string; icon: React.ReactNode }>
        ).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-[#3B0764] dark:text-[#F3D27A]'
                  : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
              }`}
            >
              {item.icon}
              <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Biometric Transaction Approval Modal */}
      {pendingPurchase && (
        <BiometricAuthModal
          mode="transaction"
          lang={lang}
          token={token}
          userPhone={user.phone}
          biometric={user.biometric}
          pendingPurchase={pendingPurchase}
          onApproved={executeApprovedPurchase}
          onClose={() => setPendingPurchase(null)}
        />
      )}

      {/* Biometric Enrollment Modal */}
      {showEnrollModal && (
        <BiometricAuthModal
          mode="enroll"
          lang={lang}
          token={token}
          userPhone={user.phone}
          userName={user.name}
          onEnrolled={() => {
            setShowEnrollModal(false);
            fetchBootstrap(token);
            showToast(
              lang === 'ha' ? 'An Kunna Biometric' : 'Biometrics Enabled',
              lang === 'ha'
                ? 'Yanzu za ka iya shiga asusu da tabbatar da ciniki da Yatsa ko Fuska.'
                : 'Your device is now bound for one-tap login and transaction approval.'
            );
          }}
          onClose={() => setShowEnrollModal(false)}
        />
      )}

      {/* Official Transaction Receipt Modal */}
      {selectedReceipt && (
        <ReceiptModal
          lang={lang}
          transaction={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
