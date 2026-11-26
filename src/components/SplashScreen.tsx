import React, { useEffect, useState } from 'react';

export const SplashScreen: React.FC = () => {
  const [fading, setFading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const fadeDelay = prefersReduced ? 350 : 950;
    const hideDelay = prefersReduced ? 450 : 1350;

    const fadeTimer = window.setTimeout(() => setFading(true), fadeDelay);
    const hideTimer = window.setTimeout(() => setDismissed(true), hideDelay);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (dismissed) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-[#3B0764] flex flex-col items-center justify-between pt-safe pb-safe px-6 select-none transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="h-10" />

      <div className="flex flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          <div className="absolute -inset-6 rounded-full bg-[#D4AF37]/20 blur-2xl" />
          <img
            src="/splash-logo.png"
            alt="Angonfararbudurwa Data"
            className="relative w-28 h-28 rounded-3xl object-cover border border-[#D4AF37]/50 shadow-[0_0_40px_rgba(212,175,55,0.22)]"
          />
        </div>
        <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-white">
          Angonfararbudurwa
        </h1>
        <p className="mt-1.5 text-sm font-medium text-[#D4AF37]">
          Data Mai Sauki, Mai Rahusa
        </p>
      </div>

      <div className="pb-10 flex flex-col items-center text-center">
        <span className="text-[11px] font-medium tracking-wider text-[#8E8E93]">
          from
        </span>
        <span className="mt-0.5 font-display text-sm font-semibold tracking-wide text-[#F3D27A]">
          Engr. Abba Amore
        </span>
      </div>
    </div>
  );
};
