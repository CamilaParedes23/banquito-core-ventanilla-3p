import { get, post } from './apiClient';

export interface AccountingDateResponse {
  accountingDate?: string;
  date?: string;
  status?: string;
  cutOffTime?: string;
  [key: string]: unknown;
}

export interface EodResponse {
  eodUuid?: string;
  accountingDate?: string;
  status?: string;
  startedAt?: string;
  finishedAt?: string;
  message?: string;
  [key: string]: unknown;
}

export interface TrialBalanceResponse {
  accountingDate?: string;
  balanced?: boolean;
  totalDebit?: number;
  totalCredit?: number;
  details?: Array<Record<string, unknown>>;
  lines?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export const AccountingService = {
  obtenerFechaActual: () => get<AccountingDateResponse>('/accounting/accounting-dates/current'),
  consultarEodPorFecha: (date: string) => get<EodResponse>(`/accounting/eod/by-date/${date}`),
  ejecutarEod: (accountingDate?: string) => post<EodResponse>(`/accounting/eod/run${accountingDate ? `?accountingDate=${encodeURIComponent(accountingDate)}` : ''}`, {}),
  consultarBalance: (date: string) => get<TrialBalanceResponse>(`/accounting/trial-balances/${date}`),
};
