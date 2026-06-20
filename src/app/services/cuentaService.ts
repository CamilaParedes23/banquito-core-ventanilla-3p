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
  overdraftAllowed: boolean;
  overdraftLimit: number;
  overdraftAvailable: number;
}


export interface CuentaListResponse {
  total: number;
  page: number;
  size: number;
  totalPages: number;
  accounts: CuentaResponse[];
}

export interface CuentaListParams {
  status?: string;
  subtypeCode?: string;
  branchCode?: string;
  accountPurpose?: string;
  search?: string;
  page?: number;
  size?: number;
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
}

export interface BloqueoData {
  amount: number;
  reason: string;
  orderingAuthority?: string;
  expiresAt?: string;
}

export interface BloqueoResponse {
  blockUuid: string;
  accountNumber: string;
  blockedAmount: number;
  status: 'ACTIVO' | 'LIBERADO' | 'REVOCADO' | 'EXPIRADO' | string;
  reason: string;
  orderingAuthority?: string;
  actorUuid?: string;
  blockedAt: string;
  expiresAt?: string;
  releasedAt?: string;
}

export interface HistorialEstadoCuentaResponse {
  accountNumber: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  actorUuid?: string;
  changedAt: string;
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
  listarPaginadas: (params: CuentaListParams = {}) =>
    get<CuentaListResponse>('/accounts', params),

  /** @deprecated Compatibilidad temporal. El frontend operativo no debe utilizar este endpoint. */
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

  listarBloqueos: (numeroCuenta: string, status?: string) =>
    get<BloqueoResponse[]>(
      status
        ? `/accounts/${numeroCuenta}/blocks?status=${encodeURIComponent(status)}`
        : `/accounts/${numeroCuenta}/blocks`,
    ),

  crearBloqueo: (numeroCuenta: string, data: BloqueoData) =>
    post<BloqueoResponse>(`/accounts/${numeroCuenta}/blocks`, data),

  liberarBloqueo: (numeroCuenta: string, bloqueoUuid: string) =>
    patch<BloqueoResponse>(`/accounts/${numeroCuenta}/blocks/${bloqueoUuid}/release`, {}),

  obtenerHistorialEstados: (numeroCuenta: string) =>
    get<HistorialEstadoCuentaResponse[]>(`/accounts/${numeroCuenta}/status-history`),

  obtenerMovimientos: (numeroCuenta: string) =>
    get<MovimientoResponse[]>(`/accounts/${numeroCuenta}/transactions`),

  actualizarConfiguracionPagos: (numeroCuenta: string, data: { favoritePaymentAccount?: boolean; massPaymentMainAccount?: boolean; accountPurpose?: string; operationalAlias?: string; overdraftAllowed?: boolean; overdraftLimit?: number }) =>
    patch<CuentaResponse>(`/accounts/${numeroCuenta}/payment-settings`, data),
};
