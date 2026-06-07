import { get, post, patch } from './apiClient';

export interface ParametroCoreResponse {
  code: string;
  name: string;
  value: string;
  dataType: string;
  description: string;
  status: string;
}

export interface ParametroCoreRequest {
  code: string;
  name: string;
  value: string;
  dataType: string;
  description: string;
  status?: string;
}

export const ParametroService = {
  listar: (status?: string) =>
    get<ParametroCoreResponse[]>(status ? `/admin/parameters?status=${status}` : '/admin/parameters'),

  listarActivos: () =>
    get<ParametroCoreResponse[]>('/admin/parameters?status=ACTIVO'),

  obtenerPorCodigo: (code: string) =>
    get<ParametroCoreResponse>(`/admin/parameters/${code}`),

  crear: (data: ParametroCoreRequest) =>
    post<ParametroCoreResponse>('/admin/parameters', data),

  actualizar: (code: string, data: ParametroCoreRequest) =>
    patch<ParametroCoreResponse>(`/admin/parameters/${code}`, data),
};
