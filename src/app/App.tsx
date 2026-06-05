import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { config } from './config/env';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import DashboardEmpresa from './components/DashboardEmpresa';
import Header from './components/Header';
import { LogOut, ChevronDown, ChevronRight, LayoutDashboard, Users, Building2, Settings, Calendar, Search, User, Building, CreditCard, ArrowDown, ArrowUp, ArrowRightLeft, FileSearch, FileText } from 'lucide-react';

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
import TransaccionDebito from './components/modulo8/TransaccionDebito';
import TransaccionCredito from './components/modulo8/TransaccionCredito';
import TransaccionTransferencia from './components/modulo8/TransaccionTransferencia';
import TransaccionConsulta from './components/modulo8/TransaccionConsulta';
import CuentasInstitucionalesList from './components/modulo9/CuentasInstitucionalesList';
import FeriadosCalendario from './components/modulo10/FeriadosCalendario';
import ParametrosList from './components/modulo11/ParametrosList';
import AuditoriaBitacora from './components/modulo12/AuditoriaBitacora';

function AppContent() {
  const { user, logout, isAuthenticated, hasRole } = useAuth();
  const [currentScreen, setCurrentScreen] = useState('dashboard');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    'ADMINISTRACIÓN': false,
    'OPERACIONES': false,
    'TRANSACCIONES': false,
    'CONTABILIDAD': false,
    'AUDITORÍA': false,
  });

  useEffect(() => {
    if (isAuthenticated && hasRole(['EMPRESA']) && currentScreen !== 'empresa-dashboard') {
      setCurrentScreen('empresa-dashboard');
    }
  }, [isAuthenticated, hasRole, currentScreen, user]);

  const navigate = (screen: string, id?: string) => {
    if (hasRole(['EMPRESA'])) {
      if (screen === 'empresa-dashboard') {
        setCurrentScreen('empresa-dashboard');
      }
      return;
    }
    setCurrentScreen(screen);
    if (id) setSelectedId(id);
  };

  const toggleSection = (sectionLabel: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionLabel]: !prev[sectionLabel]
    }));
  };

  if (!isAuthenticated) {
    return <Login />;
  }

  if (hasRole(['EMPRESA'])) {
    return (
      <div className="size-full flex bg-gray-50">
        <aside className="w-64 bg-[#0D1B4B] text-white flex flex-col flex-shrink-0" style={{ minHeight: '100vh' }}>
          <div className="p-6 border-b border-white/10 flex-shrink-0">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-[#C9A84C] rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-lg font-bold text-[#0D1B4B]">{config.appName.substring(0, 2).toUpperCase()}</span>
              </div>
              <div>
                <h1 className="text-lg font-semibold">{config.appName}</h1>
                <p className="text-xs text-white/70">{config.appSubtitle}</p>
              </div>
            </div>
          </div>

          <nav
            className="flex-1 p-4 overflow-y-auto"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: 'rgba(201,168,76,0.4) transparent',
            }}
          >
            <div className="mt-6 mb-2 px-2">
              <p className="text-xs font-semibold text-white/50 uppercase tracking-wider">BANCA WEB</p>
            </div>
            <button
              onClick={() => navigate('empresa-dashboard')}
              className={`w-full text-left px-4 py-3 rounded-lg mb-1 transition-colors text-sm ${
                currentScreen === 'empresa-dashboard' ? 'bg-[#C9A84C] text-[#0D1B4B] font-semibold' : 'hover:bg-white/10'
              }`}
            >
              Dashboard Corporativo
            </button>
          </nav>

          <div className="p-4 border-t border-white/10 flex-shrink-0">
            <div className="text-sm mb-3">
              <p className="font-medium">{user?.nombreCompleto}</p>
              <p className="text-white/70 text-xs mt-1">{user?.rol}</p>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors text-sm"
            >
              <LogOut className="w-4 h-4" />
              Cerrar Sesión
            </button>
          </div>
        </aside>

        <main className="flex-1 overflow-auto">
          <DashboardEmpresa navigate={navigate} />
        </main>
      </div>
    );
  }

  const menuItems = [
    { key: 'dashboard', label: 'Dashboard', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE', 'AUDITOR'], icon: LayoutDashboard },

    { divider: true, label: 'ADMINISTRACIÓN', roles: ['ADMIN_CORE'], section: 'ADMINISTRACIÓN', icon: Settings },
    { key: 'usuarios-core', label: 'Usuarios Core', roles: ['ADMIN_CORE'], section: 'ADMINISTRACIÓN', icon: Users },
    { key: 'sucursales', label: 'Sucursales', roles: ['ADMIN_CORE'], section: 'ADMINISTRACIÓN', icon: Building2 },
    { key: 'parametros', label: 'Parámetros', roles: ['ADMIN_CORE'], section: 'ADMINISTRACIÓN', icon: Settings },
    { key: 'feriados', label: 'Feriados', roles: ['ADMIN_CORE'], section: 'ADMINISTRACIÓN', icon: Calendar },

    { divider: true, label: 'OPERACIONES', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'OPERACIONES', icon: Search },
    { key: 'clientes-busqueda', label: 'Buscar Cliente', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'OPERACIONES', icon: Search },
    { key: 'clientes-naturales', label: 'Clientes Naturales', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'OPERACIONES', icon: User },
    { key: 'clientes-juridicos', label: 'Clientes Jurídicos', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'OPERACIONES', icon: Building },
    { key: 'cuentas', label: 'Cuentas', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'OPERACIONES', icon: CreditCard },

    { divider: true, label: 'TRANSACCIONES', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'TRANSACCIONES', icon: ArrowRightLeft },
    { key: 'transaccion-debito', label: 'Débito Manual', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'TRANSACCIONES', icon: ArrowDown },
    { key: 'transaccion-credito', label: 'Crédito Manual', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'TRANSACCIONES', icon: ArrowUp },
    { key: 'transaccion-transferencia', label: 'Transferencia', roles: ['SUPERVISOR_AGENCIA', 'ADMIN_CORE'], section: 'TRANSACCIONES', icon: ArrowRightLeft },
    { key: 'transaccion-consulta', label: 'Consultar Transacción', roles: ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE', 'AUDITOR'], section: 'TRANSACCIONES', icon: FileSearch },

    { divider: true, label: 'CONTABILIDAD', roles: ['AUDITOR', 'ADMIN_CORE'], section: 'CONTABILIDAD', icon: Building2 },
    { key: 'cuentas-institucionales', label: 'Cuentas Institucionales', roles: ['AUDITOR', 'ADMIN_CORE'], section: 'CONTABILIDAD', icon: Building2 },

    { divider: true, label: 'AUDITORÍA', roles: ['AUDITOR', 'ADMIN_CORE'], section: 'AUDITORÍA', icon: FileText },
    { key: 'auditoria', label: 'Bitácora de Eventos', roles: ['AUDITOR', 'ADMIN_CORE'], section: 'AUDITORÍA', icon: FileText },
  ];

  const renderScreen = () => {
    switch (currentScreen) {
      case 'dashboard': return <Dashboard navigate={navigate} />;

      case 'usuarios-core': return <UsuariosCoreList navigate={navigate} />;

      case 'sucursales': return <SucursalesList navigate={navigate} />;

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

      case 'transaccion-debito': return <TransaccionDebito navigate={navigate} />;
      case 'transaccion-credito': return <TransaccionCredito navigate={navigate} />;
      case 'transaccion-transferencia': return <TransaccionTransferencia navigate={navigate} />;
      case 'transaccion-consulta': return <TransaccionConsulta navigate={navigate} />;

      case 'cuentas-institucionales': return <CuentasInstitucionalesList navigate={navigate} />;

      case 'feriados': return <FeriadosCalendario navigate={navigate} />;

      case 'parametros': return <ParametrosList navigate={navigate} />;

      case 'auditoria': return <AuditoriaBitacora navigate={navigate} />;

      default: return <Dashboard navigate={navigate} />;
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-[#062A66] text-white flex flex-col flex-shrink-0">
          <nav
            className="flex-1 p-4 overflow-y-auto space-y-3"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: 'rgba(212, 166, 42, 0.4) transparent',
            }}
          >
            {menuItems.map((item, index) => {
              if ('divider' in item && item.divider) {
                if (!hasRole(item.roles as any)) return null;
                const sectionLabel = item.label;
                const isExpanded = expandedSections[sectionLabel] || false;
                const SectionIcon = (item as any).icon;
                return (
                  <div key={index} className="border border-[#D4A62A]/30 rounded-lg overflow-hidden bg-white/5">
                    <button
                      onClick={() => toggleSection(sectionLabel)}
                      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        {SectionIcon && <SectionIcon className="w-4 h-4 text-[#D4A62A]" />}
                        <p className="text-xs font-semibold text-[#D4A62A] uppercase tracking-wider">{sectionLabel}</p>
                      </div>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[#D4A62A]" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#D4A62A]" />
                      )}
                    </button>
                    {isExpanded && (
                      <div className="border-t border-[#D4A62A]/20 px-2 py-2 space-y-1">
                        {menuItems
                          .filter((mi) => (mi as any).section === sectionLabel && 'key' in mi)
                          .map((subItem) => {
                            if (!hasRole(subItem.roles as any)) return null;
                            const Icon = (subItem as any).icon;
                            return (
                              <button
                                key={subItem.key}
                                onClick={() => subItem.key && navigate(subItem.key)}
                                className={`w-full text-left px-3 py-2 rounded-md transition-colors text-sm border flex items-center gap-2 ${
                                  currentScreen === subItem.key
                                    ? 'bg-[#D4A62A] text-[#062A66] font-semibold border-[#D4A62A]'
                                    : 'border-white/10 hover:bg-white/10 hover:border-white/20'
                                }`}
                              >
                                {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
                                {subItem.label}
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                );
              }

              if (!hasRole(item.roles as any)) return null;

              const sectionLabel = (item as any).section;
              if (sectionLabel) return null; // Los items con sección se renderizan dentro del acordeón

              const Icon = (item as any).icon;
              return (
                <button
                  key={item.key}
                  onClick={() => item.key && navigate(item.key)}
                  className={`w-full text-left px-4 py-3 rounded-lg mb-1 transition-colors text-sm border flex items-center gap-2 ${
                    currentScreen === item.key
                      ? 'bg-[#D4A62A] text-[#062A66] font-semibold border-[#D4A62A]'
                      : 'border-white/10 hover:bg-white/10 hover:border-white/20'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 overflow-auto">
          {renderScreen()}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
