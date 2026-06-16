const STORAGE_KEY = 'banquito_backoffice_session_v1';

export interface StoredSession {
  accessToken: string;
  refreshToken?: string;
  sessionUuid?: string;
  subject?: string;
  actorType: string;
  username: string;
  roles: string[];
  scopes: string[];
  expiresAt: number;
}

function decodeJwtExpiration(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const SessionService = {
  load(): StoredSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as StoredSession;
      if (!session.accessToken || !session.username) return null;
      return session;
    } catch {
      return null;
    }
  },

  save(input: Omit<StoredSession, 'expiresAt'> & { expiresAt?: number; expiresInSeconds?: number }): StoredSession {
    const jwtExpiration = decodeJwtExpiration(input.accessToken);
    const expiresAt = input.expiresAt
      ?? jwtExpiration
      ?? Date.now() + Number(input.expiresInSeconds || 3600) * 1000;
    const session: StoredSession = { ...input, expiresAt };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    // Compatibilidad temporal con servicios existentes.
    localStorage.setItem('banquito_token', session.accessToken);
    return session;
  },

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    [
      'banquito_token', 'banquito_refresh_token', 'banquito_session_uuid',
      'banquito_actor_uuid', 'banquito_actor_type', 'banquito_roles',
      'banquito_user', 'banquito_username',
    ].forEach((key) => localStorage.removeItem(key));
  },

  token(): string | null {
    return this.load()?.accessToken || localStorage.getItem('banquito_token');
  },

  isExpired(session = this.load()): boolean {
    return !session || session.expiresAt <= Date.now();
  },
};
