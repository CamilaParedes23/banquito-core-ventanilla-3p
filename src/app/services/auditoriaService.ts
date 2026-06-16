import { get } from './apiClient';

export interface AuditoriaEventoResponse {
  id: number | string;
  correlationId?: string;
  userUuid?: string;
  modulo?: string;
  accion?: string;
  entidad?: string;
  entidadId?: string;
  resultado?: string;
  canalOrigen?: string;
  fechaEvento?: string;
  detalleJson?: string;
}

export interface AuditoriaEventoListResponse {
  total?: number;
  page?: number;
  size?: number;
  totalPages?: number;
  events?: AuditoriaEventoResponse[];
  content?: AuditoriaEventoResponse[];
}

export interface MetricsResponse {
  totalBranches: number;
  activeBranches: number;
  totalHolidays: number;
  activeHolidays: number;
  totalParameters: number;
  activeParameters: number;
  totalOperationalWindows: number;
  activeOperationalWindows: number;
  totalFinancialInstitutions: number;
  activeFinancialInstitutions: number;
  totalAccountSubtypes: number;
  activeAccountSubtypes: number;
  totalTransactionSubtypes: number;
  activeTransactionSubtypes: number;
  totalCoreUsers: number;
  activeCoreUsers: number;
  totalAuditEvents: number;
  pendingOutboxEvents: number;
}


export const AuditoriaService = {
  listarEventos: (params: Record<string, unknown> = {}) =>
    get<AuditoriaEventoListResponse>('/admin/audit/events', params),

  listarRecientes: (limit = 8) =>
    get<AuditoriaEventoResponse[]>('/admin/audit/events/recent', { limit }),

  obtenerEvento: (id: string | number) =>
    get<AuditoriaEventoResponse>(`/admin/audit/events/${id}`),

  obtenerMetricas: () => get<MetricsResponse>('/admin/metrics'),
};
