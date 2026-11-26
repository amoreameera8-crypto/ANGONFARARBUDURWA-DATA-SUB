import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  DollarSign,
  Lock,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  AdminOverviewData,
  Language,
  NetworkId,
  VtuProviderName,
} from '../types';
import { t } from '../i18n/translations';

interface AdminDashboardProps {
  lang: Language;
  token: string;
  adminToken: string | null;
  onAdminAuthenticated: (adminToken: string) => void;
  onPricingOrProviderChanged: () => void;
  onShowToast: (title: string, msg: string) => void;
}

export function AdminDashboard({
  lang,
  token,
  adminToken,
  onAdminAuthenticated,
  onPricingOrProviderChanged,
  onShowToast,
}: AdminDashboardProps) {
  const [requiresClaim, setRequiresClaim] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [section, setSection] = useState<'overview' | 'users' | 'pricing' | 'ledger'>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [walletActionAmount, setWalletActionAmount] = useState<Record<string, string>>({});

  useEffect(() => {
    if (adminToken) {
      fetchOverview(adminToken);
    } else {
      checkAdminStatus();
    }
  }, [adminToken]);

  async function checkAdminStatus() {
    try {
      const res = await fetch('/api/admin/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (res.ok) setRequiresClaim(Boolean(json.requiresClaim));
    } catch {
      // Ignore
    }
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/claim-or-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ passcode }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Admin access denied');
      onAdminAuthenticated(json.adminToken);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to unlock Admin');
    } finally {
      setAuthLoading(false);
    }
  }

  async function fetchOverview(activeAdminToken: string) {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${activeAdminToken}` },
      });
      const json = await res.json();
      if (res.ok) {
        setData(json);
        const edits: Record<string, string> = {};
        for (const p of json.dataPlans) edits[p.id] = String(p.price);
        setPriceEdits(edits);
      }
    } finally {
      setLoadingData(false);
    }
  }

  async function handleSwitchProvider(provider: VtuProviderName) {
    if (!adminToken) return;
    const res = await fetch('/api/admin/provider', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ provider }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onPricingOrProviderChanged();
      onShowToast(
        lang === 'ha' ? 'An Canza Kamfanin VTU' : 'VTU Provider Updated',
        `${provider} is now routing live VTU traffic.`
      );
    }
  }

  async function handleSavePlanPrice(planId: string) {
    if (!adminToken) return;
    const val = Number(priceEdits[planId]);
    if (!Number.isFinite(val) || val <= 0) return;
    const res = await fetch('/api/admin/pricing', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ planId, newPrice: val }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onPricingOrProviderChanged();
      onShowToast(
        lang === 'ha' ? 'An Sabunta Farashi' : 'Price Updated',
        `Bundle updated to ₦${val.toLocaleString()}.`
      );
    }
  }

  async function handleUpdateDiscount(network: NetworkId, pct: number) {
    if (!adminToken) return;
    const res = await fetch('/api/admin/pricing', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ airtimeNetwork: network, airtimeDiscount: pct }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onPricingOrProviderChanged();
    }
  }

  async function handleUserWallet(userId: string, action: 'credit' | 'debit') {
    if (!adminToken) return;
    const amt = Number(walletActionAmount[userId] || 1000);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const res = await fetch(`/api/admin/users/${userId}/wallet`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ amount: amt, action }),
    });
    if (res.ok) {
      await fetchOverview(adminToken);
      onPricingOrProviderChanged();
      onShowToast(
        action === 'credit' ? 'Wallet Credited' : 'Wallet Debited',
        `₦${amt.toLocaleString()} ${action}ed successfully.`
      );
    }
  }

  async function handleToggleStatus(userId: string) {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/users/${userId}/status`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await fetchOverview(adminToken);
    }
  }

  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 sm:p-8 space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] flex items-center justify-center text-[#3B0764] dark:text-[#F3D27A]">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-display font-bold text-xl text-[#1A1025] dark:text-[#F5F2FA]">
            {requiresClaim ? t(lang, 'claimAdminTitle') : t(lang, 'adminPortal')}
          </h2>
          <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] mt-1 leading-relaxed">
            {requiresClaim
              ? lang === 'ha'
                ? 'Saita lambar sirrin Admin ta farko domin bude sarrafa masu amfani da farashi.'
                : 'First-time setup: choose an Admin passcode (min 4 characters) to claim and lock this console.'
              : t(lang, 'adminUnlockDesc')}
          </p>
        </div>

        {authError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}

        <form onSubmit={handleUnlock} className="space-y-4">
          <input
            type="password"
            required
            minLength={4}
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder={t(lang, 'enterAdminPasscode')}
            className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={authLoading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-sm font-semibold transition-colors"
          >
            {authLoading ? '...' : t(lang, 'unlockAdmin')}
          </button>
        </form>
      </div>
    );
  }

  if (loadingData && !data) {
    return (
      <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-8 text-center text-sm text-[#6B5F7A] dark:text-[#B4A7C9]">
        Loading Admin Console...
      </div>
    );
  }

  if (!data) return null;

  const filteredUsers = data.users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.phone.includes(q);
  });

  // Profit by service type for clean overview breakdown
  const serviceProfits: Array<{ label: string; revenue: number; profit: number }> = [
    'data',
    'airtime',
    'cable',
    'electricity',
    'exam',
  ].map((type) => {
    const items = data.transactions.filter((tx) => tx.type === type);
    return {
      label: type.toUpperCase(),
      revenue: items.reduce((s, x) => s + x.amount, 0),
      profit: items.reduce((s, x) => s + x.profit, 0),
    };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Admin Left Sidebar */}
      <aside className="lg:col-span-3 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-3 space-y-1">
        <div className="px-3 py-2.5 border-b border-[#F1ECF8] dark:border-[#2E2144] mb-2">
          <div className="font-display font-bold text-sm text-[#3B0764] dark:text-[#F3D27A]">
            {t(lang, 'adminPortal')}
          </div>
          <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{data.activeProvider} Gateway</div>
        </div>

        {(
          [
            { id: 'overview', label: t(lang, 'overviewTab'), icon: <BarChart3 className="w-4 h-4" /> },
            { id: 'users', label: t(lang, 'manageUsers'), icon: <Users className="w-4 h-4" /> },
            { id: 'pricing', label: t(lang, 'managePricing'), icon: <DollarSign className="w-4 h-4" /> },
            { id: 'ledger', label: t(lang, 'manageTransactions'), icon: <TrendingUp className="w-4 h-4" /> },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-semibold flex items-center gap-2.5 transition-colors whitespace-nowrap ${
              section === item.id
                ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white'
                : 'text-[#4A3F57] dark:text-[#B4A7C9] hover:bg-[#FAF5FF] dark:hover:bg-[#231836]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => fetchOverview(adminToken)}
          className="w-full min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-[#581C87] dark:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] flex items-center gap-2 mt-2 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{lang === 'ha' ? 'Sabunta Bayanai' : 'Refresh Metrics'}</span>
        </button>
      </aside>

      {/* Main Admin Viewport */}
      <div className="lg:col-span-9 space-y-6">
        {/* KPI Grid */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-4">
            <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'totalRevenue')}</div>
            <div className="font-mono font-bold text-xl text-[#1A1025] dark:text-[#F5F2FA] tabular-nums mt-1">
              ₦{data.stats.totalRevenue.toLocaleString('en-NG')}
            </div>
          </div>
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-4">
            <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'netProfit')}</div>
            <div className="font-mono font-bold text-xl text-[#15803D] dark:text-emerald-400 tabular-nums mt-1">
              ₦{data.stats.netProfit.toLocaleString('en-NG')}
            </div>
          </div>
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-4">
            <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'activeUsers')}</div>
            <div className="font-mono font-bold text-xl text-[#3B0764] dark:text-[#E9D5FF] tabular-nums mt-1">
              {data.stats.totalUsers}
            </div>
          </div>
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-4">
            <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'vtuApiBalance')}</div>
            <div className="font-mono font-bold text-xl text-[#CA8A04] dark:text-[#F3D27A] tabular-nums mt-1">
              ₦{data.stats.providerBalance.toLocaleString('en-NG')}
            </div>
          </div>
        </div>

        {/* OVERVIEW */}
        {section === 'overview' && (
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                {lang === 'ha' ? 'Ribar Ciniki ta Bangare' : 'Profit & Volume by Service'}
              </h3>
              <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
                {t(lang, 'walletFloat')}: ₦{data.stats.totalWalletFloat.toLocaleString('en-NG')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#ECE6F5] dark:border-[#2E2144] text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-left">
                    <th className="py-2.5 font-semibold">Service</th>
                    <th className="py-2.5 font-semibold text-right">Volume (₦)</th>
                    <th className="py-2.5 font-semibold text-right">Net Profit (₦)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5F1FA] dark:divide-[#2E2144]">
                  {serviceProfits.map((row) => (
                    <tr key={row.label} className="h-11">
                      <td className="font-semibold text-[#1A1025] dark:text-[#F5F2FA]">{row.label}</td>
                      <td className="text-right font-mono tabular-nums text-[#4A3F57] dark:text-[#B4A7C9]">
                        ₦{row.revenue.toLocaleString('en-NG')}
                      </td>
                      <td className="text-right font-mono font-bold tabular-nums text-[#15803D] dark:text-emerald-400">
                        ₦{row.profit.toLocaleString('en-NG')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* USERS */}
        {section === 'users' && (
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                {t(lang, 'manageUsers')}
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name or phone..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] text-xs text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#ECE6F5] dark:border-[#2E2144] text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-left">
                    <th className="py-2.5">User</th>
                    <th className="py-2.5">Security</th>
                    <th className="py-2.5 text-right">Wallet</th>
                    <th className="py-2.5 text-right">Adjust / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5F1FA] dark:divide-[#2E2144]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="min-h-[56px]">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[#1A1025] dark:text-[#F5F2FA]">{u.name}</div>
                        <div className="font-mono text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{u.phone}</div>
                      </td>
                      <td className="py-3 pr-3 text-xs text-[#4A3F57] dark:text-[#B4A7C9]">
                        {u.biometric?.enrolled
                          ? `Biometric (${u.biometric.modality})`
                          : 'PIN Only'}
                        {' · '}
                        <span className={u.status === 'active' ? 'text-[#15803D] dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono font-bold tabular-nums text-[#3B0764] dark:text-[#F3D27A]">
                        ₦{u.walletBalance.toLocaleString('en-NG')}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            value={walletActionAmount[u.id] ?? '1000'}
                            onChange={(e) =>
                              setWalletActionAmount((prev) => ({ ...prev, [u.id]: e.target.value }))
                            }
                            className="w-20 min-h-[34px] px-2 rounded-lg border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA] text-right"
                          />
                          <button
                            type="button"
                            onClick={() => handleUserWallet(u.id, 'credit')}
                            className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            +{t(lang, 'creditWallet')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u.id)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-[#D8CEE8] dark:border-[#362752] text-xs font-semibold text-[#4A3F57] dark:text-[#E9D5FF] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] whitespace-nowrap transition-colors"
                          >
                            {u.status === 'active' ? t(lang, 'suspend') : t(lang, 'activate')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PRICING & VTU API GATEWAY */}
        {section === 'pricing' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-[#581C87] dark:text-[#F3D27A]" />
                <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                  {t(lang, 'activeVtuProvider')}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['ClubKonnect', 'VTpass', 'DataHub'] as VtuProviderName[]).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => handleSwitchProvider(prov)}
                    className={`min-h-[50px] px-4 rounded-xl border text-sm font-semibold flex items-center justify-between transition-colors ${
                      data.activeProvider === prov
                        ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                        : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E6DDF2] dark:border-[#2E2144] hover:bg-[#FAF5FF] dark:hover:bg-[#231836]'
                    }`}
                  >
                    <span>{prov} API</span>
                    {data.activeProvider === prov && <Check className="w-4 h-4 text-[#F3D27A]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
              <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                {lang === 'ha' ? 'Ragin Katin Waya (%)' : 'Airtime Discount (%)'}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(['MTN', 'AIRTEL', 'GLO', '9MOBILE'] as NetworkId[]).map((net) => (
                  <div key={net} className="p-3 rounded-xl border border-[#ECE6F5] dark:border-[#2E2144] bg-white dark:bg-[#130C20] space-y-2">
                    <div className="text-xs font-bold text-[#1A1025] dark:text-[#F5F2FA]">{net}</div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={10}
                        defaultValue={data.airtimeDiscountPct[net]}
                        onBlur={(e) => handleUpdateDiscount(net, Number(e.target.value))}
                        className="w-full min-h-[36px] px-2 rounded-lg border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#191127] font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA]"
                      />
                      <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
              <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                {lang === 'ha' ? 'Farashin Data Bundles' : 'Data Plan Pricing & Margins'}
              </h3>
              <div className="overflow-x-auto max-h-[380px]">
                <table className="w-full text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#ECE6F5] dark:border-[#2E2144] text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-left">
                      <th className="py-2">Plan</th>
                      <th className="py-2 text-right">API Cost</th>
                      <th className="py-2 text-right">Selling Price (₦)</th>
                      <th className="py-2 text-right">Profit</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F1FA] dark:divide-[#2E2144]">
                    {data.dataPlans.map((plan) => {
                      const editedVal = Number(priceEdits[plan.id] ?? plan.price);
                      const margin = editedVal - plan.costPrice;
                      return (
                        <tr key={plan.id} className="h-12">
                          <td className="font-medium text-[#1A1025] dark:text-[#F5F2FA] pr-2">
                            {plan.name} <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">({plan.category})</span>
                          </td>
                          <td className="text-right font-mono tabular-nums text-[#6B5F7A] dark:text-[#B4A7C9]">
                            ₦{plan.costPrice}
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              value={priceEdits[plan.id] ?? String(plan.price)}
                              onChange={(e) =>
                                setPriceEdits((prev) => ({ ...prev, [plan.id]: e.target.value }))
                              }
                              className="w-24 min-h-[34px] px-2 rounded-lg border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA] text-right"
                            />
                          </td>
                          <td
                            className={`text-right font-mono font-semibold tabular-nums ${
                              margin >= 0 ? 'text-[#15803D] dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            ₦{margin}
                          </td>
                          <td className="text-right pl-2">
                            <button
                              type="button"
                              onClick={() => handleSavePlanPrice(plan.id)}
                              className="min-h-[34px] px-3 rounded-lg bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold transition-colors"
                            >
                              {t(lang, 'savePrice')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* LEDGER */}
        {section === 'ledger' && (
          <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-4">
            <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
              {t(lang, 'manageTransactions')}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#ECE6F5] dark:border-[#2E2144] text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-left">
                    <th className="py-2">Ref & User</th>
                    <th className="py-2">Service</th>
                    <th className="py-2">Auth</th>
                    <th className="py-2 text-right">Amount</th>
                    <th className="py-2 text-right">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5F1FA] dark:divide-[#2E2144]">
                  {data.transactions.map((tx) => (
                    <tr key={tx.id} className="h-12">
                      <td className="py-2 pr-3">
                        <div className="font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA]">{tx.reference}</div>
                        <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{tx.userName}</div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-[#1A1025] dark:text-[#F5F2FA]">{tx.title}</div>
                        <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{tx.providerUsed}</div>
                      </td>
                      <td className="py-2 pr-3 text-xs text-[#4A3F57] dark:text-[#B4A7C9] capitalize">
                        {tx.authMethod}
                      </td>
                      <td className="py-2 text-right font-mono font-semibold tabular-nums text-[#1A1025] dark:text-[#F5F2FA]">
                        ₦{tx.amount.toLocaleString('en-NG')}
                      </td>
                      <td className="py-2 text-right font-mono font-bold tabular-nums text-[#15803D] dark:text-emerald-400">
                        +₦{tx.profit.toLocaleString('en-NG')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
