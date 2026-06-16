import { get, post, patch } from './apiClient';

export interface UsuarioCoreResponse { userCoreUuid: string; identityUuid: string; branchCode: string; fullName: string; position: string; status: string; }
export interface UsuarioCoreListResponse { total: number; page: number; size: number; totalPages: number; users: UsuarioCoreResponse[]; }
export interface UsuarioCoreRequest { identityUuid: string; branchCode?: string; fullName: string; position?: string; status?: string; }
export interface BranchResponse { branchUuid: string; code: string; name: string; city: string; address: string; status: string; createdAt: string; updatedAt: string; }

export const UsuarioCoreService = {
  listar: (params: { branchCode?: string; status?: string; search?: string; page?: number; size?: number } = {}) => get<UsuarioCoreListResponse>('/admin/users', params),
  obtenerPorId: (uuid: string) => get<UsuarioCoreResponse>(`/admin/users/${uuid}`),
  crear: (data: UsuarioCoreRequest) => post<UsuarioCoreResponse>('/admin/users', data),
  cambiarEstado: (uuid: string, status: string) => patch<UsuarioCoreResponse>(`/admin/users/${uuid}/status`, { status }),
  listarSucursales: (status?: string) => get<BranchResponse[]>('/admin/branches', { status }),
};
