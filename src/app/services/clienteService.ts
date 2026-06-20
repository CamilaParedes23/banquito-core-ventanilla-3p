import { get, post, patch } from './apiClient';

export interface ClienteNaturalRequest {
  subtypeCode: string;
  identityUuid?: string;
  identificationType: string;
  identification: string;
  email: string;
  mobilePhone: string;
  address: string;
  names: string;
  lastNames: string;
  birthDate: string;
  gender?: string;
  nationality?: string;
}

export interface ClienteJuridicoRequest {
  subtypeCode: string;
  identityUuid?: string;
  identificationType: string;
  identification: string;
  email: string;
  mobilePhone: string;
  address: string;
  businessName: string;
  tradeName?: string;
  incorporationDate: string;
  economicActivity?: string;
  legalRepresentativeUuid?: string;
  legalRepresentativeIdentification?: string;
  massPaymentsEnabled?: boolean;
}

export interface ClienteResponse {
  customerUuid: string;
  customerType: 'NATURAL' | 'JURIDICO';
  identificationType: string;
  identification: string;
  displayName: string;
  tradeName?: string;
  subtypeCode?: string;
  subtypeName?: string;
  email?: string;
  mobilePhone?: string;
  legalRepresentativeUuid?: string;
  legalRepresentativeName?: string;
  legalRepresentativeIdentification?: string;
  status: string;
  massPaymentsEnabled: boolean;
}

export interface ClienteListaResponse {
  total: number;
  page: number;
  size: number;
  totalPages: number;
  customers: ClienteResponse[];
}

export interface ClienteDetalleResponse {
  customerUuid: string;
  identityUuid: string;
  subtypeCode: string;
  subtypeName?: string;
  customerType: 'NATURAL' | 'JURIDICO';
  identificationType: string;
  identification: string;
  email: string;
  mobilePhone: string;
  address: string;
  status: string;
  massPaymentsEnabled: boolean;
  registrationDate: string;
  naturalPerson?: { names: string; lastNames: string; birthDate: string; gender?: string; nationality?: string };
  legalPerson?: { businessName: string; tradeName: string; incorporationDate: string; economicActivity: string; legalRepresentativeUuid: string; legalRepresentativeIdentification: string; legalRepresentativeName?: string };
}


export interface ClienteActualizacionRequest {
  email: string;
  mobilePhone: string;
  address: string;
  names?: string;
  lastNames?: string;
  nationality?: string;
  businessName?: string;
  tradeName?: string;
  economicActivity?: string;
}

export interface SubtipoClienteResponse {
  id?: number;
  code: string;
  customerType: 'NATURAL' | 'JURIDICO';
  name: string;
  description?: string;
  status?: string;
}

export function getNombreCompleto(cliente: ClienteResponse | ClienteDetalleResponse): string {
  if ('displayName' in cliente) return cliente.displayName || '';
  if (cliente.naturalPerson) return `${cliente.naturalPerson.names || ''} ${cliente.naturalPerson.lastNames || ''}`.trim();
  if (cliente.legalPerson) return cliente.legalPerson.tradeName || cliente.legalPerson.businessName || '';
  return '';
}

export const ClienteService = {
  listarPaginado: (params: { customerType?: 'NATURAL' | 'JURIDICO'; status?: string; search?: string; page?: number; size?: number } = {}) =>
    get<ClienteListaResponse>('/customers', params),

  listarNaturales: (activeOnly?: boolean) =>
    get<ClienteResponse[]>('/customers/natural-persons', { activeOnly }),

  listarJuridicos: (activeOnly?: boolean) =>
    get<ClienteResponse[]>('/customers/legal-persons', { activeOnly }),

  listar: () => get<ClienteResponse[]>('/customers/all'),

  obtenerPorUuid: (uuid: string) => get<ClienteDetalleResponse>(`/customers/${uuid}`),
  obtenerPorIdentificacion: (identificacion: string) => get<ClienteResponse>(`/customers/by-identification/${encodeURIComponent(identificacion)}`),
  crearNatural: (data: ClienteNaturalRequest) => post<ClienteDetalleResponse>('/customers/natural-persons', data),
  crearJuridico: (data: ClienteJuridicoRequest) => post<ClienteDetalleResponse>('/customers/legal-persons', data),
  cambiarEstado: (uuid: string, status: string) => patch<ClienteDetalleResponse>(`/customers/${uuid}/status`, { status }),
  actualizar: (uuid: string, data: ClienteActualizacionRequest) => patch<ClienteDetalleResponse>(`/customers/${uuid}`, data),
  listarSubtipos: (customerType: 'NATURAL' | 'JURIDICO') => get<SubtipoClienteResponse[]>('/customers/subtypes', { customerType }),
  listarRelaciones: (uuid: string, relationshipType?: string) => get<any[]>(`/customers/${uuid}/relationships`, { relationshipType }),
  crearRelacion: (uuid: string, data: Record<string, unknown>) => post<any>(`/customers/${uuid}/relationships`, data),
  cambiarPagosMasivos: (uuid: string, enabled: boolean) => patch<ClienteDetalleResponse>(`/customers/${uuid}/mass-payments-status`, { enabled }),
};
