import { get, post, patch } from './apiClient';
export interface CuentaAperturaData {
  customerUuid: string;
  identification: string;
  holderName: string;
  branchCode: string;
  subtypeCode: string;
  initialBalance: number;
  favoritePaymentAccount?: boolean;
  massPaymentMainAccount?: boolean;
  accountPurpose?: string;
  operationalAlias?: string;
}

export interface CuentaResponse {
  accountUuid: string;
  accountNumber: string;
  customerUuid: string;
  identification: string;
  holderName: string;
  branchCode: string;
  subtypeCode: string;
  status: string;
  accountingBalance: number;
  availableBalance: number;
  withheldAmount: number;
  favoritePaymentAccount: boolean;
  massPaymentMainAccount: boolean;
  accountPurpose: string;
  operationalAlias: string;
}

export interface SaldoResponse {
  accountNumber: string;
  status: string;
  accountingBalance: number;
  availableBalance: number;
  withheldAmount: number;
}

export interface CambioEstadoData {
  status: string;
  reason: string;
  userCoreUuid?: string;
}

export interface BloqueoData {
  amount: number;
  reason: string;
  orderingAuthority?: string;
  userCoreUuid?: string;
}

export interface MovimientoResponse {
  id: number;
  uuidTransaccion: string;
  tipoMovimiento: 'DEBITO' | 'CREDITO';
  monto: number;
  saldoResultante: number;
  descripcion: string;
  fechaTransaccion: string;
}

export const CuentaService = {
  listarTodas: (status?: string) =>
    get<CuentaResponse[]>(status ? `/accounts/all?status=${status}` : '/accounts/all'),

  listarPorCliente: (customerUuid: string, status?: string) =>
    get<CuentaResponse[]>(status ? `/accounts/by-customer/${customerUuid}?status=${status}` : `/accounts/by-customer/${customerUuid}`),

  abrir: (data: CuentaAperturaData) =>
    post<CuentaResponse>('/accounts', data),

  obtenerPorNumero: (numeroCuenta: string) =>
    get<CuentaResponse>(`/accounts/${numeroCuenta}`),

  obtenerSaldo: (numeroCuenta: string) =>
    get<SaldoResponse>(`/accounts/${numeroCuenta}/balance`),

  cambiarEstado: (numeroCuenta: string, data: CambioEstadoData) =>
    patch<CuentaResponse>(`/accounts/${numeroCuenta}/status`, data),

  crearBloqueo: (numeroCuenta: string, data: BloqueoData) =>
    post<void>(`/accounts/${numeroCuenta}/blocks`, data),

  liberarBloqueo: (numeroCuenta: string, bloqueoUuid: string) =>
    patch<void>(`/accounts/${numeroCuenta}/blocks/${bloqueoUuid}/release`, {}),

  obtenerMovimientos: (numeroCuenta: string) =>
    get<MovimientoResponse[]>(`/accounts/${numeroCuenta}/transactions`),

  actualizarConfiguracionPagos: (numeroCuenta: string, data: { favoritePaymentAccount?: boolean; massPaymentMainAccount?: boolean; accountPurpose?: string; operationalAlias?: string }) =>
    patch<CuentaResponse>(`/accounts/${numeroCuenta}/payment-settings`, data),
};
