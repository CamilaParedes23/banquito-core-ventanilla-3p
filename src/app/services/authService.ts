import { get, post } from './apiClient';

export interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  expiresInSeconds?: number;
  expiresIn?: number;
  sessionUuid?: string;
  actorUuid?: string;
  subject?: string;
  actorType?: string;
  roles?: string[];
  scopes?: string[];
}

export interface AuthenticatedSessionResponse {
  subject: string;
  username: string;
  actorType: string;
  clientId?: string | null;
  roles: string[];
  scopes: string[];
  referenceUuid?: string | null;
  referenceType?: string | null;
  customerUuid?: string | null;
}

export const AuthService = {
  login: (username: string, password: string) =>
    post<LoginResponse>('/auth/login', { username, password }),

  me: () => get<AuthenticatedSessionResponse>('/auth/me'),

  refresh: (refreshToken: string) =>
    post<LoginResponse>('/auth/refresh', { refreshToken }),

  logout: (sessionUuid?: string, refreshToken?: string) =>
    post<void>('/auth/logout', { sessionUuid, refreshToken }),
};
