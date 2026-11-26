export interface MobileContact {
  id: string;
  name: string;
  phone: string;
  source: 'device' | 'saved' | 'recent' | 'self';
}

interface NavigatorContactResult {
  name?: string[];
  tel?: string[];
}

interface NavigatorWithContacts extends Navigator {
  contacts?: {
    select: (
      properties: Array<'name' | 'tel' | 'email'>,
      options?: { multiple?: boolean }
    ) => Promise<NavigatorContactResult[]>;
  };
}

const STORAGE_KEY = 'angon_saved_contacts';

export function normalizeNigerianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length >= 13) {
    return '0' + digits.slice(3, 13);
  }
  if (digits.length === 10 && /^[789]/.test(digits)) {
    return '0' + digits;
  }
  return digits.slice(0, 11);
}

export function isContactPickerSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithContacts;
  return Boolean(nav.contacts && typeof nav.contacts.select === 'function');
}

export function loadSavedContacts(): MobileContact[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MobileContact =>
        Boolean(item && typeof item.phone === 'string' && typeof item.name === 'string')
    );
  } catch {
    return [];
  }
}

export function persistSavedContacts(list: MobileContact[]): MobileContact[] {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
  return list;
}

export function upsertSavedContacts(incoming: MobileContact[]): MobileContact[] {
  const existing = loadSavedContacts();
  const byPhone = new Map<string, MobileContact>();

  for (const item of existing) {
    byPhone.set(item.phone, item);
  }
  for (const item of incoming) {
    const cleanPhone = normalizeNigerianPhone(item.phone);
    if (!cleanPhone) continue;
    byPhone.set(cleanPhone, {
      ...item,
      phone: cleanPhone,
    });
  }

  return persistSavedContacts(Array.from(byPhone.values()));
}

export function removeSavedContact(phone: string): MobileContact[] {
  const clean = normalizeNigerianPhone(phone);
  const filtered = loadSavedContacts().filter((c) => c.phone !== clean);
  return persistSavedContacts(filtered);
}

export async function pickDeviceContacts(): Promise<MobileContact[]> {
  const nav = navigator as NavigatorWithContacts;
  if (!nav.contacts || typeof nav.contacts.select !== 'function') {
    throw new Error('UNSUPPORTED');
  }

  const results = await nav.contacts.select(['name', 'tel'], { multiple: true });
  const extracted: MobileContact[] = [];

  for (const entry of results) {
    const contactName = (entry.name?.[0] || '').trim() || 'Mobile Contact';
    const tels = entry.tel || [];
    for (const rawTel of tels) {
      const normalized = normalizeNigerianPhone(rawTel);
      if (normalized.length >= 10) {
        extracted.push({
          id: `dev_${normalized}`,
          name: contactName,
          phone: normalized,
          source: 'device',
        });
      }
    }
  }

  if (extracted.length > 0) {
    upsertSavedContacts(extracted);
  }

  return extracted;
}
