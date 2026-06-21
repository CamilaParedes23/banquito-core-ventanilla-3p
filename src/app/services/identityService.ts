import { del, get, patch, post } from './apiClient';

export interface CreateUserRequest {
  username: string; email: string; telefonoMovil?: string; password: string;
  actorType: 'CLIENTE' | 'EMPLEADO' | 'SERVICIO'; externalReferenceUuid?: string;
  referenceType?: string; requirePasswordChange?: boolean; roleCodes: string[]; status: string;
}

export interface UserDetailResponse {
  userUuid: string; username: string; email: string; mobilePhone?: string; telefonoMovil?: string;
  actorType: string; status: string; externalReferenceUuid?: string; referenceType?: string;
  requiresPasswordChange?: boolean; requirePasswordChange?: boolean; roles: string[];
  permissions?: string[]; createdAt?: string; lastLogin?: string;
}

export interface CustomerUserOnboardingRequest {
  customerUuid: string;
  customerType: 'NATURAL' | 'JURIDICO';
  identification: string;
  displayName: string;
  email: string;
  mobilePhone?: string;
  massPaymentsEnabled?: boolean;
  switchAccessEnabled?: boolean;
  username?: string;
}

export interface CustomerUserOnboardingResponse {
  userUuid: string;
  username: string;
  email: string;
  customerUuid: string;
  customerType: 'NATURAL' | 'JURIDICO';
  status: string;
  roles: string[];
  activationIssued: boolean;
  message: string;
}

export interface CustomerUserAccessSummaryResponse {
  customerUuid: string;
  users: CustomerUserOnboardingResponse[];
}

export interface UserListResponse { total: number; page: number; size: number; totalPages: number; users: UserDetailResponse[]; }
export interface RoleResponse { code?: string; roleCode?: string; name?: string; description?: string; status?: string; }

export const IdentityService = {
  crearUsuario: (data: CreateUserRequest) => post<UserDetailResponse>('/iam/users', data),
  listarUsuarios: (params: Record<string, unknown> = {}) => get<UserListResponse>('/iam/users', params),
  obtenerUsuario: (uuid: string) => get<UserDetailResponse>(`/iam/users/${uuid}`),
  obtenerPorUsername: (username: string) => get<UserDetailResponse>(`/iam/users/by-username/${encodeURIComponent(username)}`),
  cambiarEstado: (uuid: string, status: string) => patch<UserDetailResponse>(`/iam/users/${uuid}/status`, { status }),
  listarRoles: (status = 'ACTIVO') => get<RoleResponse[]>('/iam/roles', { status }),
  asignarRol: (uuid: string, roleCode: string) => post<void>(`/iam/users/${uuid}/roles`, { roleCode }),
  revocarRol: (uuid: string, roleCode: string) => del<void>(`/iam/users/${uuid}/roles/${roleCode}`),
  habilitarAccesoCliente: (data: CustomerUserOnboardingRequest) =>
    post<CustomerUserOnboardingResponse>('/iam/customer-users/onboarding', data),
  obtenerAccesoCliente: (customerUuid: string) =>
    get<CustomerUserAccessSummaryResponse>(`/iam/customer-users/by-customer/${customerUuid}`),
  reenviarActivacionCliente: (userUuid: string) =>
    post<CustomerUserOnboardingResponse>(`/iam/customer-users/${userUuid}/resend-activation`),
};
