export function formatINR(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatCompactINR(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return '₹0';
  if (numeric >= 100000) {
    return `₹${(numeric / 100000).toFixed(1)}L`;
  }
  if (numeric >= 1000) {
    return `₹${(numeric / 1000).toFixed(1)}k`;
  }
  return `₹${Math.round(numeric)}`;
}

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const raw = String(dateInput);
  // Handle YYYY-MM-DD safely without UTC day shift
  const isoDateMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const parsed = isoDateMatch
    ? new Date(Number(isoDateMatch[1]), Number(isoDateMatch[2]) - 1, Number(isoDateMatch[3]))
    : new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(timeInput) {
  if (!timeInput) return '—';
  const parts = String(timeInput).split(':');
  if (parts.length < 2) return String(timeInput);
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return String(timeInput);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function shortId(id, prefix = 'ID') {
  if (!id) return `${prefix}-0000`;
  return `${prefix}-${String(id).replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function sanitizeRegNumber(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/^-+|-+$/g, '');
}

export function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function extractErrorMessage(err) {
  if (!err) return 'An unexpected error occurred.';
  if (typeof err === 'string') return err;
  if (err.code === '23505') {
    if (String(err.message || '').toLowerCase().includes('registration_number')) {
      return 'A vehicle with this registration number already exists.';
    }
    if (String(err.message || '').toLowerCase().includes('invoice_number')) {
      return 'An invoice with this invoice number already exists.';
    }
    return 'A duplicate record with this unique value already exists.';
  }
  if (err.code === '23503') {
    return 'Cannot complete operation because a referenced record does not exist or is in use.';
  }
  if (err.code === '23514') {
    return 'Input does not satisfy database validation rules. Please verify all fields.';
  }
  if (err.code === '42501') {
    return 'Database permission denied by Row Level Security. Please sign in with a valid Supabase Admin account.';
  }
  if (err.code === 'PGRST116') {
    return 'The requested record was not found or access was denied by RLS.';
  }
  return err.message || 'Database request failed.';
}
