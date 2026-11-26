import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellPlus,
  BellRing,
  BookUser,
  CheckCircle2,
  GraduationCap,
  Phone,
  Smartphone,
  Trash2,
  Tv,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  CablePlan,
  CableProviderId,
  DataCategory,
  DataPlan,
  ElectricityDiscoId,
  ExamBoardId,
  ExamProduct,
  Language,
  NetworkId,
  PendingPurchasePayload,
  PriceAlert,
  ServiceTab,
  TransactionRecord,
  VtuProviderName,
} from '../types';
import { t } from '../i18n/translations';
import { detectNetworkFromPhone, NetworkEmblem } from './NetworkBadge';
import { QuickSelectContactModal } from './QuickSelectContactModal';

interface ServicesViewProps {
  lang: Language;
  token: string;
  userName: string;
  userPhone: string;
  initialTab: ServiceTab;
  dataPlans: DataPlan[];
  cablePlans: CablePlan[];
  examProducts: ExamProduct[];
  airtimeDiscountPct: Record<NetworkId, number>;
  electricityFee: number;
  cableFee: number;
  activeProvider: VtuProviderName;
  priceAlerts: PriceAlert[];
  transactions: TransactionRecord[];
  onPriceAlertsChanged: () => void;
  onShowToast: (title: string, msg: string) => void;
  onInitiatePurchase: (payload: PendingPurchasePayload) => void;
}

const NETWORKS: NetworkId[] = ['MTN', 'AIRTEL', 'GLO', '9MOBILE'];
const CATEGORIES: DataCategory[] = ['SME', 'Gifting', 'Direct', 'CG', 'TalkMore'];
const CABLE_PROVIDERS: CableProviderId[] = ['DSTV', 'GOTV', 'STARTIMES'];
const DISCOS: Array<{ id: ElectricityDiscoId; label: string }> = [
  { id: 'KEDCO', label: 'KEDCO (Kano)' },
  { id: 'KAEDCO', label: 'KAEDCO (Kaduna)' },
  { id: 'AEDC', label: 'AEDC (Abuja)' },
  { id: 'JED', label: 'JED (Jos)' },
  { id: 'IKEDC', label: 'IKEDC (Ikeja)' },
  { id: 'EKEDC', label: 'EKEDC (Eko)' },
];

