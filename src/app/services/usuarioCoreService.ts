import { get, post, patch } from './apiClient';

export interface UsuarioCoreResponse {
  userCoreUuid: string;
  identityUuid: string;
  branchCode: string;
  fullName: string;
  position: string;
  status: string;
}

export interface UsuarioIdentidadResponse {
  userUuid: string;
  username: string;
  email: string;
  actorType: string;
  status: string;
  externalReferenceUuid: string;
  referenceType: string;
  lastLogin: string;
  roles: string[];
  permissions: string[];
}

export interface UsuarioCoreRequest {
  identityUuid: string;
  branchCode?: string;
  fullName: string;
  position: string;
  status?: string;
}

export const UsuarioCoreService = {
  listar: (status?: string) =>
    get<UsuarioCoreResponse[]>(status ? `/admin/users?status=${status}` : '/admin/users'),

  obtenerPorId: (uuid: string) =>
    get<UsuarioCoreResponse>(`/admin/users/${uuid}`),

  obtenerPorUsername: (username: string) =>
    get<UsuarioIdentidadResponse>(`/iam/users/by-username/${username}`),

  crear: (data: UsuarioCoreRequest) =>
    post<UsuarioCoreResponse>('/admin/users', data),

  cambiarEstado: (uuid: string, status: string) =>
    patch<UsuarioCoreResponse>(`/admin/users/${uuid}/status`, { status }),
};
