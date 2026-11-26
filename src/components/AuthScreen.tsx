import React, { useEffect, useState } from 'react';
import { ArrowRight, Fingerprint, Globe, Moon, Phone, ScanFace, ShieldCheck, Sun, UserPlus } from 'lucide-react';
import { Language, ThemeMode, UserProfile } from '../types';
import { t } from '../i18n/translations';
import { BrandLogo, BACKDROP_PATH } from './NetworkBadge';
import { PWAInstallButton } from './PWAInstallButton';
import {
  getSavedBiometricHint,
  signBiometricChallenge,
  StoredBiometricHint,
} from '../services/biometric';

interface AuthScreenProps {
  lang: Language;
  theme: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export function AuthScreen({ lang, theme, onToggleLang, onToggleTheme, onAuthenticated }: AuthScreenProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [isSignUp, setIsSignUp] = useState(false);
  const [phone, setPhone] = useState('08031234567');
  const [name, setName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [otp, setOtp] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bioHint, setBioHint] = useState<StoredBiometricHint | null>(null);
  const [bioLoading, setBioLoading] = useState(false);

  useEffect(() => {
    setBioHint(getSavedBiometricHint());
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  async function handleRequestOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, name, referralCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send OTP');
      setPreviewOtp(data.previewOtp || '');
      setIsSignUp(Boolean(data.isNewUser));
      setCountdown(45);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: otp, name, referralCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid OTP');
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleBiometricLogin() {
    if (!bioHint) return;
    setError('');
    setBioLoading(true);
    try {
      const chRes = await fetch('/api/auth/biometric/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: bioHint.phone }),
      });
      const chData = await chRes.json();
      if (!chRes.ok) throw new Error(chData.error || 'Challenge error');

      const { signature } = await signBiometricChallenge(
        bioHint.credentialId,
        chData.challenge,
        bioHint.webAuthnNative
      );

      const loginRes = await fetch('/api/auth/biometric/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: bioHint.phone,
          credentialId: bioHint.credentialId,
          challengeId: chData.challengeId,
          signature,
        }),
      });
      const loginData = await loginRes.json();
      if (!loginRes.ok) throw new Error(loginData.error || 'Biometric sign-in failed');

      onAuthenticated(loginData.token, loginData.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric login failed. Use Phone + OTP.');
    } finally {
      setBioLoading(false);
    }
  }

  const BioIcon = bioHint?.modality === 'face' ? ScanFace : Fingerprint;

