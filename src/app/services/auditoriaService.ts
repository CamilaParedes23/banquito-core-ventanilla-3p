import { get } from './apiClient';

export interface AuditoriaEventoResponse {
  id: number;
  modulo: string;
  accion: string;
  entidad: string;
  entidadId: string;
  resultado: string;
  fechaEvento: string;
}

export interface MetricsResponse {
  totalClientes: number;
  totalCuentas: number;
  saldoTotal: number;
  totalEventosAuditoria: number;
  sesionesActivas: number;
  bloqueosFraudeHoy: number;
  overridesPendientes: number;
}

export const AuditoriaService = {
  listarEventos: (fechaDesde?: string, fechaHasta?: string, entidad?: string, resultado?: string) =>
    get<AuditoriaEventoResponse[]>('/admin/audit/events'),

  listarRecientes: () =>
    get<AuditoriaEventoResponse[]>('/admin/audit/recent'),

  obtenerMetricas: () =>
    get<MetricsResponse>('/admin/metrics'),
};
