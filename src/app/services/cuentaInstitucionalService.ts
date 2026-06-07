import { get } from './apiClient';

export interface CuentaInstitucionalResponse {
  code: string;
  name: string;
  accountClass: string;
  balanceNature: string;
  accountType: string;
  parentCode: string;
  level: number;
  allowsMovements: boolean;
  currentBalance: number;
  status: string;
}

export const CuentaInstitucionalService = {
  listar: () =>
    get<CuentaInstitucionalResponse[]>('/accounting/chart-of-accounts'),

  obtenerPorNumero: (functionalCode: string) =>
    get<CuentaInstitucionalResponse>(`/accounting/institutional-accounts/${functionalCode}`),

  obtenerPorCodigo: (codigo: string) =>
    get<CuentaInstitucionalResponse>(`/accounting/chart-of-accounts/${codigo}`),
};
