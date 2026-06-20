import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine, ArrowUpFromLine, BookOpen, Building2, CalendarDays, ChevronDown,
  ChevronRight, CreditCard, FileSearch, Landmark, LayoutDashboard, Menu, Search,
  Settings, ShieldCheck, Users, X,
} from 'lucide-react';
import { AuthProvider, UiRole, useAuth } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import PageLoader from './components/PageLoader';
import Login from './components/Login';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import Catalogos from './components/Catalogos';
import ContabilidadPanel from './components/ContabilidadPanel';
import UsuariosCoreList from './components/modulo2/UsuariosCoreList';
import SucursalesList from './components/modulo4/SucursalesList';
import ClienteNaturalLista from './components/modulo5/ClienteNaturalLista';
import ClienteJuridicoLista from './components/modulo5/ClienteJuridicoLista';
import ClientesBusqueda from './components/modulo5/ClientesBusqueda';
import ClienteFicha from './components/modulo5/ClienteFicha';
import ClienteNaturalForm from './components/modulo5/ClienteNaturalForm';
import ClienteJuridicoForm from './components/modulo5/ClienteJuridicoForm';
import DepositoCajero from './components/modulo5/DepositoCajero';
import RetiroCajero from './components/modulo5/RetiroCajero';
import CuentasList from './components/modulo6/CuentasList';
import CuentaFicha from './components/modulo6/CuentaFicha';
import CuentaAperturaForm from './components/modulo6/CuentaAperturaForm';
import TransaccionConsulta from './components/modulo8/TransaccionConsulta';
import CuentasInstitucionalesList from './components/modulo9/CuentasInstitucionalesList';
import JournalEntriesPanel from './components/modulo9/JournalEntriesPanel';
import FeriadosCalendario from './components/modulo10/FeriadosCalendario';
import ParametrosList from './components/modulo11/ParametrosList';
import AuditoriaBitacora from './components/modulo12/AuditoriaBitacora';

interface MenuItem {
  key: string;
  label: string;
  section?: string;
  roles: UiRole[];
  icon: any;
}

