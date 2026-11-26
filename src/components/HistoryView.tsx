import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Receipt, Search, ShieldCheck } from 'lucide-react';
import { Language, TransactionRecord } from '../types';
import { t } from '../i18n/translations';

interface HistoryViewProps {
  lang: Language;
  transactions: TransactionRecord[];
  onSelectReceipt: (tx: TransactionRecord) => void;
}

export function HistoryView({ lang, transactions, onSelectReceipt }: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'data' | 'airtime' | 'bills' | 'wallet'>('all');

  const filtered = transactions.filter((tx) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'data' && tx.type === 'data') ||
      (filter === 'airtime' && tx.type === 'airtime') ||
      (filter === 'bills' && (tx.type === 'cable' || tx.type === 'electricity' || tx.type === 'exam')) ||
      (filter === 'wallet' && (tx.type === 'wallet_fund' || tx.type === 'referral_claim'));

    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      tx.title.toLowerCase().includes(q) ||
      tx.recipient.toLowerCase().includes(q) ||
      tx.reference.toLowerCase().includes(q);

    return matchesFilter && matchesQuery;
  });

  return (
    <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="font-display font-bold text-xl text-[#1A1025] dark:text-[#F5F2FA]">
          {t(lang, 'recentTransactions')}
        </h2>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'ha' ? 'Nemo lamba ko shaida...' : 'Search recipient or reference...'}
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] text-xs text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
          />
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#F4F0FA] dark:bg-[#130C20] rounded-xl overflow-x-auto">
        {(['all', 'data', 'airtime', 'bills', 'wallet'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
              filter === tab
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Receipt className="w-9 h-9 text-[#C4B5DC] dark:text-[#5B487A] mx-auto" />
          <p className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA]">{t(lang, 'noTransactions')}</p>
          <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'noTransactionsHint')}</p>
        </div>
      ) : (
        <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
          {filtered.map((tx) => {
            const isCredit = tx.type === 'wallet_fund' || tx.type === 'referral_claim';
            return (
              <button
                key={tx.id}
                type="button"
                onClick={() => onSelectReceipt(tx)}
                className="w-full min-h-[64px] py-3.5 px-2 hover:bg-[#FAF8FC] dark:hover:bg-[#231836] rounded-xl flex items-center justify-between gap-4 text-left transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isCredit
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                        : 'bg-[#FAF5FF] dark:bg-[#231836] text-[#581C87] dark:text-[#E9D5FF]'
                    }`}
                  >
                    {isCredit ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA] truncate">{tx.title}</div>
                    <div className="flex items-center gap-1.5 text-xs text-[#6B5F7A] dark:text-[#B4A7C9] mt-0.5 truncate">
                      <span className="font-mono">{tx.recipient}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(tx.createdAt).toLocaleDateString('en-NG')}</span>
                      {(tx.authMethod === 'fingerprint' || tx.authMethod === 'face') && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#581C87] dark:text-[#F3D27A] font-medium">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{tx.authMethod === 'face' ? 'Face ID' : 'Fingerprint'}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-mono font-bold text-sm tabular-nums ${
                      isCredit ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#1A1025] dark:text-[#F5F2FA]'
                    }`}
                  >
                    {isCredit ? '+' : '-'}₦{tx.amount.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {lang === 'ha' ? 'Rasit' : 'Receipt'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
