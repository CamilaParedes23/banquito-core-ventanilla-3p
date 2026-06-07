import { get, post, patch } from './apiClient';

export interface FeriadoResponse {
  holidayDate: string;
  name: string;
  weekend: boolean;
  status: string;
}

export interface FeriadoRequest {
  holidayDate: string;
  name: string;
  weekend?: boolean;
}

export interface DiaHabilResponse {
  date: string;
  holiday: boolean;
  weekend: boolean;
  businessDay: boolean;
  description: string;
}

export const FeriadoService = {
  listar: (status?: string) =>
    get<FeriadoResponse[]>(status ? `/admin/holidays?status=${status}` : '/admin/holidays'),

  obtenerPorFecha: (fecha: string) =>
    get<FeriadoResponse>(`/admin/holidays/${fecha}`),

  obtenerDiaHabil: (fecha: string) =>
    get<DiaHabilResponse>(`/admin/business-calendar/${fecha}`),

  obtenerSiguienteDiaHabil: (fecha: string) =>
    get<DiaHabilResponse>(`/admin/business-calendar/${fecha}/next-business-day`),

  crear: (request: FeriadoRequest) =>
    post<FeriadoResponse>('/admin/holidays', request),

  cambiarEstado: (fecha: string, status: string) =>
    patch<FeriadoResponse>(`/admin/holidays/${fecha}/status`, { status }),
};