const menuItems: MenuItem[] = [
  { key: 'dashboard', label: 'Panel operativo', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE', 'OPERADOR_CONTABLE', 'AUDITOR'], icon: LayoutDashboard },

  { key: 'clientes-busqueda', label: 'Buscar cliente o cuenta', section: 'VENTANILLA', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'], icon: Search },
  { key: 'deposito-cajero', label: 'Depósito en efectivo', section: 'VENTANILLA', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'], icon: ArrowDownToLine },
  { key: 'retiro-cajero', label: 'Retiro en efectivo', section: 'VENTANILLA', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'], icon: ArrowUpFromLine },
  { key: 'transaccion-consulta', label: 'Consultar transacción', section: 'VENTANILLA', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE', 'AUDITOR'], icon: FileSearch },

  { key: 'clientes-naturales', label: 'Personas naturales', section: 'CLIENTES Y CUENTAS', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], icon: Users },
  { key: 'clientes-juridicos', label: 'Empresas', section: 'CLIENTES Y CUENTAS', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], icon: Building2 },
  { key: 'cuentas', label: 'Cuentas bancarias', section: 'CLIENTES Y CUENTAS', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], icon: CreditCard },

  { key: 'usuarios-core', label: 'Usuarios e identidad', section: 'ADMINISTRACIÓN', roles: ['ADMIN_CORE'], icon: Users },
  { key: 'sucursales', label: 'Sucursales', section: 'ADMINISTRACIÓN', roles: ['ADMIN_CORE'], icon: Building2 },
  { key: 'catalogos', label: 'Catálogos', section: 'ADMINISTRACIÓN', roles: ['ADMIN_CORE'], icon: BookOpen },
  { key: 'parametros', label: 'Parámetros', section: 'ADMINISTRACIÓN', roles: ['ADMIN_CORE'], icon: Settings },
  { key: 'feriados', label: 'Feriados y calendario', section: 'ADMINISTRACIÓN', roles: ['ADMIN_CORE'], icon: CalendarDays },

  { key: 'contabilidad', label: 'Jornada y balance', section: 'CONTABILIDAD', roles: ['ADMIN_CORE', 'OPERADOR_CONTABLE'], icon: Landmark },
  { key: 'asientos-contables', label: 'Asientos contables', section: 'CONTABILIDAD', roles: ['ADMIN_CORE', 'OPERADOR_CONTABLE'], icon: BookOpen },
  { key: 'cuentas-institucionales', label: 'Plan de cuentas', section: 'CONTABILIDAD', roles: ['ADMIN_CORE', 'OPERADOR_CONTABLE', 'AUDITOR'], icon: Landmark },

  { key: 'auditoria', label: 'Bitácora de eventos', section: 'AUDITORÍA', roles: ['ADMIN_CORE', 'AUDITOR'], icon: ShieldCheck },
];

const sections = [
  { label: 'VENTANILLA', icon: CreditCard },
  { label: 'CLIENTES Y CUENTAS', icon: Users },
  { label: 'ADMINISTRACIÓN', icon: Settings },
  { label: 'CONTABILIDAD', icon: Landmark },
  { label: 'AUDITORÍA', icon: ShieldCheck },
];

const detailScreenRoles: Record<string, UiRole[]> = {
  'cliente-ficha': ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'],
  'cliente-natural-nuevo': ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'],
  'cliente-juridico-nuevo': ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'],
  'cuenta-ficha': ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'],
  'cuenta-nueva': ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'],
};

const initialExpandedSections: Record<string, boolean> = {
  VENTANILLA: true,
  'CLIENTES Y CUENTAS': true,
  ADMINISTRACIÓN: false,
  CONTABILIDAD: false,
  AUDITORÍA: false,
};

function AppContent() {
  const { user, isAuthenticated, isInitializing, hasRole, sessionWarning, renewSession, logout } = useAuth();
  const [screen, setScreen] = useState('dashboard');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(initialExpandedSections);
  const previousSubjectRef = useRef<string | null>(null);

  const allowedItems = useMemo(() => menuItems.filter((item) => hasRole(item.roles)), [user, hasRole]);

  const canAccessScreen = useCallback((target: string) => {
    const definition = menuItems.find((item) => item.key === target);
    if (definition) return hasRole(definition.roles);
    const detailRoles = detailScreenRoles[target];
    return Boolean(detailRoles && hasRole(detailRoles));
  }, [hasRole]);

  const resetNavigation = useCallback(() => {
    setScreen('dashboard');
    setSelectedId(null);
    setMenuOpen(false);
    setExpanded(initialExpandedSections);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      previousSubjectRef.current = null;
      resetNavigation();
      return;
    }

    const currentSubject = user?.subject || user?.username || null;
    if (previousSubjectRef.current !== currentSubject) {
      resetNavigation();
      previousSubjectRef.current = currentSubject;
    }
  }, [isAuthenticated, user?.subject, user?.username, resetNavigation]);

  useEffect(() => {
    if (isAuthenticated && !canAccessScreen(screen)) {
      resetNavigation();
    }
  }, [isAuthenticated, screen, user?.uiRoles, canAccessScreen, resetNavigation]);

  const navigate = (target: string, id?: string) => {
    if (!canAccessScreen(target)) {
      resetNavigation();
      return;
    }
    setScreen(target);
    setSelectedId(id || null);
    setMenuOpen(false);
  };

  if (isInitializing) return <PageLoader label="Validando sesión operativa..." />;
  if (!isAuthenticated) return <Login />;

  const renderScreen = () => {
    // Defensa en profundidad: una pantalla heredada de otra sesión nunca se monta,
    // ni siquiera durante el render previo al efecto que restablece la navegación.
    const effectiveScreen = canAccessScreen(screen) ? screen : 'dashboard';
    switch (effectiveScreen) {
      case 'dashboard': return <Dashboard navigate={navigate} />;
      case 'clientes-busqueda': return <ClientesBusqueda navigate={navigate} />;
      case 'clientes-naturales': return <ClienteNaturalLista navigate={navigate} />;
      case 'clientes-juridicos': return <ClienteJuridicoLista navigate={navigate} />;
      case 'cliente-ficha': return <ClienteFicha navigate={navigate} clienteId={selectedId} />;
      case 'cliente-natural-nuevo': return <ClienteNaturalForm navigate={navigate} />;
      case 'cliente-juridico-nuevo': return <ClienteJuridicoForm navigate={navigate} />;
      case 'deposito-cajero': return <DepositoCajero navigate={navigate} clienteId={selectedId} />;
      case 'retiro-cajero': return <RetiroCajero navigate={navigate} clienteId={selectedId} />;
      case 'cuentas': return <CuentasList navigate={navigate} />;
      case 'cuenta-ficha': return <CuentaFicha navigate={navigate} numeroCuenta={selectedId || ''} />;
      case 'cuenta-nueva': return <CuentaAperturaForm navigate={navigate} clienteId={selectedId || ''} />;
      case 'transaccion-consulta': return <TransaccionConsulta navigate={navigate} />;
      case 'usuarios-core': return <UsuariosCoreList navigate={navigate} />;
      case 'sucursales': return <SucursalesList navigate={navigate} />;
      case 'catalogos': return <Catalogos />;
      case 'parametros': return <ParametrosList navigate={navigate} />;
      case 'feriados': return <FeriadosCalendario navigate={navigate} />;
      case 'contabilidad': return <ContabilidadPanel />;
      case 'asientos-contables': return <JournalEntriesPanel />;
      case 'cuentas-institucionales': return <CuentasInstitucionalesList navigate={navigate} />;
      case 'auditoria': return <AuditoriaBitacora navigate={navigate} />;
      default: return <Dashboard navigate={navigate} />;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      <Header onToggleMenu={() => setMenuOpen((current) => !current)} />
      <div className="flex flex-1 min-h-0">
        {menuOpen && <button className="fixed inset-0 bg-black/30 z-30 md:hidden" onClick={() => setMenuOpen(false)} aria-label="Cerrar menú" />}
        <aside className={`fixed md:static inset-y-0 left-0 z-40 mt-0 md:mt-0 w-72 bg-[#062A66] text-white flex flex-col transform transition-transform md:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-white/10"><span className="font-bold">Menú operativo</span><button onClick={() => setMenuOpen(false)}><X className="w-5 h-5" /></button></div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-2">
            {allowedItems.filter((item) => !item.section).map((item) => {
              const Icon = item.icon;
              return <button key={item.key} onClick={() => navigate(item.key)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${screen === item.key ? 'bg-[#D4A62A] text-[#041E4D]' : 'hover:bg-white/10'}`}><Icon className="w-4 h-4" />{item.label}</button>;
            })}
            {sections.map(({ label, icon: SectionIcon }) => {
              const items = allowedItems.filter((item) => item.section === label);
              if (!items.length) return null;
              const open = expanded[label];
              return <div key={label} className="rounded-xl border border-white/10 overflow-hidden bg-white/[0.03]"><button onClick={() => setExpanded((current) => ({ ...current, [label]: !open }))} className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/10"><span className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#E4C96B]"><SectionIcon className="w-4 h-4" />{label}</span>{open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}</button>{open && <div className="border-t border-white/10 p-2 space-y-1">{items.map((item) => { const Icon = item.icon; return <button key={item.key} onClick={() => navigate(item.key)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left ${screen === item.key ? 'bg-[#D4A62A] text-[#041E4D] font-bold' : 'hover:bg-white/10'}`}><Icon className="w-4 h-4" />{item.label}</button>; })}</div>}</div>;
            })}
          </nav>
          <div className="p-4 border-t border-white/10 text-xs text-blue-100"><p className="font-semibold text-white">{user?.username}</p><p className="mt-1">Roles: {user?.roles.join(', ')}</p></div>
        </aside>
        <main className="flex-1 overflow-auto min-w-0">{renderScreen()}</main>
      </div>

      {sessionWarning && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6"><h2 className="text-xl font-bold text-[#062A66]">La sesión está por expirar</h2><p className="text-slate-600 mt-2">Por seguridad, renueve su sesión para continuar trabajando o cierre el portal.</p><div className="flex gap-3 mt-6"><button onClick={() => logout()} className="flex-1 px-4 py-2.5 border border-slate-300 rounded-lg font-semibold">Cerrar sesión</button><button onClick={() => renewSession()} className="flex-1 px-4 py-2.5 bg-[#062A66] text-white rounded-lg font-semibold">Continuar sesión</button></div></div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return <ErrorBoundary><AuthProvider><AppContent /></AuthProvider></ErrorBoundary>;
}
