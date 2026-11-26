import React, { useMemo, useState } from 'react';
import { BookUser, Plus, Search, Trash2, UserCheck, X } from 'lucide-react';
import { Language, TransactionRecord } from '../types';
import { t } from '../i18n/translations';
import { detectNetworkFromPhone, NetworkEmblem } from './NetworkBadge';
import {
  isContactPickerSupported,
  loadSavedContacts,
  MobileContact,
  normalizeNigerianPhone,
  pickDeviceContacts,
  removeSavedContact,
  upsertSavedContacts,
} from '../services/contacts';

interface QuickSelectContactModalProps {
  lang: Language;
  userName: string;
  userPhone: string;
  transactions: TransactionRecord[];
  onSelectPhone: (phone: string) => void;
  onClose: () => void;
}

export function QuickSelectContactModal({
  lang,
  userName,
  userPhone,
  transactions,
  onSelectPhone,
  onClose,
}: QuickSelectContactModalProps) {
  const [savedContacts, setSavedContacts] = useState<MobileContact[]>(() => loadSavedContacts());
  const [search, setSearch] = useState('');
  const [fetchingDevice, setFetchingDevice] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const pickerSupported = isContactPickerSupported();

  const mergedContacts = useMemo(() => {
    const byPhone = new Map<string, MobileContact>();

    // 1. User's own line
    const cleanSelf = normalizeNigerianPhone(userPhone);
    if (cleanSelf) {
      byPhone.set(cleanSelf, {
        id: `self_${cleanSelf}`,
        name: userName || t(lang, 'myNumberLabel'),
        phone: cleanSelf,
        source: 'self',
      });
    }

    // 2. Saved & phonebook-fetched contacts
    for (const c of savedContacts) {
      const clean = normalizeNigerianPhone(c.phone);
      if (!clean) continue;
      if (!byPhone.has(clean)) {
        byPhone.set(clean, { ...c, phone: clean });
      }
    }

    // 3. Recent recipients from past data/airtime/exam purchases
    for (const tx of transactions) {
      if (tx.type === 'data' || tx.type === 'airtime' || tx.type === 'exam') {
        const clean = normalizeNigerianPhone(tx.recipient);
        if (/^0[789][01]\d{8}$/.test(clean) && !byPhone.has(clean)) {
          byPhone.set(clean, {
            id: `rec_${clean}`,
            name: tx.title,
            phone: clean,
            source: 'recent',
          });
        }
      }
    }

    return Array.from(byPhone.values());
  }, [savedContacts, transactions, userName, userPhone, lang]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mergedContacts;
    return mergedContacts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
  }, [mergedContacts, search]);

  async function handleFetchMobileContacts() {
    setInfoMessage('');
    if (!pickerSupported) {
      setShowAddForm(true);
      setInfoMessage(t(lang, 'contactsPickerUnsupported'));
      return;
    }

    setFetchingDevice(true);
    try {
      const picked = await pickDeviceContacts();
      setSavedContacts(loadSavedContacts());
      if (picked.length === 1) {
        onSelectPhone(picked[0].phone);
        onClose();
      } else if (picked.length === 0) {
        setInfoMessage(
          lang === 'ha'
            ? 'Ba a zabi wata lamba daga waya ba.'
            : 'No phone number was selected from your contacts.'
        );
      }
    } catch {
      setShowAddForm(true);
      setInfoMessage(t(lang, 'contactsPickerUnsupported'));
    } finally {
      setFetchingDevice(false);
    }
  }

  function handleSaveManualContact(e: React.FormEvent) {
    e.preventDefault();
    setInfoMessage('');
    const cleanPhone = normalizeNigerianPhone(newPhone);
    if (!/^0[789][01]\d{8}$/.test(cleanPhone)) {
      setInfoMessage(
        lang === 'ha'
          ? 'Shigar da sahihiyar lambar waya mai lamba 11.'
          : 'Enter a valid 11-digit Nigerian phone number.'
      );
      return;
    }
    const displayName = newName.trim() || cleanPhone;
    const updated = upsertSavedContacts([
      {
        id: `sav_${cleanPhone}`,
        name: displayName,
        phone: cleanPhone,
        source: 'saved',
      },
    ]);
    setSavedContacts(updated);
    setNewName('');
    setNewPhone('');
    setShowAddForm(false);
  }

  function handleDeleteContact(phone: string) {
    const updated = removeSavedContact(phone);
    setSavedContacts(updated);
  }

  function sourceLabel(source: MobileContact['source']): string {
    if (source === 'self') return t(lang, 'myNumberLabel');
    if (source === 'device') return t(lang, 'deviceContactLabel');
    if (source === 'recent') return t(lang, 'recentRecipientLabel');
    return t(lang, 'savedContactLabel');
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#191127] border border-[#E6DDF2] dark:border-[#2E2144] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#F1ECF8] dark:border-[#2E2144] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] flex items-center justify-center shrink-0">
              <BookUser className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
              {t(lang, 'quickSelectTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#6B5F7A] dark:text-[#B4A7C9] hover:bg-[#FAF8FC] dark:hover:bg-[#231836] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions: Fetch Mobile Contacts + Add Contact Toggle */}
        <div className="p-5 pb-3 space-y-3 border-b border-[#F1ECF8] dark:border-[#2E2144]">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={fetchingDevice}
              onClick={handleFetchMobileContacts}
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <BookUser className="w-4 h-4 text-[#F3D27A] shrink-0" />
              <span>
                {fetchingDevice ? t(lang, 'fetchingContacts') : t(lang, 'fetchMobileContacts')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CEE8] dark:border-[#362752] text-[#3B0764] dark:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'addContactLabel')}</span>
            </button>
          </div>

          {infoMessage && (
            <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] leading-relaxed">
              {infoMessage}
            </p>
          )}

          {showAddForm && (
            <form
              onSubmit={handleSaveManualContact}
              className="p-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#130C20] border border-[#E6DDF2] dark:border-[#2E2144] space-y-2.5"
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t(lang, 'contactNamePlaceholder')}
                className="w-full min-h-[42px] px-3.5 rounded-lg border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#191127] text-xs text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
              />
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="08031234567"
                  className="flex-1 min-h-[42px] px-3.5 rounded-lg border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#191127] font-mono text-xs text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-lg bg-[#CA8A04] hover:bg-[#A16207] dark:bg-[#D4AF37] dark:hover:bg-[#CA8A04] text-white dark:text-[#1A1025] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {t(lang, 'saveContactBtn')}
                </button>
              </div>
            </form>
          )}

          {/* Search input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchContactsPlaceholder')}
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-[#FAF8FC] dark:bg-[#130C20] text-xs text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
            />
          </div>
        </div>

        {/* Contact List */}
        <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
          {filteredContacts.length === 0 ? (
            <p className="py-10 text-xs text-[#6B5F7A] dark:text-[#B4A7C9] text-center leading-relaxed">
              {t(lang, 'noContactsFound')}
            </p>
          ) : (
            filteredContacts.map((contact) => {
              const net = detectNetworkFromPhone(contact.phone);
              const canDelete = contact.source === 'device' || contact.source === 'saved';
              return (
                <div key={contact.id} className="py-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPhone(contact.phone);
                      onClose();
                    }}
                    className="flex-1 min-h-[56px] px-2 py-1.5 rounded-xl hover:bg-[#FAF5FF] dark:hover:bg-[#231836] flex items-center gap-3 text-left transition-colors min-w-0"
                  >
                    {net ? (
                      <NetworkEmblem network={net} size="sm" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#FAF5FF] dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA] truncate">
                        {contact.name}
                      </div>
                      <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] flex items-center gap-1.5 tabular-nums">
                        <span className="font-mono font-semibold text-[#3B0764] dark:text-[#F3D27A]">
                          {contact.phone}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{sourceLabel(contact.source)}</span>
                      </div>
                    </div>
                  </button>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(contact.phone)}
                      aria-label={`Remove ${contact.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
