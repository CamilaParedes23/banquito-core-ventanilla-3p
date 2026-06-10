import { get } from './apiClient';

export interface AuditoriaEventoResponse {
  id: number;
  correlationId: string;
  userUuid: string;
  modulo: string;
  accion: string;
  entidad: string;
  entidadId: string;
  resultado: string;
  canalOrigen: string;
  fechaEvento: string;
  detalleJson: string;
}

export interface AuditoriaEventoListResponse {
  total: number;
  page: number;
  size: number;
  totalPages: number;
  events: AuditoriaEventoResponse[];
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
    get<AuditoriaEventoListResponse>('/admin/audit/events', { fechaDesde, fechaHasta, entidad, resultado }),

  listarRecientes: () =>
    get<AuditoriaEventoResponse[]>('/admin/audit/events/recent'),

  obtenerMetricas: () =>
    get<MetricsResponse>('/admin/metrics'),
};
