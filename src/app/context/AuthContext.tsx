import { createContext, useContext, useCallback, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { config } from '../config/env';
import { AuthService } from '../services/authService';
import { SessionService, StoredSession } from '../services/sessionService';

export type UiRole = 'CAJERO' | 'SUPERVISOR_AGENCIA' | 'ADMIN_CORE' | 'OPERADOR_CONTABLE' | 'AUDITOR';

export interface AuthUser {
  subject: string;
  username: string;
  actorType: string;
  roles: string[];
  scopes: string[];
  uiRoles: UiRole[];
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  renewSession: () => Promise<boolean>;
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionExpiresAt: number | null;
  sessionWarning: boolean;
  hasRole: (roles: UiRole[]) => boolean;
  hasBackendRole: (roles: string[]) => boolean;
  hasScope: (scopes: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const INTERNAL_ROLES = new Set([
  'ADMIN_SEGURIDAD', 'ADMIN_CORE', 'CAJERO', 'SUPERVISOR', 'SUPERVISOR_AGENCIA',
  'OPERADOR_CONTABLE', 'AUDITOR', 'AUDITOR_CORE',
]);

function toUiRoles(roles: string[]): UiRole[] {
  const mapped = new Set<UiRole>();
  roles.forEach((role) => {
    switch (role.toUpperCase()) {
      case 'ADMIN_SEGURIDAD':
      case 'ADMIN_CORE': mapped.add('ADMIN_CORE'); break;
      case 'CAJERO': mapped.add('CAJERO'); break;
      case 'SUPERVISOR':
      case 'SUPERVISOR_AGENCIA': mapped.add('SUPERVISOR_AGENCIA'); break;
      case 'OPERADOR_CONTABLE': mapped.add('OPERADOR_CONTABLE'); break;
      case 'AUDITOR':
      case 'AUDITOR_CORE': mapped.add('AUDITOR'); break;
    }
  });
  return [...mapped];
}

function fromStoredSession(session: StoredSession): AuthUser {
  return {
    subject: session.subject || '',
    username: session.username,
    actorType: session.actorType,
    roles: session.roles || [],
    scopes: session.scopes || [],
    uiRoles: toUiRoles(session.roles || []),
  };
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<StoredSession | null>(() => SessionService.load());
  const [user, setUser] = useState<AuthUser | null>(() => {
    const stored = SessionService.load();
    return stored && !SessionService.isExpired(stored) ? fromStoredSession(stored) : null;
  });
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionWarning, setSessionWarning] = useState(false);
  const renewalPromiseRef = useRef<Promise<boolean> | null>(null);

  const clearSession = useCallback(() => {
    SessionService.clear();
    setSession(null);
    setUser(null);
    setSessionWarning(false);
  }, []);

  const persistSession = useCallback((input: {
    token: string;
    refreshToken?: string;
    sessionUuid?: string;
    expiresInSeconds?: number;
    me: Awaited<ReturnType<typeof AuthService.me>>;
  }) => {
    const saved = SessionService.save({
      accessToken: input.token,
      refreshToken: input.refreshToken,
      sessionUuid: input.sessionUuid,
      subject: input.me.subject,
      actorType: input.me.actorType,
      username: input.me.username,
      roles: input.me.roles || [],
      scopes: input.me.scopes || [],
      expiresInSeconds: input.expiresInSeconds || config.sessionFallbackSeconds,
    });
    setSession(saved);
    setUser(fromStoredSession(saved));
    setSessionWarning(false);
  }, []);

  const validateInternalAccess = useCallback((actorType: string, roles: string[]) => {
    const normalizedActor = (actorType || '').toUpperCase();
    const hasInternalRole = roles.some((role) => INTERNAL_ROLES.has(role.toUpperCase()));
    if (normalizedActor === 'CLIENTE' || roles.some((role) => role.startsWith('CLIENTE_'))) {
      throw new Error('Este portal es exclusivo para personal autorizado del Banco BanQuito.');
    }
    if (!hasInternalRole) {
      throw new Error('El usuario no tiene un rol operativo habilitado para Ventanilla o Backoffice.');
    }
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) throw new Error('Ingrese usuario y contraseña.');

    if (config.mockAuthEnabled) {
      throw new Error('El modo mock está deshabilitado para esta entrega. Utilice datos reales del Core.');
    }

    const loginResponse = await AuthService.login(cleanUsername, password);
    // Se guarda temporalmente para poder consultar /auth/me.
    SessionService.save({
      accessToken: loginResponse.accessToken,
      refreshToken: loginResponse.refreshToken,
      sessionUuid: loginResponse.sessionUuid,
      subject: loginResponse.actorUuid || loginResponse.subject || '',
      actorType: loginResponse.actorType || 'EMPLEADO',
      username: cleanUsername,
      roles: loginResponse.roles || [],
      scopes: loginResponse.scopes || [],
      expiresInSeconds: loginResponse.expiresInSeconds || loginResponse.expiresIn || config.sessionFallbackSeconds,
    });

    try {
      const me = await AuthService.me();
      validateInternalAccess(me.actorType, me.roles || []);
      persistSession({
        token: loginResponse.accessToken,
        refreshToken: loginResponse.refreshToken,
        sessionUuid: loginResponse.sessionUuid,
        expiresInSeconds: loginResponse.expiresInSeconds || loginResponse.expiresIn,
        me,
      });
    } catch (error) {
      clearSession();
      throw error;
    }
  }, [clearSession, persistSession, validateInternalAccess]);

  const renewSession = useCallback((): Promise<boolean> => {
    if (renewalPromiseRef.current) return renewalPromiseRef.current;

    const renewal = (async () => {
      const current = SessionService.load();
      if (!current?.refreshToken) return false;
      try {
        const refreshed = await AuthService.refresh(current.refreshToken);
        const temporary = SessionService.save({
          ...current,
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken || current.refreshToken,
          sessionUuid: refreshed.sessionUuid || current.sessionUuid,
          expiresInSeconds: refreshed.expiresInSeconds || refreshed.expiresIn || config.sessionFallbackSeconds,
        });
        setSession(temporary);
        const me = await AuthService.me();
        validateInternalAccess(me.actorType, me.roles || []);
        persistSession({
          token: refreshed.accessToken,
          refreshToken: refreshed.refreshToken || current.refreshToken,
          sessionUuid: refreshed.sessionUuid || current.sessionUuid,
          expiresInSeconds: refreshed.expiresInSeconds || refreshed.expiresIn,
          me,
        });
        return true;
      } catch {
        clearSession();
        return false;
      }
    })();

    renewalPromiseRef.current = renewal;
    renewal.finally(() => {
      if (renewalPromiseRef.current === renewal) renewalPromiseRef.current = null;
    });
    return renewal;
  }, [clearSession, persistSession, validateInternalAccess]);

  const logout = useCallback(async () => {
    const current = SessionService.load();
    try {
      if (current) await AuthService.logout(current.sessionUuid, current.refreshToken);
    } catch {
      // El cierre local siempre debe completarse aunque el backend no responda.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    const initialize = async () => {
      const stored = SessionService.load();
      if (!stored || SessionService.isExpired(stored)) {
        clearSession();
        setIsInitializing(false);
        return;
      }
      try {
        const me = await AuthService.me();
        validateInternalAccess(me.actorType, me.roles || []);
        persistSession({
          token: stored.accessToken,
          refreshToken: stored.refreshToken,
          sessionUuid: stored.sessionUuid,
          expiresInSeconds: Math.max(1, Math.round((stored.expiresAt - Date.now()) / 1000)),
          me,
        });
      } catch {
        clearSession();
      } finally {
        setIsInitializing(false);
      }
    };
    initialize();
  }, [clearSession, persistSession, validateInternalAccess]);

  useEffect(() => {
    const onExpired = () => clearSession();
    window.addEventListener('banquito:session-expired', onExpired);
    return () => window.removeEventListener('banquito:session-expired', onExpired);
  }, [clearSession]);

  useEffect(() => {
    if (!session) return;
    const check = async () => {
      const remaining = session.expiresAt - Date.now();
      if (remaining <= 0) {
        const renewed = await renewSession();
        if (!renewed) clearSession();
      } else if (remaining <= config.sessionWarningSeconds * 1000) {
        setSessionWarning(true);
      }
    };
    check();
    const interval = window.setInterval(check, 15000);
    return () => window.clearInterval(interval);
  }, [session, renewSession, clearSession]);

  const value = useMemo<AuthContextType>(() => ({
    user,
    token: session?.accessToken || null,
    login,
    logout,
    renewSession,
    isAuthenticated: !!user && !!session && !SessionService.isExpired(session),
    isInitializing,
    sessionExpiresAt: session?.expiresAt || null,
    sessionWarning,
    hasRole: (roles) => !!user && roles.some((role) => user.uiRoles.includes(role)),
    hasBackendRole: (roles) => !!user && roles.some((role) => user.roles.includes(role)),
    hasScope: (scopes) => !!user && scopes.every((scope) => user.scopes.includes(scope)),
  }), [user, session, login, logout, renewSession, isInitializing, sessionWarning]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  return context;
};
