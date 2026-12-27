import { CURRENCIES } from './constants';

export function convertFromINR(amountInINR, currencyCode = 'INR') {
  const num = Number(amountInINR) || 0;
  const currency = CURRENCIES[currencyCode] || CURRENCIES.INR;
  return num * currency.rateFromINR;
}

export function convertToINR(amount, currencyCode = 'INR') {
  const num = Number(amount) || 0;
  const currency = CURRENCIES[currencyCode] || CURRENCIES.INR;
  if (!currency.rateFromINR) return num;
  return num / currency.rateFromINR;
}

export function formatCurrency(amountInINR, currencyCode = 'INR', options = {}) {
  const currency = CURRENCIES[currencyCode] || CURRENCIES.INR;
  const converted = convertFromINR(amountInINR, currency.code);
  const { decimals } = options;
  const minMax =
    typeof decimals === 'number'
      ? decimals
      : currency.code === 'INR'
        ? converted % 1 === 0
          ? 0
          : 2
        : 2;

  try {
    return new Intl.NumberFormat(currency.locale, {
      style: 'currency',
      currency: currency.code,
      minimumFractionDigits: minMax,
      maximumFractionDigits: minMax,
    }).format(converted);
  } catch {
    return `${currency.symbol} ${converted.toFixed(minMax)}`;
  }
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateISO(daysOffset) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysOffset);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDate(dateStr, style = 'medium') {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;

  if (style === 'short') {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  if (style === 'long') {
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  return d.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(timeStr) {
  if (!timeStr) return '—';
  if (timeStr.includes('T')) {
    const d = new Date(timeStr);
    if (Number.isNaN(d.getTime())) return timeStr;
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function calculateAge(dobStr) {
  if (!dobStr) return '—';
  const dob = new Date(`${dobStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return '—';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : '—';
}

export function getInitials(name = '') {
  const parts = name
    .replace(/^Dr\.\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getFullName(entity) {
  if (!entity) return 'Unknown';
  if (entity.full_name) return entity.full_name;
  return [entity.first_name, entity.last_name].filter(Boolean).join(' ') || 'Unknown';
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateMRN(existingCount = 0) {
  const year = new Date().getFullYear();
  const seq = String(1001 + existingCount).padStart(4, '0');
  return `SC-${year}-${seq}`;
}

export function generateInvoiceNumber(existingCount = 0) {
  const year = new Date().getFullYear();
  const seq = String(101 + existingCount).padStart(4, '0');
  return `INV-${year}-${seq}`;
}

export function generateTokenNumber(department = 'OPD', existingTodayCount = 0) {
  const prefix = department.slice(0, 1).toUpperCase() || 'A';
  const seq = String(existingTodayCount + 1).padStart(3, '0');
  return `${prefix}-${seq}`;
}

export function capitalize(str = '') {
  if (!str) return '';
  return str
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