  return (
    <div className="min-h-screen bg-[#F8F7FA] dark:bg-[#0F0A18] flex flex-col transition-colors duration-200">
      {/* Clean 3-zone top bar */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <BrandLogo size={38} />
          <span className="font-display font-bold text-lg text-[#3B0764] dark:text-[#F3D27A] whitespace-nowrap">
            Angonfararbudurwa
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton lang={lang} />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t(lang, 'switchToLight') : t(lang, 'switchToDark')}
            title={theme === 'dark' ? t(lang, 'switchToLight') : t(lang, 'switchToDark')}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E2D9EE] dark:border-[#2E2144] bg-white dark:bg-[#191127] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] flex items-center justify-center transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E2D9EE] dark:border-[#2E2144] bg-white dark:bg-[#191127] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] text-xs font-semibold text-[#3B0764] dark:text-[#E9D5FF] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
            <span>{lang === 'ha' ? 'Hausa · Switch to English' : 'English · Koma Hausa'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pb-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Royal Showcase Panel on Desktop */}
          <div className="lg:col-span-7 rounded-3xl bg-[#3B0764] dark:bg-[#2A064A] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden border border-[#581C87] dark:border-[#D4AF37]/30">
            <img
              src={BACKDROP_PATH}
              alt="Hausa Royal Geometric Motif"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
            />
            <div className="relative z-10 space-y-6">
              <div className="flex items-center gap-4">
                <BrandLogo size={64} />
                <div>
                  <p className="text-xs font-medium text-[#F3D27A]">
                    Northern Nigeria · VTU & Utility Hub
                  </p>
                  <h1 className="font-display font-bold text-2xl sm:text-4xl text-white text-balance leading-tight">
                    {t(lang, 'tagline')}
                  </h1>
                </div>
              </div>

              <p className="text-sm sm:text-base text-[#E9D5FF] max-w-xl leading-relaxed">
                {lang === 'ha'
                  ? 'Sayi Data mai sauki (MTN SME, Airtel CG, Glo, 9mobile), Katin Waya, Talabijin (DSTV/GOTV), Wutar Lantarki (KEDCO/KAEDCO/AEDC), da Katin Jarabawa nan take — tare da tsaron Yatsa da Fuska.'
                  : 'Instant SME & Corporate Data, discounted Airtime, Cable TV, Electricity Tokens (KEDCO, KAEDCO, AEDC), and WAEC/NECO/JAMB e-PINs — secured by Fingerprint & Face ID.'}
              </p>
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-4 pt-8 mt-8 border-t border-white/15">
              <div>
                <div className="font-mono font-bold text-xl sm:text-2xl text-[#F3D27A] tabular-nums">
                  ₦265
                </div>
                <div className="text-xs text-[#E9D5FF] mt-0.5">MTN 1GB SME</div>
              </div>
              <div>
                <div className="font-mono font-bold text-xl sm:text-2xl text-[#F3D27A] tabular-nums">
                  3.0%
                </div>
                <div className="text-xs text-[#E9D5FF] mt-0.5">
                  {lang === 'ha' ? 'Ragin Katin Waya' : 'Airtime Discount'}
                </div>
              </div>
              <div>
                <div className="font-mono font-bold text-xl sm:text-2xl text-[#F3D27A] tabular-nums">
                  1.5%
                </div>
                <div className="text-xs text-[#E9D5FF] mt-0.5">
                  {lang === 'ha' ? 'Ribar Gayyata' : 'Referral Bonus'}
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-5 bg-white dark:bg-[#191127] rounded-3xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 sm:p-8 flex flex-col justify-center">
            <div className="space-y-6">
              <div>
                <h2 className="font-display font-bold text-2xl text-[#1A1025] dark:text-[#F5F2FA]">
                  {step === 'otp'
                    ? t(lang, 'otpTitle')
                    : isSignUp
                      ? t(lang, 'createAccountTitle')
                      : t(lang, 'signInTitle')}
                </h2>
                <p className="text-sm text-[#6B5F7A] dark:text-[#B4A7C9] mt-1">
                  {step === 'otp'
                    ? `${t(lang, 'otpSubtitle')} ${phone}`
                    : lang === 'ha'
                      ? 'Shigar da lambar wayarka don karbar OTP'
                      : 'Enter your Nigerian mobile number to receive a one-time OTP'}
                </p>
              </div>

              {bioHint && step === 'phone' && (
                <button
                  type="button"
                  disabled={bioLoading}
                  onClick={handleBiometricLogin}
                  className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] border border-[#D4AF37] text-[#3B0764] dark:text-[#F5F2FA] font-semibold text-sm flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-3 text-left">
                    <div className="w-9 h-9 rounded-xl bg-[#3B0764] dark:bg-[#6B21A8] text-[#F3D27A] flex items-center justify-center shrink-0">
                      <BioIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA]">
                        {t(lang, 'biometricSignIn')}
                      </div>
                      <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                        {bioHint.userName} · {bioHint.phone}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#581C87] dark:text-[#F3D27A]" />
                </button>
              )}

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              {step === 'phone' ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div className="flex items-center gap-2 p-1 bg-[#F4F0FA] dark:bg-[#130C20] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setIsSignUp(false)}
                      className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                        !isSignUp
                          ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                          : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                      }`}
                    >
                      {lang === 'ha' ? 'Shiga Asusu' : 'Sign In'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignUp(true);
                        if (phone === '08031234567') setPhone('');
                      }}
                      className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                        isSignUp
                          ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                          : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{lang === 'ha' ? 'Sabon Asusu' : 'Create Account'}</span>
                    </button>
                  </div>

                  {isSignUp && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                        {t(lang, 'fullNameLabel')}
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t(lang, 'fullNamePlaceholder')}
                        className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                      {t(lang, 'phoneLabel')}
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={t(lang, 'phonePlaceholder')}
                        className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                      />
                    </div>
                  </div>

                  {isSignUp && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                        {t(lang, 'referralOptional')}
                      </label>
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="ANGON-SANI24"
                        className="w-full min-h-[44px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{loading ? '...' : t(lang, 'sendOtp')}</span>
                    <ArrowRight className="w-4 h-4 text-[#F3D27A]" />
                  </button>

                  {!isSignUp && (
                    <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-center">
                      {lang === 'ha'
                        ? 'Lambar gwaji: 08031234567 (Sani Abdullahi)'
                        : 'Demo customer: 08031234567 (Sani Abdullahi)'}
                    </p>
                  )}
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  {previewOtp && (
                    <div className="p-3.5 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#D4AF37] flex items-center justify-between gap-3">
                      <div className="text-xs text-[#3B0764] dark:text-[#F5F2FA]">
                        <span className="font-semibold block">
                          {lang === 'ha' ? 'Lambar OTP ta Gwaji' : 'Sandbox SMS OTP'}
                        </span>
                        <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">
                          {lang === 'ha' ? 'Danna don cikawa' : 'Tap to autofill'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOtp(previewOtp)}
                        className="px-3 py-1.5 rounded-lg bg-[#3B0764] dark:bg-[#6B21A8] text-[#F3D27A] font-mono font-bold text-sm tracking-widest"
                      >
                        {previewOtp}
                      </button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                      {t(lang, 'otpTitle')}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      autoFocus
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full min-h-[52px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-2xl tracking-[0.4em] text-center text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otp.length !== 6}
                    className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#F3D27A]" />
                    <span>{loading ? '...' : t(lang, 'verifyOtp')}</span>
                  </button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('phone');
                        setOtp('');
                        setError('');
                      }}
                      className="font-semibold text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-[#1A1025] dark:hover:text-[#F5F2FA]"
                    >
                      {t(lang, 'changePhone')}
                    </button>

                    {countdown > 0 ? (
                      <span className="text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
                        {t(lang, 'resendIn')} {countdown}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRequestOtp()}
                        className="font-semibold text-[#581C87] dark:text-[#F3D27A] hover:underline"
                      >
                        {t(lang, 'resendNow')}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
