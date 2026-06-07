import { get, post, put, patch } from './apiClient';

export interface SucursalResponse {
  branchUuid: string;
  code: string;
  name: string;
  city: string;
  address?: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SucursalRequest {
  code: string;
  name: string;
  city: string;
  address?: string;
}

export const SucursalService = {
  listar: (status?: string) =>
    get<SucursalResponse[]>(status ? `/admin/branches?status=${status}` : '/admin/branches'),

  listarActivas: () =>
    get<SucursalResponse[]>('/admin/branches?status=ACTIVA'),

  obtenerPorCodigo: (code: string) =>
    get<SucursalResponse>(`/admin/branches/${code}`),

  crear: (data: SucursalRequest) =>
    post<SucursalResponse>('/admin/branches', data),

  actualizar: (code: string, data: SucursalRequest) =>
    patch<SucursalResponse>(`/admin/branches/${code}`, data),

  cambiarEstado: (code: string, status: string) =>
    patch<SucursalResponse>(`/admin/branches/${code}/status`, { status }),
};
