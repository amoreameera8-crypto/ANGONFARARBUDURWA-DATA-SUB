import React, { useState } from 'react';
import { Fingerprint, ScanFace, Lock, ShieldCheck, X, CheckCircle2 } from 'lucide-react';
import { BiometricEnrollment, BiometricModality, Language, PendingPurchasePayload } from '../types';
import { t } from '../i18n/translations';
import { enrollDeviceBiometric, signBiometricChallenge } from '../services/biometric';

interface TransactionApprovalProps {
  mode: 'transaction';
  lang: Language;
  token: string;
  userPhone: string;
  biometric: BiometricEnrollment | null;
  pendingPurchase: PendingPurchasePayload;
  onApproved: (approvalToken: string, authMethod: 'fingerprint' | 'face' | 'pin') => void;
  onClose: () => void;
}

interface EnrollmentProps {
  mode: 'enroll';
  lang: Language;
  token: string;
  userPhone: string;
  userName: string;
  onEnrolled: () => void;
  onClose: () => void;
}

type BiometricModalProps = TransactionApprovalProps | EnrollmentProps;

export function BiometricAuthModal(props: BiometricModalProps) {
  const { lang, mode, token, userPhone, onClose } = props;

  const enrolledModality: BiometricModality =
    mode === 'transaction' && props.biometric?.enrolled ? props.biometric.modality : 'fingerprint';

  const [selectedModality, setSelectedModality] = useState<BiometricModality>(enrolledModality);
  const [usePin, setUsePin] = useState<boolean>(
    mode === 'transaction' ? !(props.biometric?.enrolled && props.biometric.requireForTransactions) : false
  );
  const [pin, setPin] = useState('');
  const [scanning, setScanning] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');

  async function handleBiometricVerify() {
    if (mode !== 'transaction' || !props.biometric) return;
    setError('');
    setScanning(true);
    try {
      const chRes = await fetch('/api/auth/biometric/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: userPhone }),
      });
      const chData = await chRes.json();
      if (!chRes.ok) throw new Error(chData.error || 'Challenge failed');

      const { signature } = await signBiometricChallenge(
        props.biometric.credentialId,
        chData.challenge,
        props.biometric.deviceLabel.includes('Passkey')
      );

      const aprRes = await fetch('/api/auth/approve-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          method: 'biometric',
          amount: props.pendingPurchase.amount,
          challengeId: chData.challengeId,
          credentialId: props.biometric.credentialId,
          signature,
        }),
      });
      const aprData = await aprRes.json();
      if (!aprRes.ok) throw new Error(aprData.error || 'Biometric verification failed');

      setVerified(true);
      setTimeout(() => {
        props.onApproved(aprData.approvalToken, aprData.authMethod);
      }, 280);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric authentication failed');
    } finally {
      setScanning(false);
    }
  }

  async function handlePinVerify(e: React.FormEvent) {
    e.preventDefault();
    if (mode !== 'transaction') return;
    if (pin.length !== 4) {
      setError(lang === 'ha' ? 'Shigar da lambar PIN guda 4.' : 'Enter your 4-digit PIN.');
      return;
    }
    setError('');
    setScanning(true);
    try {
      const aprRes = await fetch('/api/auth/approve-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          method: 'pin',
          amount: props.pendingPurchase.amount,
          pin,
        }),
      });
      const aprData = await aprRes.json();
      if (!aprRes.ok) throw new Error(aprData.error || 'Incorrect PIN');

      setVerified(true);
      setTimeout(() => {
        props.onApproved(aprData.approvalToken, 'pin');
      }, 220);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN verification failed');
    } finally {
      setScanning(false);
    }
  }

  async function handleEnroll() {
    if (mode !== 'enroll') return;
    setError('');
    setScanning(true);
    try {
      const chRes = await fetch('/api/auth/biometric/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: userPhone }),
      });
      const chData = await chRes.json();
      if (!chRes.ok) throw new Error(chData.error || 'Unable to start enrollment');

      const enrolled = await enrollDeviceBiometric(
        userPhone,
        props.userName,
        chData.challenge,
        selectedModality
      );

      const saveRes = await fetch('/api/auth/biometric/enroll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          credentialId: enrolled.credentialId,
          publicKeySpki: enrolled.publicKeySpki,
          modality: selectedModality,
          deviceLabel: enrolled.deviceLabel,
          requireForTransactions: true,
          requireForLogin: true,
        }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) throw new Error(saveData.error || 'Failed to save biometric profile');

      setVerified(true);
      setTimeout(() => {
        props.onEnrolled();
      }, 320);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrollment failed');
    } finally {
      setScanning(false);
    }
  }

  const ActiveIcon =
    (mode === 'enroll' ? selectedModality : enrolledModality) === 'face' ? ScanFace : Fingerprint;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1025]/60 dark:bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-[#191127] rounded-t-3xl sm:rounded-2xl border border-[#E9E2F3] dark:border-[#2E2144] shadow-2xl overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="sm:hidden w-10 h-1.5 bg-[#E2D9EE] dark:bg-[#362752] rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#F1ECF8] dark:border-[#2E2144]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] flex items-center justify-center text-[#581C87] dark:text-[#F3D27A]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                {mode === 'enroll' ? t(lang, 'enrollBiometric') : t(lang, 'biometricPromptTitle')}
              </h3>
              <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                {mode === 'enroll'
                  ? t(lang, 'biometricDescription')
                  : lang === 'ha'
                    ? 'Tsaron Angonfararbudurwa'
                    : 'Angonfararbudurwa Security Guard'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#6B5F7A] dark:text-[#B4A7C9] hover:bg-[#F5F1FA] dark:hover:bg-[#231836] transition-colors"
            aria-label={t(lang, 'close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {mode === 'transaction' && (
            <div className="bg-[#FAF8FC] dark:bg-[#130C20] border border-[#ECE6F5] dark:border-[#2E2144] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                <span>{props.pendingPurchase.title}</span>
                <span className="font-mono">{props.pendingPurchase.recipient}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-[#4A3F57] dark:text-[#B4A7C9]">
                  {lang === 'ha' ? 'Adadin Biya' : 'Amount Due'}
                </span>
                <span className="font-mono font-bold text-2xl text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                  ₦{props.pendingPurchase.amount.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                </span>
              </div>
              {props.pendingPurchase.discountSaved > 0 && (
                <div className="text-xs text-[#15803D] dark:text-emerald-400 font-medium">
                  {t(lang, 'discountSaved')}: ₦{props.pendingPurchase.discountSaved.toLocaleString('en-NG')}
                </div>
              )}
            </div>
          )}

          {mode === 'enroll' && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedModality('fingerprint')}
                className={`min-h-[48px] px-4 py-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  selectedModality === 'fingerprint'
                    ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                    : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E2D9EE] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                }`}
              >
                <Fingerprint className="w-4 h-4" />
                <span>{t(lang, 'fingerprintLabel')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedModality('face')}
                className={`min-h-[48px] px-4 py-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  selectedModality === 'face'
                    ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                    : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E2D9EE] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                }`}
              >
                <ScanFace className="w-4 h-4" />
                <span>{t(lang, 'faceIdLabel')}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {verified ? (
            <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <p className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                {t(lang, 'biometricVerified')}
              </p>
            </div>
          ) : !usePin ? (
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-[#3B0764] to-[#581C87] border-2 border-[#D4AF37] flex items-center justify-center overflow-hidden shadow-lg">
                {scanning && (
                  <div className="absolute inset-x-0 h-1 bg-[#F3D27A] animate-bio-scan" />
                )}
                <ActiveIcon className="w-11 h-11 text-[#F3D27A]" />
              </div>

              <p className="text-sm text-[#4A3F57] dark:text-[#B4A7C9] max-w-xs">
                {scanning ? t(lang, 'verifyingCrypto') : t(lang, 'biometricScanPrompt')}
              </p>

              <button
                type="button"
                disabled={scanning}
                onClick={mode === 'enroll' ? handleEnroll : handleBiometricVerify}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
              >
                <ActiveIcon className="w-4 h-4 text-[#F3D27A]" />
                <span>
                  {mode === 'enroll'
                    ? selectedModality === 'face'
                      ? lang === 'ha'
                        ? 'Saita Fuska (Face ID)'
                        : 'Register Face ID'
                      : lang === 'ha'
                        ? 'Saita Yatsa (Fingerprint)'
                        : 'Register Fingerprint'
                    : enrolledModality === 'face'
                      ? t(lang, 'useFaceId')
                      : t(lang, 'useFingerprint')}
                </span>
              </button>

              {mode === 'transaction' && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setUsePin(true);
                  }}
                  className="text-xs font-semibold text-[#581C87] dark:text-[#F3D27A] hover:underline py-2 px-3"
                >
                  {t(lang, 'usePinInstead')}
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handlePinVerify} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                  {t(lang, 'enterPinPrompt')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-lg tracking-[0.5em] text-center text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={scanning || pin.length !== 4}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] disabled:opacity-50 text-white font-semibold text-sm transition-colors"
              >
                {scanning ? t(lang, 'verifyingCrypto') : t(lang, 'verifyWithPin')}
              </button>

              {mode === 'transaction' && props.biometric?.enrolled && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setUsePin(false);
                  }}
                  className="w-full text-xs font-semibold text-[#581C87] dark:text-[#F3D27A] hover:underline py-1"
                >
                  {enrolledModality === 'face' ? t(lang, 'useFaceId') : t(lang, 'useFingerprint')}
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
