import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowUpFromLine, Building2, CalendarClock, CreditCard, FileSearch, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuditoriaService, AuditoriaEventoResponse, MetricsResponse } from '../services/auditoriaService';
import { AccountingService, AccountingDateResponse } from '../services/accountingService';
import { formatDateTime, humanizeCode, statusClass } from '../utils/formatters';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

interface DashboardProps { navigate: (screen: string, data?: any) => void; }
const displayMetric = (value: unknown) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('es-EC') : 'No disponible';

export default function Dashboard({ navigate }: DashboardProps) {
  const { user, hasRole } = useAuth();
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [events, setEvents] = useState<AuditoriaEventoResponse[]>([]);
  const [accountingDate, setAccountingDate] = useState<AccountingDateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    const tasks: Promise<unknown>[] = [
      AuditoriaService.obtenerMetricas().then(setMetrics),
      AuditoriaService.listarRecientes(6).then(setEvents).catch(() => setEvents([])),
    ];
    if (hasRole(['ADMIN_CORE', 'OPERADOR_CONTABLE'])) tasks.push(AccountingService.obtenerFechaActual().then(setAccountingDate).catch(() => setAccountingDate(null)));
    try { await Promise.all(tasks); }
    catch (err: any) { setError(err?.message || 'No fue posible cargar el resumen operativo.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const cards = useMemo(() => [
    { label: 'Sucursales activas', value: metrics ? `${displayMetric(metrics.activeBranches)} de ${displayMetric(metrics.totalBranches)}` : '—', icon: Building2, tone: 'blue' },
    { label: 'Usuarios Core activos', value: metrics ? `${displayMetric(metrics.activeCoreUsers)} de ${displayMetric(metrics.totalCoreUsers)}` : '—', icon: Users, tone: 'emerald' },
    { label: 'Eventos auditados', value: metrics ? displayMetric(metrics.totalAuditEvents) : '—', icon: ShieldCheck, tone: 'violet' },
    { label: 'Eventos pendientes de envío', value: metrics ? displayMetric(metrics.pendingOutboxEvents) : '—', icon: Activity, tone: metrics?.pendingOutboxEvents ? 'amber' : 'emerald' },
  ], [metrics]);

  const quickActions = [
    ...(hasRole(['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE']) ? [
      { label: 'Buscar cliente o cuenta', description: 'Atención integral en un solo punto', screen: 'clientes-busqueda', icon: Search, primary: true },
      { label: 'Registrar depósito', description: 'Ingreso de efectivo por ventanilla', screen: 'deposito-cajero', icon: ArrowDownToLine },
      { label: 'Registrar retiro', description: 'Salida de efectivo con validación de saldo', screen: 'retiro-cajero', icon: ArrowUpFromLine },
    ] : []),
    ...(hasRole(['ADMIN_CORE', 'SUPERVISOR_AGENCIA']) ? [{ label: 'Administrar cuentas', description: 'Apertura, estados y configuración', screen: 'cuentas', icon: CreditCard }] : []),
    ...(hasRole(['ADMIN_CORE', 'AUDITOR']) ? [{ label: 'Consultar auditoría', description: 'Trazabilidad de eventos del Core', screen: 'auditoria', icon: FileSearch }] : []),
  ];

  const dateValue = accountingDate?.accountingDate || accountingDate?.date;
  const primaryRole = user?.uiRoles[0] || 'ADMIN_CORE';
  const styles: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700 border-blue-100', emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100', violet: 'bg-violet-50 text-violet-700 border-violet-100',
  };

  return <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-7">
      <div><p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Banco BanQuito</p><h1 className="text-2xl md:text-3xl font-bold text-[#062A66] mt-1">Panel operativo</h1><p className="text-slate-600 mt-1">Bienvenido, <span className="font-semibold">{user?.username}</span>. Funciones habilitadas para {humanizeCode(primaryRole)}.</p></div>
      <div className="flex items-center gap-3">{dateValue && <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm"><div className="flex items-center gap-2 text-xs text-slate-500"><CalendarClock className="w-4 h-4 text-[#D4A62A]" />Fecha contable activa</div><p className="font-bold text-[#062A66] mt-1">{String(dateValue)}</p></div>}<button onClick={load} disabled={loading} className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#062A66] flex items-center justify-center hover:bg-slate-50 disabled:opacity-50" aria-label="Actualizar dashboard"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button></div>
    </div>
    {error && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 flex items-center justify-between gap-4"><span>{error}</span><button onClick={load} className="font-semibold underline">Reintentar</button></div>}
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-7">{cards.map(card => { const Icon=card.icon; return <Card key={card.label} className="border-slate-200 shadow-sm"><CardContent className="p-5 flex items-center gap-4"><div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${styles[card.tone]}`}><Icon className="w-6 h-6" /></div><div className="min-w-0"><p className="text-xs text-slate-500">{card.label}</p><p className="text-xl md:text-2xl font-bold text-[#062A66] truncate">{loading ? '—' : card.value}</p></div></CardContent></Card>; })}</div>
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      <Card className="xl:col-span-3 border-slate-200 shadow-sm"><CardHeader><CardTitle className="text-[#062A66] text-lg">Accesos rápidos</CardTitle></CardHeader><CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">{quickActions.map(action => { const Icon=action.icon; return <button key={action.screen} onClick={()=>navigate(action.screen)} className={`text-left rounded-xl border p-4 flex items-start gap-3 transition-all hover:-translate-y-0.5 hover:shadow-sm ${action.primary?'bg-[#062A66] text-white border-[#062A66]':'bg-white text-[#062A66] border-slate-200 hover:border-[#D4A62A]'}`}><div className={`w-10 h-10 rounded-lg flex items-center justify-center ${action.primary?'bg-white/10':'bg-[#062A66]/5'}`}><Icon className="w-5 h-5" /></div><div><p className="font-bold">{action.label}</p><p className={`text-xs mt-1 ${action.primary?'text-blue-100':'text-slate-500'}`}>{action.description}</p></div></button>; })}</CardContent></Card>
      <Card className="xl:col-span-2 border-slate-200 shadow-sm"><CardHeader><CardTitle className="text-[#062A66] text-lg">Actividad reciente</CardTitle></CardHeader><CardContent>{events.length===0?<p className="text-sm text-slate-500 py-8 text-center">No hay eventos recientes disponibles.</p>:<div className="space-y-3">{events.map(event=><div key={String(event.id)} className="border-b border-slate-100 pb-3 last:border-none"><div className="flex items-start justify-between gap-3"><p className="text-sm font-semibold text-slate-800">{humanizeCode(event.accion)} · {humanizeCode(event.entidad)}</p><span className={`text-[11px] px-2 py-0.5 rounded-full border ${statusClass(event.resultado)}`}>{humanizeCode(event.resultado)}</span></div><p className="text-xs text-slate-500 mt-1">{humanizeCode(event.modulo)} · {formatDateTime(event.fechaEvento)}</p></div>)}</div>}</CardContent></Card>
    </div>
    {hasRole(['CAJERO']) && <div className="mt-6 bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-900 flex items-start gap-3"><Building2 className="w-5 h-5 mt-0.5" /><div><p className="font-bold">Modo Ventanilla</p><p>Antes de procesar efectivo, confirme titular, estado de cuenta, monto y referencia. Los comprobantes utilizan la referencia oficial retornada por el Core.</p></div></div>}
  </div>;
}
