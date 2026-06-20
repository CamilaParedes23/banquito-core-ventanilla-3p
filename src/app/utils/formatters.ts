export const formatCurrency = (value: unknown): string => {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
};

export const formatDateTime = (value?: string | null): string => {
  if (!value) return 'No disponible';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-EC', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(date);
};

export const formatDate = (value?: string | null): string => {
  if (!value) return 'No disponible';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'long' }).format(date);
};

export const maskAccount = (accountNumber?: string | null): string => {
  if (!accountNumber) return 'No disponible';
  const clean = String(accountNumber);
  return clean.length <= 4 ? clean : `••••••••${clean.slice(-4)}`;
};

export const humanizeCode = (value?: string | null): string => {
  if (!value) return 'No disponible';
  return value
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

export const statusLabel = (value?: string | null): string => humanizeCode(value);

export const statusClass = (value?: string | null): string => {
  switch ((value || '').toUpperCase()) {
    case 'ACTIVE':
    case 'ACTIVO':
    case 'ACTIVA':
    case 'PROCESSED':
    case 'PROCESADA':
    case 'EXITOSO':
    case 'REGISTRADO':
    case 'OK':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'INACTIVE':
    case 'INACTIVO':
    case 'INACTIVA':
    case 'PENDIENTE':
    case 'REVERSADO':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'BLOCKED':
    case 'SUSPENDED':
    case 'BLOQUEADO':
    case 'BLOQUEADA':
    case 'SUSPENDIDO':
    case 'SUSPENDIDA':
    case 'FALLIDO':
    case 'RECHAZADA':
      return 'bg-red-100 text-red-800 border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

export const generateUuid = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};
