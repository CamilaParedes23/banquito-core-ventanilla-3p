import { post } from './apiClient';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  sessionUuid: string;
  actorUuid: string;
  actorType: string;
  roles: string[];
  scopes: string[];
}

export interface UserSession {
  token: string;
  refreshToken: string;
  sessionUuid: string;
  actorUuid: string;
  actorType: string;
  roles: string[];
  username: string;
}

export const AuthService = {
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const response = await post<LoginResponse>('/auth/login', {
      username,
      password,
    });
    
    // Guardar token y datos de sesión en localStorage
    localStorage.setItem('banquito_token', response.accessToken);
    localStorage.setItem('banquito_refresh_token', response.refreshToken);
    localStorage.setItem('banquito_session_uuid', response.sessionUuid);
    localStorage.setItem('banquito_actor_uuid', response.actorUuid);
    localStorage.setItem('banquito_actor_type', response.actorType);
    localStorage.setItem('banquito_roles', JSON.stringify(response.roles));
    localStorage.setItem('banquito_username', username);
    
    return response;
  },

  logout: () => {
    localStorage.removeItem('banquito_token');
    localStorage.removeItem('banquito_refresh_token');
    localStorage.removeItem('banquito_session_uuid');
    localStorage.removeItem('banquito_actor_uuid');
    localStorage.removeItem('banquito_actor_type');
    localStorage.removeItem('banquito_roles');
    localStorage.removeItem('banquito_user');
    localStorage.removeItem('banquito_username');
  },

  isAuthenticated: (): boolean => {
    return !!localStorage.getItem('banquito_token');
  },

  getSession: (): UserSession | null => {
    const token = localStorage.getItem('banquito_token');
    if (!token) return null;

    return {
      token,
      refreshToken: localStorage.getItem('banquito_refresh_token') || '',
      sessionUuid: localStorage.getItem('banquito_session_uuid') || '',
      actorUuid: localStorage.getItem('banquito_actor_uuid') || '',
      actorType: localStorage.getItem('banquito_actor_type') || '',
      roles: JSON.parse(localStorage.getItem('banquito_roles') || '[]'),
      username: localStorage.getItem('banquito_username') || '',
    };
  },

  hasRole: (role: string): boolean => {
    const roles = JSON.parse(localStorage.getItem('banquito_roles') || '[]');
    return roles.includes(role);
  },

  getToken: (): string | null => {
    return localStorage.getItem('banquito_token');
  },
};
