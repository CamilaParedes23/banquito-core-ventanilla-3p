import { get, post } from './apiClient';

export interface DepositoRequest {
  accountNumber: string;
  amount: number;
  subtypeCode?: string;
  channel?: string;
  externalReference?: string;
  accountingDate?: string;
  correlationId?: string;
}

export interface RetiroRequest {
  accountNumber: string;
  amount: number;
  subtypeCode?: string;
  channel?: string;
  externalReference?: string;
  accountingDate?: string;
  correlationId?: string;
}

export interface TransferenciaP2PRequest {
  sourceAccountNumber: string;
  targetAccountNumber: string;
  amount: number;
  description?: string;
  accountingDate?: string;
  correlationId?: string;
}

export interface ReverseTransactionRequest {
  reason: string;
  userCoreUuid: string;
  correlationId?: string;
}

export interface MovimientoCuentaResponse {
  transactionUuid: string;
  accountNumber: string;
  subtypeCode: string;
  subtypeName?: string;
  movementType: 'DEBITO' | 'CREDITO' | 'DEBIT' | 'CREDIT';
  amount: number;
  resultingAccountingBalance: number;
  resultingAvailableBalance: number;
  status: string;
  channel: string;
  externalReference?: string | null;
  receiptNumber?: string | null;
  documentReceiptUuid?: string | null;
  accountingDate: string;
  timestamp: string;
}

export const TransaccionService = {
  depositar: (data: DepositoRequest, idempotencyKey?: string) =>
    post<MovimientoCuentaResponse>('/teller/deposits', data, idempotencyKey ? { idempotencyKey } : undefined),

  retirar: (data: RetiroRequest, idempotencyKey?: string) =>
    post<MovimientoCuentaResponse>('/teller/withdrawals', data, idempotencyKey ? { idempotencyKey } : undefined),

  transferirP2P: (data: TransferenciaP2PRequest) =>
    post<MovimientoCuentaResponse[]>('/accounts/transfers/p2p', data),

  obtenerMovimientosPorCuenta: (numeroCuenta: string) =>
    get<MovimientoCuentaResponse[]>(`/accounts/${numeroCuenta}/transactions`),

  obtenerPorUuid: (transactionUuid: string) =>
    get<MovimientoCuentaResponse>(`/accounts/transactions/${encodeURIComponent(transactionUuid)}`),

  reversarTransaccion: (transactionUuid: string, data: ReverseTransactionRequest) =>
    post<MovimientoCuentaResponse>(`/accounts/transactions/${encodeURIComponent(transactionUuid)}/reverse`, data),

};

export function generarUuidTransaccion(): string {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