export function ServicesView({
  lang,
  token,
  userName,
  userPhone,
  initialTab,
  dataPlans,
  cablePlans,
  examProducts,
  airtimeDiscountPct,
  electricityFee,
  cableFee,
  activeProvider,
  priceAlerts,
  transactions,
  onPriceAlertsChanged,
  onShowToast,
  onInitiatePurchase,
}: ServicesViewProps) {
  const [activeTab, setActiveTab] = useState<ServiceTab>(initialTab);
  const [quickSelectTarget, setQuickSelectTarget] = useState<'data' | 'airtime' | 'exam' | null>(null);

  // Data state
  const [dataNetwork, setDataNetwork] = useState<NetworkId>('MTN');
  const [dataCategory, setDataCategory] = useState<DataCategory | 'ALL'>('ALL');
  const [dataPhone, setDataPhone] = useState(userPhone);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [alertModalPlan, setAlertModalPlan] = useState<DataPlan | null>(null);
  const [targetPriceInput, setTargetPriceInput] = useState<string>('');
  const [savingAlert, setSavingAlert] = useState(false);

  // Airtime state
  const [airtimeNetwork, setAirtimeNetwork] = useState<NetworkId>('MTN');
  const [airtimePhone, setAirtimePhone] = useState(userPhone);
  const [airtimeAmount, setAirtimeAmount] = useState<string>('500');

  // Cable state
  const [cableProvider, setCableProvider] = useState<CableProviderId>('DSTV');
  const [smartcard, setSmartcard] = useState('');
  const [cableCustomer, setCableCustomer] = useState('');
  const [selectedCableId, setSelectedCableId] = useState('');
  const [verifyingCable, setVerifyingCable] = useState(false);

  // Electricity state
  const [disco, setDisco] = useState<ElectricityDiscoId>('KEDCO');
  const [meterType, setMeterType] = useState<'prepaid' | 'postpaid'>('prepaid');
  const [meterNumber, setMeterNumber] = useState('');
  const [meterCustomer, setMeterCustomer] = useState('');
  const [meterAddress, setMeterAddress] = useState('');
  const [elecAmount, setElecAmount] = useState('3000');
  const [verifyingMeter, setVerifyingMeter] = useState(false);

  // Exam state
  const [examBoard, setExamBoard] = useState<ExamBoardId>('WAEC');
  const [examQty, setExamQty] = useState(1);
  const [examPhone, setExamPhone] = useState(userPhone);

  const [formError, setFormError] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
    setFormError('');
  }, [initialTab]);

  // Auto-detect Nigerian network when typing phone
  function handleDataPhoneChange(val: string) {
    setDataPhone(val);
    const detected = detectNetworkFromPhone(val);
    if (detected) setDataNetwork(detected);
  }

  function handleAirtimePhoneChange(val: string) {
    setAirtimePhone(val);
    const detected = detectNetworkFromPhone(val);
    if (detected) setAirtimeNetwork(detected);
  }

  const filteredDataPlans = dataPlans.filter(
    (p) => p.network === dataNetwork && (dataCategory === 'ALL' || p.category === dataCategory)
  );
  const selectedDataPlan = dataPlans.find((p) => p.id === selectedPlanId) || filteredDataPlans[0];

  const filteredCablePlans = cablePlans.filter((c) => c.provider === cableProvider);
  const selectedCablePlan =
    cablePlans.find((c) => c.id === selectedCableId) || filteredCablePlans[0];

  const selectedExam = examProducts.find((e) => e.id === examBoard) || examProducts[0];

  async function verifyCustomer(service: 'cable' | 'electricity') {
    setFormError('');
    if (service === 'cable') {
      setVerifyingCable(true);
      setCableCustomer('');
      try {
        const res = await fetch('/api/vtu/verify-customer', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ service: 'cable', number: smartcard, provider: cableProvider }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setCableCustomer(data.customerName);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Verification failed');
      } finally {
        setVerifyingCable(false);
      }
    } else {
      setVerifyingMeter(true);
      setMeterCustomer('');
      setMeterAddress('');
      try {
        const res = await fetch('/api/vtu/verify-customer', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ service: 'electricity', number: meterNumber, provider: disco }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setMeterCustomer(data.customerName);
        setMeterAddress(data.address);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Verification failed');
      } finally {
        setVerifyingMeter(false);
      }
    }
  }

  function openAlertModal(plan: DataPlan) {
    const existing = priceAlerts.find((a) => a.planId === plan.id);
    setAlertModalPlan(plan);
    setTargetPriceInput(
      existing ? String(existing.targetPrice) : String(Math.max(50, Math.round(plan.price * 0.9)))
    );
    setFormError('');
  }

  async function handleSavePriceAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!alertModalPlan) return;
    const target = Number(targetPriceInput);
    if (!Number.isFinite(target) || target < 50) {
      setFormError(lang === 'ha' ? 'Mafi karancin farashi shine ₦50.' : 'Target price must be at least ₦50.');
      return;
    }
    setSavingAlert(true);
    try {
      const res = await fetch('/api/price-alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planId: alertModalPlan.id, targetPrice: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save alert');
      setAlertModalPlan(null);
      onPriceAlertsChanged();
      onShowToast(
        t(lang, 'priceAlertsTitle'),
        lang === 'ha'
          ? `Za a sanar da kai idan ${alertModalPlan.name} ya sauko kasa da ₦${target.toLocaleString()}.`
          : `We will notify you when ${alertModalPlan.name} drops below ₦${target.toLocaleString()}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save alert');
    } finally {
      setSavingAlert(false);
    }
  }

  async function handleDeletePriceAlert(alertId: string) {
    const res = await fetch(`/api/price-alerts/${alertId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onPriceAlertsChanged();
    }
  }

  function submitDataOrder(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!selectedDataPlan) return;
    if (!/^0[789][01]\d{8}$/.test(dataPhone.replace(/\D/g, ''))) {
      setFormError(lang === 'ha' ? 'Shigar da sahihiyar lambar waya (11).' : 'Enter a valid 11-digit Nigerian phone number.');
      return;
    }
    onInitiatePurchase({
      type: 'data',
      title: selectedDataPlan.name,
      recipient: dataPhone.replace(/\D/g, ''),
      amount: selectedDataPlan.price,
      discountSaved: 0,
      networkOrProvider: selectedDataPlan.network,
      planId: selectedDataPlan.id,
    });
  }

  function submitAirtimeOrder(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const face = Number(airtimeAmount);
    if (!Number.isFinite(face) || face < 50 || face > 50000) {
      setFormError(lang === 'ha' ? 'Adadin katin waya dole ya kasance tsakanin ₦50 da ₦50,000.' : 'Airtime must be between ₦50 and ₦50,000.');
      return;
    }
    if (!/^0[789][01]\d{8}$/.test(airtimePhone.replace(/\D/g, ''))) {
      setFormError(lang === 'ha' ? 'Shigar da sahihiyar lambar waya.' : 'Enter a valid 11-digit phone number.');
      return;
    }
    const pct = airtimeDiscountPct[airtimeNetwork] || 2.5;
    const saved = Number(((face * pct) / 100).toFixed(2));
    const payable = Number((face - saved).toFixed(2));
    onInitiatePurchase({
      type: 'airtime',
      title: `${airtimeNetwork} ₦${face.toLocaleString()} Airtime`,
      recipient: airtimePhone.replace(/\D/g, ''),
      amount: payable,
      discountSaved: saved,
      networkOrProvider: airtimeNetwork,
    });
  }

  function submitCableOrder(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!selectedCablePlan) return;
    if (smartcard.trim().length < 8) {
      setFormError(lang === 'ha' ? 'Shigar da lambar Smartcard / IUC.' : 'Enter a valid Smartcard / IUC number.');
      return;
    }
    onInitiatePurchase({
      type: 'cable',
      title: `${selectedCablePlan.name} Renewal`,
      recipient: smartcard.trim(),
      amount: selectedCablePlan.price + cableFee,
      discountSaved: 0,
      networkOrProvider: cableProvider,
      planId: selectedCablePlan.id,
      customerName: cableCustomer || undefined,
    });
  }

  function submitElectricityOrder(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const amt = Number(elecAmount);
    if (meterNumber.trim().length < 8) {
      setFormError(lang === 'ha' ? 'Shigar da sahihiyar lambar mita.' : 'Enter a valid meter number.');
      return;
    }
    if (!Number.isFinite(amt) || amt < 500) {
      setFormError(lang === 'ha' ? 'Mafi karancin kudin wuta shine ₦500.' : 'Minimum electricity purchase is ₦500.');
      return;
    }
    onInitiatePurchase({
      type: 'electricity',
      title: `${disco} ${meterType === 'prepaid' ? 'Prepaid' : 'Postpaid'} Token`,
      recipient: meterNumber.trim(),
      amount: amt + electricityFee,
      discountSaved: 0,
      networkOrProvider: disco,
      meterType,
      customerName: meterCustomer || undefined,
    });
  }

  function submitExamOrder(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!selectedExam) return;
    onInitiatePurchase({
      type: 'exam',
      title: `${selectedExam.id} e-PIN (x${examQty})`,
      recipient: examPhone.replace(/\D/g, '') || userPhone,
      amount: selectedExam.price * examQty,
      discountSaved: 0,
      networkOrProvider: selectedExam.id,
      planId: selectedExam.id,
      quantity: examQty,
    });
  }

  const tabs: Array<{ id: ServiceTab; label: string; icon: React.ReactNode }> = [
    { id: 'data', label: t(lang, 'buyData'), icon: <Wifi className="w-4 h-4" /> },
    { id: 'airtime', label: t(lang, 'buyAirtime'), icon: <Smartphone className="w-4 h-4" /> },
    { id: 'cable', label: t(lang, 'cableTv'), icon: <Tv className="w-4 h-4" /> },
    { id: 'electricity', label: t(lang, 'electricity'), icon: <Zap className="w-4 h-4" /> },
    { id: 'exam', label: t(lang, 'examPins'), icon: <GraduationCap className="w-4 h-4" /> },
  ];

  const airtimeFaceNum = Number(airtimeAmount) || 0;
  const airtimePct = airtimeDiscountPct[airtimeNetwork] || 2.5;
  const airtimeDiscountAmt = Number(((airtimeFaceNum * airtimePct) / 100).toFixed(2));
  const airtimePayable = Math.max(0, airtimeFaceNum - airtimeDiscountAmt);

  return (
    <div className="space-y-6">
      {/* Service Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setFormError('');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 border ${
              activeTab === tab.id
                ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                : 'bg-white dark:bg-[#191127] text-[#4A3F57] dark:text-[#B4A7C9] border-[#E6DDF2] dark:border-[#2E2144] hover:bg-[#FAF5FF] dark:hover:bg-[#231836]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F1ECF8] dark:border-[#2E2144]">
          <h2 className="font-display font-bold text-xl text-[#1A1025] dark:text-[#F5F2FA]">
            {tabs.find((x) => x.id === activeTab)?.label}
          </h2>
          <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
            {lang === 'ha' ? 'Hanyar VTU:' : 'VTU Gateway:'} {activeProvider}
          </span>
        </div>

        {formError && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* 1. BUY DATA */}
        {activeTab === 'data' && (
          <form onSubmit={submitDataOrder} className="space-y-6">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'recipientPhone')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Phone className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={dataPhone}
                    onChange={(e) => handleDataPhoneChange(e.target.value)}
                    placeholder="08031234567"
                    className="w-full min-h-[48px] pl-10 pr-24 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => handleDataPhoneChange(userPhone)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-[#FAF5FF] dark:bg-[#231836] text-[#581C87] dark:text-[#F3D27A] text-xs font-semibold hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] transition-colors"
                  >
                    {t(lang, 'myNumberLabel')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickSelectTarget('data')}
                  className="min-h-[48px] px-4 rounded-xl border border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] text-[#3B0764] dark:text-[#F3D27A] text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <BookUser className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'quickSelect')}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'selectNetwork')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {NETWORKS.map((net) => (
                  <button
                    key={net}
                    type="button"
                    onClick={() => {
                      setDataNetwork(net);
                      setSelectedPlanId('');
                    }}
                    className={`min-h-[54px] px-3 py-2.5 rounded-xl border flex items-center gap-3 transition-colors ${
                      dataNetwork === net
                        ? 'border-[#3B0764] dark:border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#271842] ring-1 ring-[#3B0764] dark:ring-[#D4AF37]'
                        : 'border-[#E6DDF2] dark:border-[#2E2144] bg-white dark:bg-[#130C20] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                    }`}
                  >
                    <NetworkEmblem network={net} size="sm" />
                    <span className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA]">{net}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                  {t(lang, 'selectCategory')}
                </label>
                <div className="flex items-center gap-1 p-1 bg-[#F4F0FA] dark:bg-[#130C20] rounded-lg overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setDataCategory('ALL')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                      dataCategory === 'ALL'
                        ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                        : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                    }`}
                  >
                    All
                  </button>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setDataCategory(cat);
                        if (cat === 'TalkMore') {
                          setDataNetwork('AIRTEL');
                          setSelectedPlanId('');
                        }
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        dataCategory === cat
                          ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                          : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {filteredDataPlans.map((plan) => {
                  const active = (selectedDataPlan?.id || '') === plan.id;
                  const existingAlert = priceAlerts.find((a) => a.planId === plan.id);
                  return (
                    <div
                      key={plan.id}
                      className={`relative rounded-xl border transition-colors flex items-stretch ${
                        active
                          ? 'border-[#3B0764] dark:border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#271842] ring-1 ring-[#3B0764] dark:ring-[#D4AF37]'
                          : 'border-[#E6DDF2] dark:border-[#2E2144] bg-white dark:bg-[#130C20] hover:border-[#C4B5DC] dark:hover:border-[#4A356E]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPlanId(plan.id)}
                        className="flex-1 p-4 text-left flex flex-col justify-between gap-2 min-w-0"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display font-bold text-lg text-[#1A1025] dark:text-[#F5F2FA]">
                            {plan.size}
                          </span>
                          <span className="font-mono font-bold text-base text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                            ₦{plan.price.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">
                          <span>{plan.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{plan.validity}</span>
                          {existingAlert && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#CA8A04] dark:text-[#F3D27A] font-semibold tabular-nums">
                                &lt; ₦{existingAlert.targetPrice.toLocaleString()}
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => openAlertModal(plan)}
                        title={t(lang, 'setPriceAlert')}
                        aria-label={`${t(lang, 'setPriceAlert')} ${plan.name}`}
                        className={`min-w-[44px] px-2.5 flex items-center justify-center border-l border-[#F1ECF8] dark:border-[#2E2144] rounded-r-xl transition-colors ${
                          existingAlert
                            ? 'text-[#CA8A04] dark:text-[#F3D27A] hover:bg-[#FEF9C3]/40 dark:hover:bg-[#D4AF37]/15'
                            : 'text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-[#3B0764] dark:hover:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836]'
                        }`}
                      >
                        {existingAlert ? <BellRing className="w-4 h-4" /> : <BellPlus className="w-4 h-4" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="submit"
                disabled={!selectedDataPlan}
                className="flex-1 min-h-[50px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
              >
                {t(lang, 'proceedToPay')} · ₦{(selectedDataPlan?.price || 0).toLocaleString()}
              </button>

              {selectedDataPlan && (
                <button
                  type="button"
                  onClick={() => openAlertModal(selectedDataPlan)}
                  className="min-h-[50px] px-5 py-3 rounded-xl border border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] text-[#3B0764] dark:text-[#F3D27A] font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <BellPlus className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'setPriceAlert')}</span>
                </button>
              )}
            </div>
          </form>
        )}

        {/* 2. BUY AIRTIME */}
        {activeTab === 'airtime' && (
          <form onSubmit={submitAirtimeOrder} className="space-y-6">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'selectNetwork')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {NETWORKS.map((net) => (
                  <button
                    key={net}
                    type="button"
                    onClick={() => setAirtimeNetwork(net)}
                    className={`min-h-[54px] px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                      airtimeNetwork === net
                        ? 'border-[#3B0764] dark:border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#271842] ring-1 ring-[#3B0764] dark:ring-[#D4AF37]'
                        : 'border-[#E6DDF2] dark:border-[#2E2144] bg-white dark:bg-[#130C20] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <NetworkEmblem network={net} size="sm" />
                      <span className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA]">{net}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400 tabular-nums">
                      -{airtimeDiscountPct[net]}%
                    </span>
                  </button>
                ))}
              </div>

              {airtimeNetwork === 'AIRTEL' && (
                <div className="p-3.5 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#3B0764] dark:text-[#F5F2FA]">
                    <span className="font-semibold">Airtel TalkMore</span>
                    {' · '}
                    <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">
                      {lang === 'ha'
                        ? 'Karin kudin kira da data mai yawa'
                        : 'Get 3x–4x voice bonus + data bundle'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('data');
                      setDataNetwork('AIRTEL');
                      setDataCategory('TalkMore');
                      setSelectedPlanId('');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-[#3B0764] dark:bg-[#6B21A8] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    {lang === 'ha' ? 'Duba TalkMore' : 'Browse TalkMore'}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'recipientPhone')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Phone className="w-4 h-4 text-[#6B5F7A] dark:text-[#B4A7C9] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={airtimePhone}
                    onChange={(e) => handleAirtimePhoneChange(e.target.value)}
                    placeholder="08031234567"
                    className="w-full min-h-[48px] pl-10 pr-24 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] placeholder:text-[#6B5F7A] dark:placeholder:text-[#84759B] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAirtimePhoneChange(userPhone)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-[#FAF5FF] dark:bg-[#231836] text-[#581C87] dark:text-[#F3D27A] text-xs font-semibold hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] transition-colors"
                  >
                    {t(lang, 'myNumberLabel')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickSelectTarget('airtime')}
                  className="min-h-[48px] px-4 rounded-xl border border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] text-[#3B0764] dark:text-[#F3D27A] text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <BookUser className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
                  <span>{t(lang, 'quickSelect')}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'amountLabel')}
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[100, 200, 500, 1000, 2000, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAirtimeAmount(String(amt))}
                    className={`min-h-[44px] rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors ${
                      Number(airtimeAmount) === amt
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
                min={50}
                max={50000}
                value={airtimeAmount}
                onChange={(e) => setAirtimeAmount(e.target.value)}
                placeholder={t(lang, 'enterAmount')}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
              />
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8FC] dark:bg-[#130C20] border border-[#ECE6F5] dark:border-[#2E2144] flex items-center justify-between text-sm">
              <div className="text-[#4A3F57] dark:text-[#B4A7C9]">
                <span>{t(lang, 'discountSaved')}: </span>
                <span className="font-mono font-semibold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  ₦{airtimeDiscountAmt.toLocaleString('en-NG', { minimumFractionDigits: 2 })} ({airtimePct}%)
                </span>
              </div>
              <div className="font-mono font-bold text-lg text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                ₦{airtimePayable.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {t(lang, 'proceedToPay')} · ₦{airtimePayable.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
            </button>
          </form>
        )}

        {/* 3. CABLE TV */}
        {activeTab === 'cable' && (
          <form onSubmit={submitCableOrder} className="space-y-6">
            <div className="grid grid-cols-3 gap-3">
              {CABLE_PROVIDERS.map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => {
                    setCableProvider(prov);
                    setSelectedCableId('');
                    setCableCustomer('');
                  }}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border font-display font-bold text-sm transition-colors ${
                    cableProvider === prov
                      ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                      : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E6DDF2] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                  }`}
                >
                  {prov}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'smartcardNumber')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={smartcard}
                  onChange={(e) => setSmartcard(e.target.value.replace(/\D/g, ''))}
                  placeholder="7029184712"
                  className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                />
                <button
                  type="button"
                  disabled={verifyingCable || smartcard.length < 8}
                  onClick={() => verifyCustomer('cable')}
                  className="min-h-[48px] px-4 rounded-xl border border-[#3B0764] dark:border-[#D4AF37]/70 text-[#3B0764] dark:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] disabled:opacity-50 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {verifyingCable ? '...' : t(lang, 'verifyDecoder')}
                </button>
              </div>
              {cableCustomer && (
                <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D] dark:text-emerald-400 pt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{cableCustomer}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredCablePlans.map((plan) => {
                const active = (selectedCablePlan?.id || '') === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedCableId(plan.id)}
                    className={`p-4 rounded-xl border text-left transition-colors flex items-center justify-between ${
                      active
                        ? 'border-[#3B0764] dark:border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#271842] ring-1 ring-[#3B0764] dark:ring-[#D4AF37]'
                        : 'border-[#E6DDF2] dark:border-[#2E2144] bg-white dark:bg-[#130C20] hover:border-[#C4B5DC] dark:hover:border-[#4A356E]'
                    }`}
                  >
                    <span className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA]">{plan.name}</span>
                    <span className="font-mono font-bold text-sm text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                      ₦{plan.price.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={!selectedCablePlan}
              className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {t(lang, 'proceedToPay')} · ₦{((selectedCablePlan?.price || 0) + cableFee).toLocaleString()}
            </button>
          </form>
        )}

        {/* 4. ELECTRICITY */}
        {activeTab === 'electricity' && (
          <form onSubmit={submitElectricityOrder} className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {DISCOS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDisco(d.id);
                    setMeterCustomer('');
                  }}
                  className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors ${
                    disco === d.id
                      ? 'bg-[#3B0764] dark:bg-[#6B21A8] text-white border-[#3B0764] dark:border-[#D4AF37]'
                      : 'bg-white dark:bg-[#130C20] text-[#1A1025] dark:text-[#F5F2FA] border-[#E6DDF2] dark:border-[#2E2144] hover:bg-[#FAF8FC] dark:hover:bg-[#231836]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 p-1 bg-[#F4F0FA] dark:bg-[#130C20] rounded-xl max-w-xs">
              <button
                type="button"
                onClick={() => setMeterType('prepaid')}
                className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  meterType === 'prepaid'
                    ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                    : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                }`}
              >
                {t(lang, 'prepaid')}
              </button>
              <button
                type="button"
                onClick={() => setMeterType('postpaid')}
                className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  meterType === 'postpaid'
                    ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                    : 'text-[#6B5F7A] dark:text-[#B4A7C9]'
                }`}
              >
                {t(lang, 'postpaid')}
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'meterNumber')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={meterNumber}
                  onChange={(e) => setMeterNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="45091288310"
                  className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                />
                <button
                  type="button"
                  disabled={verifyingMeter || meterNumber.length < 8}
                  onClick={() => verifyCustomer('electricity')}
                  className="min-h-[48px] px-4 rounded-xl border border-[#3B0764] dark:border-[#D4AF37]/70 text-[#3B0764] dark:text-[#F3D27A] hover:bg-[#FAF5FF] dark:hover:bg-[#231836] disabled:opacity-50 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {verifyingMeter ? '...' : t(lang, 'verifyMeter')}
                </button>
              </div>
              {meterCustomer && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 space-y-0.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{meterCustomer}</span>
                  </div>
                  <div className="text-emerald-700 dark:text-emerald-400">{meterAddress}</div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                {t(lang, 'amountLabel')} (+ ₦{electricityFee} fee)
              </label>
              <input
                type="number"
                min={500}
                max={200000}
                value={elecAmount}
                onChange={(e) => setElecAmount(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {t(lang, 'proceedToPay')} · ₦{((Number(elecAmount) || 0) + electricityFee).toLocaleString()}
            </button>
          </form>
        )}

        {/* 5. EXAM PINS */}
        {activeTab === 'exam' && (
          <form onSubmit={submitExamOrder} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {examProducts.map((exam) => (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => setExamBoard(exam.id)}
                  className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 ${
                    examBoard === exam.id
                      ? 'border-[#3B0764] dark:border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#271842] ring-1 ring-[#3B0764] dark:ring-[#D4AF37]'
                      : 'border-[#E6DDF2] dark:border-[#2E2144] bg-white dark:bg-[#130C20] hover:border-[#C4B5DC] dark:hover:border-[#4A356E]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">{exam.id}</span>
                    <span className="font-mono font-bold text-sm text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                      ₦{exam.price.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{exam.description}</p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                  {t(lang, 'quantity')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={examQty}
                  onChange={(e) => setExamQty(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                  {t(lang, 'recipientPhone')}
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={examPhone}
                    onChange={(e) => setExamPhone(e.target.value)}
                    className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-sm text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setQuickSelectTarget('exam')}
                    className="min-h-[48px] px-3.5 rounded-xl border border-[#D4AF37] bg-[#FAF5FF] dark:bg-[#231836] hover:bg-[#F3E8FF] dark:hover:bg-[#2D1F46] text-[#3B0764] dark:text-[#F3D27A] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <BookUser className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
                    <span>{t(lang, 'quickSelect')}</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!selectedExam}
              className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] text-white font-semibold text-sm transition-colors"
            >
              {t(lang, 'proceedToPay')} · ₦{((selectedExam?.price || 0) * examQty).toLocaleString()}
            </button>
          </form>
        )}
      </div>

      {/* Price Drop Alerts Tracker (visible on Buy Data tab) */}
      {activeTab === 'data' && (
        <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#CA8A04] dark:text-[#F3D27A]" />
              <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                {t(lang, 'priceAlertsTitle')}
              </h3>
            </div>
            <span className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
              {priceAlerts.length} {lang === 'ha' ? 'Saiti' : 'Configured'}
            </span>
          </div>

          {priceAlerts.length === 0 ? (
            <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'noAlertsYet')}</p>
          ) : (
            <div className="divide-y divide-[#F1ECF8] dark:divide-[#2E2144]">
              {priceAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-sm text-[#1A1025] dark:text-[#F5F2FA]">{alert.planName}</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5F7A] dark:text-[#B4A7C9] tabular-nums">
                      <span>
                        {t(lang, 'currentPriceLabel')}: ₦{alert.currentPrice.toLocaleString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t(lang, 'targetLabel')}: ₦{alert.targetPrice.toLocaleString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          alert.active
                            ? 'text-[#581C87] dark:text-[#F3D27A]'
                            : 'text-[#15803D] dark:text-emerald-400'
                        }`}
                      >
                        {alert.active ? t(lang, 'alertActiveStatus') : t(lang, 'alertTriggeredStatus')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!alert.active && (
                      <button
                        type="button"
                        onClick={() => {
                          setDataNetwork(alert.network);
                          setSelectedPlanId(alert.planId);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#3B0764] dark:bg-[#6B21A8] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {lang === 'ha' ? 'Saya Yanzu' : 'Buy Now'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeletePriceAlert(alert.id)}
                      aria-label={t(lang, 'deleteAlert')}
                      className="min-h-[38px] px-3 rounded-xl border border-[#E6DDF2] dark:border-[#2E2144] hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-300 text-xs font-semibold text-[#6B5F7A] dark:text-[#B4A7C9] flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'deleteAlert')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Set Price Threshold Modal */}
      {alertModalPlan && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1025]/60 dark:bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white dark:bg-[#191127] rounded-t-3xl sm:rounded-2xl border border-[#E9E2F3] dark:border-[#2E2144] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F1ECF8] dark:border-[#2E2144]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FAF5FF] dark:bg-[#231836] border border-[#E9D5FF] dark:border-[#362752] flex items-center justify-center text-[#CA8A04] dark:text-[#F3D27A]">
                  <BellPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-[#1A1025] dark:text-[#F5F2FA]">
                    {t(lang, 'setPriceAlert')}
                  </h3>
                  <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{alertModalPlan.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAlertModalPlan(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#6B5F7A] dark:text-[#B4A7C9] hover:bg-[#F5F1FA] dark:hover:bg-[#231836]"
                aria-label={t(lang, 'close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePriceAlert} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#130C20] border border-[#ECE6F5] dark:border-[#2E2144] flex items-center justify-between text-xs">
                <span className="text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'currentPriceLabel')}</span>
                <span className="font-mono font-bold text-base text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                  ₦{alertModalPlan.price.toLocaleString()}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A3F57] dark:text-[#B4A7C9]">
                  {t(lang, 'targetPriceLabel')}
                </label>
                <input
                  type="number"
                  min={50}
                  max={100000}
                  required
                  autoFocus
                  value={targetPriceInput}
                  onChange={(e) => setTargetPriceInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8CEE8] dark:border-[#362752] bg-white dark:bg-[#130C20] font-mono text-base text-[#1A1025] dark:text-[#F5F2FA] focus:outline-none focus:ring-2 focus:ring-[#581C87] dark:focus:ring-[#D4AF37]"
                />
              </div>

              <button
                type="submit"
                disabled={savingAlert}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#3B0764] hover:bg-[#4C1D95] dark:bg-[#6B21A8] dark:hover:bg-[#7E22CE] disabled:opacity-60 text-white font-semibold text-sm transition-colors"
              >
                {savingAlert ? '...' : t(lang, 'savePriceAlert')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Quick Select Mobile Contacts Modal */}
      {quickSelectTarget && (
        <QuickSelectContactModal
          lang={lang}
          userName={userName}
          userPhone={userPhone}
          transactions={transactions}
          onSelectPhone={(phone) => {
            if (quickSelectTarget === 'data') {
              handleDataPhoneChange(phone);
            } else if (quickSelectTarget === 'airtime') {
              handleAirtimePhoneChange(phone);
            } else if (quickSelectTarget === 'exam') {
              setExamPhone(phone);
            }
          }}
          onClose={() => setQuickSelectTarget(null)}
        />
      )}
    </div>
  );
}
