import React, { useState } from 'react';
import { CheckCircle2, Copy, Download, Printer, ShieldCheck, X } from 'lucide-react';
import { Language, TransactionRecord } from '../types';
import { t } from '../i18n/translations';
import { downloadTransactionReceipt } from '../services/receiptGenerator';
import { BrandLogo } from './NetworkBadge';

interface ReceiptModalProps {
  lang: Language;
  transaction: TransactionRecord;
  onClose: () => void;
}

export function ReceiptModal({ lang, transaction, onClose }: ReceiptModalProps) {
  const [copiedToken, setCopiedToken] = useState(false);

  function handleCopyToken() {
    if (!transaction.tokenOrPin) return;
    navigator.clipboard?.writeText(transaction.tokenOrPin);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1025]/60 dark:bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-[#191127] rounded-t-3xl sm:rounded-2xl border border-[#E9E2F3] dark:border-[#2E2144] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="bg-gradient-to-r from-[#3B0764] to-[#581C87] dark:from-[#2A064A] dark:to-[#4C1D95] text-white px-6 py-5 flex items-center justify-between border-b-4 border-[#D4AF37]">
          <div className="flex items-center gap-3">
            <BrandLogo size={42} />
            <div>
              <h3 className="font-display font-bold text-base leading-tight">
                {t(lang, 'receiptTitle')}
              </h3>
              <p className="text-xs text-[#F3D27A]">{t(lang, 'tagline')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-white/80 hover:bg-white/10 transition-colors"
            aria-label={t(lang, 'close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {lang === 'ha' ? 'Ciniki Ya Yi Nasara' : 'Successful Transaction'}
              </span>
            </div>
            <div className="font-mono font-bold text-3xl text-[#1A1025] dark:text-[#F5F2FA] tabular-nums">
              ₦{transaction.amount.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-sm font-medium text-[#581C87] dark:text-[#E9D5FF]">{transaction.title}</p>
          </div>

          {transaction.tokenOrPin && (
            <div className="bg-[#FAF5FF] dark:bg-[#231836] border border-[#D4AF37] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#581C87] dark:text-[#F3D27A]">
                  {t(lang, 'tokenLabel')}
                </span>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B0764] dark:text-[#F3D27A] hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedToken ? t(lang, 'copied') : t(lang, 'copyAccount')}</span>
                </button>
              </div>
              <div className="font-mono font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA] tracking-wider break-all tabular-nums">
                {transaction.tokenOrPin}
              </div>
            </div>
          )}

          <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144] text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{lang === 'ha' ? 'Mai Karba' : 'Recipient'}</span>
              <span className="font-mono font-medium text-[#1A1025] dark:text-[#F5F2FA]">{transaction.recipient}</span>
            </div>
            {transaction.customerName && (
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{lang === 'ha' ? 'Suna' : 'Customer'}</span>
                <span className="font-medium text-[#1A1025] dark:text-[#F5F2FA]">{transaction.customerName}</span>
              </div>
            )}
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{lang === 'ha' ? 'Hanyar Biya' : 'Provider'}</span>
              <span className="font-medium text-[#1A1025] dark:text-[#F5F2FA]">
                {transaction.networkOrProvider || transaction.providerUsed}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{lang === 'ha' ? 'Lambar Shaida' : 'Reference'}</span>
              <span className="font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA]">{transaction.reference}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{lang === 'ha' ? 'Lokaci' : 'Date & Time'}</span>
              <span className="text-xs text-[#1A1025] dark:text-[#F5F2FA] tabular-nums">
                {new Date(transaction.createdAt).toLocaleString('en-NG')}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{lang === 'ha' ? 'Tsaron Ciniki' : 'Security'}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B0764] dark:text-[#F3D27A]">
                <ShieldCheck className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
                <span>
                  {transaction.authMethod === 'fingerprint'
                    ? `${t(lang, 'fingerprintLabel')} · ${t(lang, 'authSeal')}`
                    : transaction.authMethod === 'face'
                      ? `${t(lang, 'faceIdLabel')} · ${t(lang, 'authSeal')}`
                      : transaction.authMethod === 'pin'
                        ? t(lang, 'pinSeal')
                        : 'Verified Settlement'}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 bg-[#FAF8FC] dark:bg-[#130C20] border-t border-[#ECE6F5] dark:border-[#2E2144] grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#191127] hover:bg-[#F5F1FA] dark:hover:bg-[#231836] text-[#1A1025] dark:text-[#F5F2FA] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{t(lang, 'printReceipt')}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadTransactionReceipt(transaction, lang)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#F3D27A]" />
            <span>{t(lang, 'downloadReceipt')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
