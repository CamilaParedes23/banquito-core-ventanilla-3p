import { get, patch, post } from './apiClient';

export interface SucursalResponse { branchUuid?: string; code: string; name: string; city?: string; address?: string; status?: string; }
export interface SubtipoCuentaResponse {
  code: string;
  name: string;
  baseType?: string;
  description?: string;
  status?: string;
  allowedCustomerTypes?: Array<'NATURAL' | 'JURIDICO'>;
  allowedPurposes?: string[];
  supportsMassPayments?: boolean;
  supportsFavoritePaymentAccount?: boolean;
  minimumOpeningBalance?: number;
}
export interface SubtipoTransaccionResponse { code: string; name: string; baseMovementType?: string; description?: string; status?: string; }
export interface InstitucionFinancieraResponse { routingCode: string; name: string; shortName?: string; banquito?: boolean; status?: string; }
export interface VentanaOperativaResponse { code: string; name: string; operationalDomain?: string; domain?: string; startTime?: string; cutoffTime?: string; endTime?: string; applicableDays?: string; timezone?: string; actionAfterCutoff?: string; status?: string; }

export const CatalogoService = {
  obtenerSucursales: (status = 'ACTIVA') => get<SucursalResponse[]>('/admin/branches', { status }),
  obtenerSubtiposCuenta: (baseType?: string, status = 'ACTIVO', customerType?: 'NATURAL' | 'JURIDICO') => get<SubtipoCuentaResponse[]>('/admin/account-subtypes', { baseType, status, customerType }),
  obtenerSubtiposTransaccion: (baseMovementType?: string, status = 'ACTIVO') => get<SubtipoTransaccionResponse[]>('/admin/transaction-subtypes', { baseMovementType, status }),
  obtenerInstituciones: (status = 'ACTIVA') => get<InstitucionFinancieraResponse[]>('/admin/financial-institutions', { status }),
  obtenerVentanasOperativas: (domain?: string, status = 'ACTIVA') => get<VentanaOperativaResponse[]>('/admin/operational-windows', { domain, status }),
  crearSubtipoCuenta: (data: Record<string, unknown>) => post<SubtipoCuentaResponse>('/admin/account-subtypes', data),
  actualizarSubtipoCuenta: (code: string, data: Record<string, unknown>) => patch<SubtipoCuentaResponse>(`/admin/account-subtypes/${code}`, data),
  actualizarSubtipoTransaccion: (code: string, data: Record<string, unknown>) => patch<SubtipoTransaccionResponse>(`/admin/transaction-subtypes/${code}`, data),
  actualizarInstitucion: (routingCode: string, data: Record<string, unknown>) => patch<InstitucionFinancieraResponse>(`/admin/financial-institutions/${routingCode}`, data),
  actualizarVentana: (code: string, data: Record<string, unknown>) => patch<VentanaOperativaResponse>(`/admin/operational-windows/${code}`, data),
};
