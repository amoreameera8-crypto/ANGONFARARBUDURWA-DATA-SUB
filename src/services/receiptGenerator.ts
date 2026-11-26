import { Language, TransactionRecord } from '../types';

export function downloadTransactionReceipt(tx: TransactionRecord, lang: Language): void {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Crisp White Card Canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Royal Purple Header Band
  const grad = ctx.createLinearGradient(0, 0, 960, 260);
  grad.addColorStop(0, '#3B0764');
  grad.addColorStop(1, '#581C87');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, 250);

  // Gold Accent Hairline
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(0, 250, canvas.width, 8);

  // Header Brand Text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 40px Outfit, sans-serif';
  ctx.fillText('ANGONFARARBUDURWA', 64, 96);

  ctx.fillStyle = '#F3D27A';
  ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText('Data Mai Sauki, Mai Rahusa', 64, 138);

  ctx.fillStyle = '#E9D5FF';
  ctx.font = '500 20px Plus Jakarta Sans, sans-serif';
  ctx.fillText(
    lang === 'ha' ? 'RASITIN CINIKI NA SAHIHANCI' : 'OFFICIAL TRANSACTION RECEIPT',
    64,
    196
  );

  // Status & Amount Block
  ctx.fillStyle = '#1A1025';
  ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText(lang === 'ha' ? 'Adadin da Aka Biya' : 'Total Paid', 64, 330);

  ctx.fillStyle = '#3B0764';
  ctx.font = 'bold 64px JetBrains Mono, monospace';
  ctx.fillText(`₦${tx.amount.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`, 64, 405);

  ctx.fillStyle = tx.status === 'success' ? '#15803D' : '#B45309';
  ctx.font = 'bold 22px Plus Jakarta Sans, sans-serif';
  const statusLabel =
    tx.status === 'success'
      ? lang === 'ha'
        ? 'AN YI NASARA (SUCCESSFUL)'
        : 'SUCCESSFUL TRANSACTION'
      : tx.status.toUpperCase();
  ctx.fillText(statusLabel, 64, 452);

  // Hairline divider
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 490);
  ctx.lineTo(896, 490);
  ctx.stroke();

  // Key-Value Rows
  const rows: Array<[string, string]> = [
    [lang === 'ha' ? 'Nau’in Ciniki' : 'Service', tx.title],
    [lang === 'ha' ? 'Lamba / Mai Karba' : 'Recipient / Account', tx.recipient],
    [lang === 'ha' ? 'Kamfani / Hanyar' : 'Network / Provider', tx.networkOrProvider || tx.providerUsed],
    [lang === 'ha' ? 'Lambar Shaida' : 'Reference ID', tx.reference],
    [
      lang === 'ha' ? 'Lokaci & Kwanan Wata' : 'Date & Time',
      new Date(tx.createdAt).toLocaleString('en-NG'),
    ],
    [
      lang === 'ha' ? 'Tsaron Tabbatarwa' : 'Authorization Method',
      tx.authMethod === 'fingerprint'
        ? 'Fingerprint Biometric Seal'
        : tx.authMethod === 'face'
          ? 'Face ID Biometric Seal'
          : tx.authMethod === 'pin'
            ? '4-Digit Transaction PIN'
            : 'System Settlement',
    ],
  ];

  if (tx.customerName) {
    rows.splice(2, 0, [lang === 'ha' ? 'Sunan Abokin Ciniki' : 'Customer Name', tx.customerName]);
  }
  if (tx.discountSaved > 0) {
    rows.push([
      lang === 'ha' ? 'Ragin da Aka Samu' : 'Discount Saved',
      `₦${tx.discountSaved.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`,
    ]);
  }

  let y = 555;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#6B7280';
    ctx.font = '500 22px Plus Jakarta Sans, sans-serif';
    ctx.fillText(label, 64, y);

    ctx.fillStyle = '#111827';
    ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, 896, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#F3F4F6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, y + 24);
    ctx.lineTo(896, y + 24);
    ctx.stroke();

    y += 74;
  }

  // Meter Token / Exam Pin Box if present
  if (tx.tokenOrPin) {
    ctx.fillStyle = '#FAF5FF';
    ctx.fillRect(64, y + 10, 832, 110);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.strokeRect(64, y + 10, 832, 110);

    ctx.fillStyle = '#581C87';
    ctx.font = 'bold 20px Plus Jakarta Sans, sans-serif';
    ctx.fillText(lang === 'ha' ? 'LAMBAR TOKEN / e-PIN' : 'METER TOKEN / EXAM e-PIN', 90, y + 48);

    ctx.fillStyle = '#1A1025';
    ctx.font = 'bold 30px JetBrains Mono, monospace';
    ctx.fillText(tx.tokenOrPin, 90, y + 94);
  }

  // Footer
  ctx.fillStyle = '#6B7280';
  ctx.font = '500 18px Plus Jakarta Sans, sans-serif';
  ctx.fillText(
    'Angonfararbudurwa VTU · Northern Nigeria’s Trusted Digital Utility Platform',
    64,
    1215
  );

  const link = document.createElement('a');
  link.download = `Angonfararbudurwa-Receipt-${tx.reference}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
