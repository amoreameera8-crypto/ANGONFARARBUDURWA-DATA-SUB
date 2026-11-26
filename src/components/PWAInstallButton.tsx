import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { Language } from '../types';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ lang, variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handlePress() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  }

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={handlePress}
          className="w-full min-h-[52px] px-4 rounded-xl border border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] flex items-center justify-between text-sm font-semibold text-[#3B0764] dark:text-[#F3D27A] transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
            <span>
              {lang === 'ha' ? 'Saka Manhajar a Waya (Install App)' : 'Install Angonfararbudurwa App'}
            </span>
          </span>
          <span className="text-xs font-bold flex items-center gap-1">
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ha' ? 'Saka' : 'Install'}</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePress}
          title={lang === 'ha' ? 'Saka Manhajar a Waya' : 'Install App'}
          className="min-h-[38px] px-3 rounded-xl border border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] text-xs font-semibold text-[#3B0764] dark:text-[#F3D27A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#CA8A04] dark:text-[#F3D27A]" />
          <span className="hidden sm:inline">{lang === 'ha' ? 'Saka a Waya' : 'Install App'}</span>
        </button>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#191127] border border-[#E6DDF2] dark:border-[#2E2144] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                {lang === 'ha' ? 'Saka Manhajar a Wayarka' : 'Install Angonfararbudurwa'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#6B5F7A] dark:text-[#B4A7C9] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-[#4A3F57] dark:text-[#B4A7C9] space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  {lang === 'ha'
                    ? 'Danna alamar Share a kasan Safari.'
                    : 'Tap the Share icon in the Safari toolbar.'}
                </li>
                <li>
                  {lang === 'ha'
                    ? 'Zabi "Add to Home Screen" don saka ta a wayarka.'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-[#4A3F57] dark:text-[#B4A7C9] space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  {lang === 'ha'
                    ? 'Bude wannan shafin a Chrome ko Edge a wayarka.'
                    : 'Open this link in Chrome or Edge on your phone or computer.'}
                </li>
                <li>
                  {lang === 'ha'
                    ? 'Danna menu (⋮) sannan ka zabi "Install app" ko "Add to Home screen".'
                    : 'Tap the browser menu (⋮) and choose "Install app" or "Add to Home screen".'}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold transition-colors"
            >
              {lang === 'ha' ? 'Na Gane' : 'Got It'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#3B0764] border border-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#F3D27A] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>
        {lang === 'ha'
          ? 'Babu Yanar Gizo — Ana amfani da bayanan da aka adana'
          : 'Offline Mode — Cached shell active'}
      </span>
    </div>
  );
}
