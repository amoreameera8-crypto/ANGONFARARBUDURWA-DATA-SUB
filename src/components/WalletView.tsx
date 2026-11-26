import React, { useState } from 'react';
import { Building2, Copy, CreditCard, Gift, Hash } from 'lucide-react';
import { Language, UserProfile } from '../types';
import { t } from '../i18n/translations';

interface WalletViewProps {
  lang: Language;
  token: string;
  user: UserProfile;
  onWalletUpdated: () => void;
  onShowToast: (title: string, msg: string) => void;
}

const USSD_BANKS = [
  { bank: 'GTBank', prefix: '*737*2*' },
  { bank: 'Access Bank', prefix: '*901*' },
  { bank: 'FirstBank', prefix: '*894*' },
  { bank: 'UBA', prefix: '*919*' },
];

export function WalletView({ lang, token, user, onWalletUpdated, onShowToast }: WalletViewProps) {
  const [method, setMethod] = useState<'transfer' | 'card' | 'ussd'>('transfer');
  const [amount, setAmount] = useState('5000');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [selectedUssd, setSelectedUssd] = useState(USSD_BANKS[0]);
  const [copiedAcct, setCopiedAcct] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function copyText(text: string) {
    navigator.clipboard?.writeText(text);
    setCopiedAcct(true);
    setTimeout(() => setCopiedAcct(false), 1800);
  }

  async function handleFund(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError('');
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt < 100) {
      setError(lang === 'ha' ? 'Mafi karancin kudi shine ₦100.' : 'Minimum funding amount is ₦100.');
      return;
    }
    if (method === 'card' && (cardNumber.replace(/\s/g, '').length < 16 || cardExpiry.length < 4 || cardCvv.length < 3)) {
      setError(lang === 'ha' ? 'Shigar da cikakkun bayanan katin ATM.' : 'Enter complete debit card details.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/wallet/fund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount: numAmt, method }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Funding failed');
      onWalletUpdated();
      onShowToast(
        lang === 'ha' ? 'An Saka Kudi' : 'Wallet Credited',
        `₦${numAmt.toLocaleString()} added to your Angonfararbudurwa wallet.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Funding error');
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimReferral() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/referral/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not claim earnings');
      onWalletUpdated();
      onShowToast(
        lang === 'ha' ? 'An Mayar da Ribar Gayyata' : 'Referral Bonus Claimed',
        lang === 'ha' ? 'An kara ribar gayyata a babban asusunka.' : 'Referral earnings moved to your main wallet.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setLoading(false);
    }
  }

  const ussdDialString = `${selectedUssd.prefix}${Number(amount) || 1000}*${user.virtualAccountNumber}#`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#F1ECF8] dark:border-[#2E2144] pb-4">
          <div>
            <h2 className="font-display font-bold text-xl text-[#1A1025] dark:text-[#F5F2FA]">
              {t(lang, 'fundWallet')}
            </h2>
            <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] mt-0.5">
              {lang === 'ha'
                ? 'Zabi hanyar da tafi maka sauki domin kara kudin asusunka'
                : 'Choose Bank Transfer, Card, or USSD to credit your wallet'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'walletBalance')}</div>
            <div className="font-mono font-bold text-lg text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
              ₦{user.walletBalance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Method Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1 bg-[#F4F0FA] dark:bg-[#130C20] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMethod('transfer');
              setError('');
            }}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              method === 'transfer'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>{t(lang, 'fundMethodTransfer')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('card');
              setError('');
            }}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              method === 'card'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>{t(lang, 'fundMethodCard')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('ussd');
              setError('');
            }}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              method === 'ussd'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
            }`}
          >
            <Hash className="w-4 h-4" />
            <span>{t(lang, 'fundMethodUssd')}</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
            {t(lang, 'amountLabel')}
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[1000, 2000, 5000, 10000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmount(String(amt))}
                className={`min-h-[42px] rounded-xl border font-mono text-xs font-semibold tabular-nums transition-colors ${
                  Number(amount) === amt
                    ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                    : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E6DDF2] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                }`}
              >
                ₦{amt.toLocaleString()}
              </button>
            ))}
          </div>
          <input
            type="number"
            min={100}
            max={500000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
          />
        </div>

        {method === 'transfer' && (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] space-y-3">
              <div className="text-xs font-semibold text-[#581C87] dark:text-[#F3D27A]">
                {t(lang, 'virtualAccount')}
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-mono font-bold text-2xl text-[#1A1025] dark:text-[#F5F2FA] tracking-wider tabular-nums">
                    {user.virtualAccountNumber}
                  </div>
                  <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] mt-0.5">
                    {user.virtualAccountBank} · {user.virtualAccountName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(user.virtualAccountNumber)}
                  className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#191127] border border-[#D8CEE8] dark:border-[#362752] text-xs font-semibold text-[#3B0764] dark:text-[#F3D27A] flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedAcct ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleFund()}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {loading ? '...' : `${t(lang, 'iHaveSentMoney')} (₦${(Number(amount) || 0).toLocaleString()})`}
            </button>
          </div>
        )}

        {method === 'card' && (
          <form onSubmit={handleFund} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {lang === 'ha' ? 'Lambar Katin ATM' : 'Debit Card Number'}
              </label>
              <input
                type="text"
                maxLength={19}
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                placeholder="5399 4100 8821 0042"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={5}
                value={cardExpiry}
                onChange={(e) => setCardExpiry(e.target.value)}
                placeholder="MM/YY"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
              />
              <input
                type="password"
                maxLength={3}
                value={cardCvv}
                onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                placeholder="CVV"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {loading ? '...' : `${t(lang, 'payWithCard')} · ₦${(Number(amount) || 0).toLocaleString()}`}
            </button>
          </form>
        )}

        {method === 'ussd' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {USSD_BANKS.map((b) => (
                <button
                  key={b.bank}
                  type="button"
                  onClick={() => setSelectedUssd(b)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    selectedUssd.bank === b.bank
                      ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                      : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E6DDF2] dark:border-[#2E2144]'
                  }`}
                >
                  {b.bank} ({b.prefix}...)
                </button>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8FC] dark:bg-[#130C20] border border-[#E6DDF2] dark:border-[#2E2144] flex items-center justify-between gap-3">
              <span className="font-mono font-bold text-base text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                {ussdDialString}
              </span>
              <button
                type="button"
                onClick={() => copyText(ussdDialString)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#191127] border border-[#D8CEE8] dark:border-[#362752] text-xs font-semibold text-[#1A1025] dark:text-[#F5F2FA]"
              >
                {copiedAcct ? t(lang, 'copied') : t(lang, 'copyAccount')}
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleFund()}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {loading ? '...' : t(lang, 'iHaveSentMoney')}
            </button>
          </div>
        )}
      </div>

      {/* Referral Commission Card */}
      <div className="lg:col-span-5 bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF9C3] dark:bg-[#D4AF37]/20 text-[#854D0E] dark:text-[#F3D27A] flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                {t(lang, 'referralTitle')}
              </h3>
              <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{user.referredCount} {lang === 'ha' ? 'Abokai' : 'Invited Friends'}</p>
            </div>
          </div>

          <p className="text-sm text-[#4A3F57] dark:text-[#B4A7C9] leading-relaxed">{t(lang, 'referralDesc')}</p>

          <div className="p-4 rounded-xl bg-[#FAF8FC] dark:bg-[#130C20] border border-[#ECE6F5] dark:border-[#2E2144] flex items-center justify-between">
            <div>
              <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                {lang === 'ha' ? 'Lambar Gayyata' : 'Your Referral Code'}
              </div>
              <div className="font-mono font-bold text-base text-[#3B0764] dark:text-[#F3D27A] mt-0.5">
                {user.referralCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(user.referralCode)}
              className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#191127] border border-[#D8CEE8] dark:border-[#362752] text-xs font-semibold text-[#1A1025] dark:text-[#F5F2FA]"
            >
              {copiedAcct ? t(lang, 'copied') : t(lang, 'copyAccount')}
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#F1ECF8] dark:border-[#2E2144] space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-[#6B5F7A] dark:text-[#B4A7C9]">
              {lang === 'ha' ? 'Ribar da Za a Karba' : 'Available Commission'}
            </span>
            <span className="font-mono font-bold text-2xl text-[#15803D] dark:text-emerald-400 tabular-nums">
              ₦{user.referralEarnings.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <button
            type="button"
            disabled={loading || user.referralEarnings <= 0}
            onClick={handleClaimReferral}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#CA8A04] hover:bg-[#A16207] dark:bg-[#D4AF37] dark:hover:bg-[#CA8A04] dark:text-[#1A1025] disabled:opacity-45 text-white font-semibold text-sm transition-colors"
          >
            {t(lang, 'claimEarnings')}
          </button>
        </div>
      </div>
    </div>
  );
}
