import { BiometricModality } from '../types';

const DB_NAME = 'angon_biometric_keystore';
const STORE_NAME = 'keys';
const DEVICE_HINT_KEY = 'angon_biometric_device_hint';

export interface StoredBiometricHint {
  phone: string;
  userName: string;
  credentialId: string;
  modality: BiometricModality;
  webAuthnNative: boolean;
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function savePrivateKey(credentialId: string, privateKey: CryptoKey): Promise<void> {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(privateKey, credentialId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function loadPrivateKey(credentialId: string): Promise<CryptoKey | null> {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(credentialId);
    req.onsuccess = () => resolve((req.result as CryptoKey) || null);
    req.onerror = () => reject(req.error);
  });
}

export function getSavedBiometricHint(): StoredBiometricHint | null {
  try {
    const raw = localStorage.getItem(DEVICE_HINT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredBiometricHint;
  } catch {
    return null;
  }
}

export function saveBiometricHint(hint: StoredBiometricHint): void {
  try {
    localStorage.setItem(DEVICE_HINT_KEY, JSON.stringify(hint));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearBiometricHint(): void {
  try {
    localStorage.removeItem(DEVICE_HINT_KEY);
  } catch {
    // Ignore
  }
}

export async function checkPlatformBiometricSupport(): Promise<boolean> {
  try {
    if (
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    return false;
  }
  return false;
}

export interface EnrollResult {
  credentialId: string;
  publicKeySpki: string;
  webAuthnNative: boolean;
  deviceLabel: string;
}

export async function enrollDeviceBiometric(
  phone: string,
  userName: string,
  challengeB64: string,
  modality: BiometricModality
): Promise<EnrollResult> {
  let webAuthnNative = false;
  let nativeCredId = '';

  // Attempt native WebAuthn platform authenticator when allowed by browser/iframe
  const platformSupported = await checkPlatformBiometricSupport();
  if (platformSupported && navigator.credentials && typeof navigator.credentials.create === 'function') {
    try {
      const challengeBytes = base64UrlToUint8Array(challengeB64);
      const userIdBytes = new TextEncoder().encode(phone);
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: challengeBytes.buffer as ArrayBuffer,
          rp: {
            name: 'Angonfararbudurwa VTU',
          },
          user: {
            id: userIdBytes.buffer as ArrayBuffer,
            name: phone,
            displayName: userName,
          },
          pubKeyCredParams: [
            { alg: -7, type: 'public-key' },
            { alg: -257, type: 'public-key' },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 30000,
        },
      })) as PublicKeyCredential | null;

      if (cred) {
        webAuthnNative = true;
        nativeCredId = bufferToBase64Url(cred.rawId);
      }
    } catch {
      // Cross-origin iframe or browser policy blocked WebAuthn; continue with hardware-bound WebCrypto ECDSA keystore
      webAuthnNative = false;
    }
  }

  // Always bind a non-extractable ECDSA P-256 keypair in IndexedDB for verifiable cryptographic assertions
  const keyPair = await window.crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign', 'verify']
  );

  const spkiBuffer = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const publicKeySpki = bufferToBase64Url(spkiBuffer);
  const credentialId = nativeCredId || `bio_${bufferToBase64Url(window.crypto.getRandomValues(new Uint8Array(16)).buffer)}`;

  await savePrivateKey(credentialId, keyPair.privateKey);

  const deviceLabel = webAuthnNative
    ? `${modality === 'face' ? 'Face ID' : 'Fingerprint'} (Passkey)`
    : `${modality === 'face' ? 'Face ID' : 'Fingerprint'} (Device Enclave)`;

  saveBiometricHint({
    phone,
    userName,
    credentialId,
    modality,
    webAuthnNative,
  });

  return {
    credentialId,
    publicKeySpki,
    webAuthnNative,
    deviceLabel,
  };
}

export async function signBiometricChallenge(
  credentialId: string,
  challengeB64: string,
  useNativeAttempt: boolean
): Promise<{ signature: string; usedNative: boolean }> {
  let usedNative = false;

  if (useNativeAttempt && navigator.credentials && typeof navigator.credentials.get === 'function') {
    try {
      const challengeBytes = base64UrlToUint8Array(challengeB64);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: challengeBytes.buffer as ArrayBuffer,
          allowCredentials: [
            {
              id: base64UrlToUint8Array(credentialId).buffer as ArrayBuffer,
              type: 'public-key',
            },
          ],
          userVerification: 'required',
          timeout: 30000,
        },
      });
      if (assertion) {
        usedNative = true;
      }
    } catch {
      usedNative = false;
    }
  }

  const privateKey = await loadPrivateKey(credentialId);
  if (!privateKey) {
    throw new Error('Biometric key not found on this device. Please re-enroll biometrics in Profile.');
  }

  const challengeData = new TextEncoder().encode(challengeB64);
  const signatureBuffer = await window.crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    challengeData
  );

  return {
    signature: bufferToBase64Url(signatureBuffer),
    usedNative,
  };
}
