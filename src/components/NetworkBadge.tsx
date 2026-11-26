import React, { useState } from 'react';
import { Crown } from 'lucide-react';
import { NetworkId } from '../types';

export const LOGO_PATH = '/assets/aistudio/IMG-20261126-WA7714_45fa9f03.jpg';
export const BACKDROP_PATH = '/src/assets/images/royal_hausa_backdrop_1795623412947.jpg';

export function BrandLogo({ size = 40 }: { size?: number }) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl bg-[#000000] border border-[#D4AF37]/60 flex items-center justify-center shrink-0"
      >
        <Crown className="text-[#D4AF37]" style={{ width: size * 0.52, height: size * 0.52 }} />
      </div>
    );
  }

  return (
    <img
      src={LOGO_PATH}
      alt="Amore Data Angonfararbudurwa Logo"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      style={{ width: size, height: size }}
      className="rounded-xl object-cover bg-white border border-[#D4AF37]/60 shrink-0"
    />
  );
}

export function NetworkEmblem({ network, size = 'md' }: { network: NetworkId; size?: 'sm' | 'md' }) {
  const styles: Record<NetworkId, { bg: string; text: string; label: string }> = {
    MTN: { bg: 'bg-[#FACC15]', text: 'text-[#1A1025]', label: 'MTN' },
    AIRTEL: { bg: 'bg-[#DC2626]', text: 'text-white', label: 'Airtel' },
    GLO: { bg: 'bg-[#16A34A]', text: 'text-white', label: 'Glo' },
    '9MOBILE': { bg: 'bg-[#065F46]', text: 'text-[#D9F99D]', label: '9mob' },
  };
  const cfg = styles[network];
  const dim = size === 'sm' ? 'w-8 h-8 text-[10px]' : 'w-10 h-10 text-xs';

  return (
    <div
      className={`${dim} ${cfg.bg} ${cfg.text} rounded-full font-display font-bold flex items-center justify-center shrink-0 tracking-tight`}
    >
      {cfg.label}
    </div>
  );
}

export function detectNetworkFromPhone(phone: string): NetworkId | null {
  const clean = phone.replace(/\D/g, '');
  const prefix = clean.startsWith('234') ? '0' + clean.slice(3, 6) : clean.slice(0, 4);
  const mtn = ['0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814', '0903', '0906', '0913', '0916'];
  const airtel = ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912'];
  const glo = ['0805', '0807', '0705', '0815', '0811', '0905', '0915'];
  const nineMobile = ['0809', '0818', '0817', '0909', '0908'];

  if (mtn.includes(prefix)) return 'MTN';
  if (airtel.includes(prefix)) return 'AIRTEL';
  if (glo.includes(prefix)) return 'GLO';
  if (nineMobile.includes(prefix)) return '9MOBILE';
  return null;
}
