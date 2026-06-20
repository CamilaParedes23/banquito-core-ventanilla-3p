import { get, post } from './apiClient';

export interface AccountingDateResponse {
  accountingDate?: string;
  date?: string;
  status?: string;
  cutoffTime?: string;
  cutOffTime?: string;
  openedAt?: string;
  closedAt?: string;
  observation?: string;
  [key: string]: unknown;
}

export interface EodResponse {
  eodUuid?: string;
  accountingDate?: string;
  status?: string;
  totalDebits?: number;
  totalCredits?: number;
  reportDocumentUuid?: string;
  errorMessage?: string;
  startedAt?: string;
  finishedAt?: string;
  nextAccountingDate?: string;
  nextAccountingDateStatus?: string;
  message?: string;
  [key: string]: unknown;
}

export interface TrialBalanceResponse {
  balanceUuid?: string;
  accountingDate?: string;
  balanced?: boolean;
  totalDebit?: number;
  totalCredit?: number;
  totalDebitBalance?: number;
  totalCreditBalance?: number;
  status?: string;
  generatedAt?: string;
  csvDocumentUuid?: string;
  details?: Array<Record<string, unknown>>;
  lines?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface EodExecutionWindowResponse {
  windowCode: string;
  startTime: string;
  cutoffTime: string;
  endTime: string;
  actionAfterCutoff: string;
  serverDate: string;
  serverTime: string;
  normalExecutionAllowed: boolean;
  overrideRequired: boolean;
  overrideAllowed: boolean;
  restrictionCode?: string;
  restrictionMessage?: string;
}

export interface AccountingDailyStatusResponse {
  accountingDate: string;
  accountingDateRegistered: boolean;
  activeAccountingDate: boolean;
  accountingDateStatus: string;
  businessDay: boolean;
  dayType: 'BUSINESS_DAY' | 'WEEKEND' | 'HOLIDAY' | 'NON_BUSINESS_DAY' | string;
  dayDescription?: string;
  eodGenerated: boolean;
  eod: EodResponse | null;
  trialBalanceGenerated: boolean;
  trialBalance: TrialBalanceResponse | null;
  eodExecution: EodExecutionWindowResponse;
}

export interface JournalEntryLineResponse {
  lineOrder: number;
  accountingCode: string;
  accountingName: string;
  movementType: string;
  amount: number;
  reference?: string;
}

export interface JournalEntrySummaryResponse {
  journalEntryUuid: string;
  correlationId: string;
  transactionUuid?: string;
  originContext: string;
  operationType: string;
  description: string;
  accountingDate: string;
  registeredAt: string;
  status: string;
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

export interface JournalEntryResponse extends Omit<JournalEntrySummaryResponse, 'totalDebit' | 'totalCredit' | 'balanced'> {
  externalReference?: string;
  lines: JournalEntryLineResponse[];
}

export interface JournalEntryListResponse {
  total: number;
  page: number;
  size: number;
  totalPages: number;
  entries: JournalEntrySummaryResponse[];
}

export interface JournalEntryQuery {
  dateFrom?: string;
  dateTo?: string;
  operationType?: string;
  status?: string;
  journalEntryUuid?: string;
  transactionUuid?: string;
  correlationId?: string;
  page?: number;
  size?: number;
}

export interface EodExecutionOptions {
  windowOverride?: boolean;
  overrideReason?: string;
}

export const AccountingService = {
  obtenerFechaActual: () =>
    get<AccountingDateResponse>('/accounting/accounting-dates/current'),

  obtenerEstadoDiario: (accountingDate: string, signal?: AbortSignal) =>
    get<AccountingDailyStatusResponse>(
      `/accounting/daily-status/${encodeURIComponent(accountingDate)}`,
      undefined,
      signal ? { signal } : undefined,
    ),

  recuperarSiguienteFecha: () =>
    post<AccountingDateResponse>(
      '/accounting/accounting-dates/recover-next',
      {},
    ),

  consultarEodPorFecha: (date: string) =>
    get<EodResponse>(`/accounting/eod/by-date/${date}`),

  ejecutarEod: (
    accountingDate: string,
    options: EodExecutionOptions = {},
  ) => {
    const params = new URLSearchParams({
      accountingDate,
      windowOverride: String(Boolean(options.windowOverride)),
    });
    if (options.overrideReason?.trim()) {
      params.set('overrideReason', options.overrideReason.trim());
    }
    return post<EodResponse>(`/accounting/eod/run?${params.toString()}`, {});
  },

  consultarBalance: (date: string) =>
    get<TrialBalanceResponse>(
      `/accounting/trial-balances/${date}`,
    ),

  listarAsientos: (query: JournalEntryQuery = {}) =>
    get<JournalEntryListResponse>('/accounting/journal-entries', query),

  obtenerAsiento: (journalEntryUuid: string) =>
    get<JournalEntryResponse>(
      `/accounting/journal-entries/${encodeURIComponent(journalEntryUuid)}`,
    ),
};
