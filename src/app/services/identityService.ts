import { post } from './apiClient';

export interface CreateUserRequest {
  username: string;
  email: string;
  telefonoMovil?: string;
  password: string;
  actorType: 'CLIENTE' | 'EMPLEADO' | 'SERVICIO';
  externalReferenceUuid?: string;
  referenceType?: string;
  requirePasswordChange?: boolean;
  roleCodes: string[];
  status: string;
}

export interface UserDetailResponse {
  userUuid: string;
  username: string;
  email: string;
  telefonoMovil?: string;
  actorType: string;
  status: string;
  externalReferenceUuid?: string;
  referenceType?: string;
  requirePasswordChange: boolean;
  roles: string[];
  permissions: string[];
  createdAt: string;
  lastLogin?: string;
}

export const IdentityService = {
  crearUsuario: (data: CreateUserRequest) =>
    post<UserDetailResponse>('/iam/users', data),
};
