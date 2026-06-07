import { get, post, put, patch } from './apiClient';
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
}

export interface ClienteResponse {
  customerUuid: string;
  customerType: 'NATURAL' | 'JURIDICO';
  identificationType: string;
  identification: string;
  displayName: string;
  status: string;
  massPaymentsEnabled: boolean;
}

export interface ClienteDetalleResponse {
  customerUuid: string;
  identityUuid: string;
  subtypeCode: string;
  customerType: 'NATURAL' | 'JURIDICO';
  identificationType: string;
  identification: string;
  email: string;
  mobilePhone: string;
  address: string;
  status: string;
  massPaymentsEnabled: boolean;
  registrationDate: string;
  naturalPerson?: {
    names: string;
    lastNames: string;
    birthDate: string;
    gender: string;
    nationality: string;
  };
  legalPerson?: {
    businessName: string;
    tradeName: string;
    incorporationDate: string;
    economicActivity: string;
    legalRepresentativeUuid: string;
    legalRepresentativeIdentification: string;
  };
}

export interface ClienteEstadoRequest {
  estado: string;
}

export type ClienteNatural = ClienteNaturalRequest;
export type ClienteJuridico = ClienteJuridicoRequest;

export function getNombreCompleto(cliente: ClienteResponse | ClienteDetalleResponse): string {
  if ('displayName' in cliente) {
    return cliente.displayName || '';
  }
  if ('naturalPerson' in cliente && cliente.naturalPerson) {
    return `${cliente.naturalPerson.names || ''} ${cliente.naturalPerson.lastNames || ''}`.trim();
  }
  if ('legalPerson' in cliente && cliente.legalPerson) {
    return cliente.legalPerson.businessName || '';
  }
  return '';
}
export type ClienteUpdateData = Partial<ClienteNaturalRequest | ClienteJuridicoRequest>;

export const ClienteService = {
  listar: () =>
    get<ClienteResponse[]>('/customers/all'),

  obtenerPorUuid: (uuid: string) =>
    get<ClienteDetalleResponse>(`/customers/${uuid}`),

  obtenerPorIdentificacion: (identificacion: string) =>
    get<ClienteResponse>(`/customers/by-identification/${identificacion}`),

  crearNatural: (data: ClienteNaturalRequest) =>
    post<ClienteResponse>('/customers/natural-persons', data),

  crearJuridico: (data: ClienteJuridicoRequest) =>
    post<ClienteResponse>('/customers/legal-persons', data),

  cambiarEstado: (uuid: string, estado: string) =>
    patch<ClienteDetalleResponse>(`/customers/${uuid}/status`, { estado }),

  actualizar: (uuid: string, data: Partial<ClienteNaturalRequest | ClienteJuridicoRequest>) =>
    patch<ClienteDetalleResponse>(`/customers/${uuid}`, data),

  validarEmpresaPagosMasivos: (ruc: string) =>
    get<{ ruc: string; esValida: boolean; mensaje: string; motivo?: string }>(
      `/customers/ruc/${ruc}/validate-mass-payments`
    ),
};
