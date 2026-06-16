import { useEffect, useMemo, useState } from 'react';
import { Badge } from '../ui/badge';
import { ClienteService, getNombreCompleto, ClienteDetalleResponse, ClienteResponse } from '../../services/clienteService';
import { statusClass, statusLabel } from '../../utils/formatters';
import { Card, CardContent } from '../ui/card';
import { Search, UserCheck, Users, UserX } from 'lucide-react';

interface Props { navigate: (screen: string, id?: string) => void; }
const PAGE_SIZE_OPTIONS = [10, 20, 50];
const isActive = (status?: string) => ['ACTIVO','ACTIVE','ACTIVA'].includes(String(status||'').toUpperCase());

export default function ClienteNaturalLista({ navigate }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [clientes, setClientes] = useState<ClienteResponse[]>([]);
  const [detalles, setDetalles] = useState<Record<string, ClienteDetalleResponse>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagina, setPagina] = useState(0);
  const [porPagina, setPorPagina] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true); setError(null);
      try {
        const response = await ClienteService.listarPaginado({ customerType:'NATURAL', status:estado || undefined, search:busqueda.trim() || undefined, page:pagina, size:porPagina });
        const rows = response.customers || [];
        setClientes(rows); setTotal(response.total || 0); setTotalPaginas(Math.max(1,response.totalPages || 1));
        const detailResults = await Promise.allSettled(rows.map(row => ClienteService.obtenerPorUuid(row.customerUuid)));
        const next: Record<string, ClienteDetalleResponse> = {};
        detailResults.forEach((result,index)=>{ if(result.status==='fulfilled') next[rows[index].customerUuid]=result.value; });
        setDetalles(next);
      } catch (err:any) { setError(err?.message || 'No fue posible cargar las personas naturales.'); }
      finally { setLoading(false); }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [busqueda, estado, pagina, porPagina]);

  useEffect(()=>setPagina(0),[busqueda,estado,porPagina]);
  const activos = useMemo(()=>clientes.filter(c=>isActive(c.status)).length,[clientes]);
  const inactivos = clientes.length-activos;

  return <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
    <div className="flex flex-wrap justify-between gap-4 mb-6"><div><p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Clientes y cuentas</p><h1 className="text-3xl font-bold text-[#062A66]">Personas naturales</h1><p className="text-slate-600 mt-1">Consulta y administración de clientes individuales.</p></div><button onClick={()=>navigate('cliente-natural-nuevo')} className="px-5 py-2.5 bg-[#062A66] text-white rounded-xl font-bold">+ Nuevo cliente</button></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5"><Metric icon={Users} label="Resultados" value={total}/><Metric icon={UserCheck} label="Activos en esta página" value={activos}/><Metric icon={UserX} label="Otros estados" value={inactivos}/></div>
    {error&&<div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800">{error}</div>}
    <Card className="border-slate-200"><CardContent className="p-0">
      <div className="p-4 border-b flex flex-col md:flex-row gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-3 w-4 h-4 text-slate-400"/><input value={busqueda} onChange={e=>setBusqueda(e.target.value)} placeholder="Buscar por cédula, pasaporte o nombre" className="w-full pl-9 pr-3 py-2.5 border rounded-lg"/></div><select value={estado} onChange={e=>setEstado(e.target.value)} className="px-3 py-2.5 border rounded-lg"><option value="">Todos los estados</option><option value="ACTIVO">Activos</option><option value="INACTIVO">Inactivos</option><option value="SUSPENDIDO">Suspendidos</option></select></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[960px]"><thead><tr className="bg-slate-50 border-b"><th className="p-3 text-left">Identificación</th><th className="p-3 text-left">Cliente</th><th className="p-3 text-left">Segmento</th><th className="p-3 text-left">Contacto</th><th className="p-3 text-left">Estado</th><th className="p-3 text-left">Acción</th></tr></thead><tbody>
        {loading?<tr><td colSpan={6} className="p-10 text-center text-slate-500">Cargando clientes...</td></tr>:clientes.length===0?<tr><td colSpan={6} className="p-10 text-center text-slate-500">No se encontraron personas naturales.</td></tr>:clientes.map(c=>{const d=detalles[c.customerUuid];return <tr key={c.customerUuid} className="border-b hover:bg-blue-50/30"><td className="p-3 font-mono text-sm">{c.identification}</td><td className="p-3"><p className="font-semibold text-[#062A66]">{getNombreCompleto(c)}</p><p className="text-xs text-slate-500">{c.identificationType}</p></td><td className="p-3 text-sm">{d?.subtypeCode || 'No disponible'}</td><td className="p-3 text-sm"><p>{d?.email || 'Sin correo'}</p><p className="text-slate-500">{d?.mobilePhone || 'Sin teléfono'}</p></td><td className="p-3"><Badge className={statusClass(c.status)}>{statusLabel(c.status)}</Badge></td><td className="p-3"><button onClick={()=>navigate('cliente-ficha',c.customerUuid)} className="text-[#062A66] font-semibold hover:underline">Ver ficha</button></td></tr>})}
      </tbody></table></div>
      <div className="p-4 border-t bg-slate-50 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="text-sm text-slate-600">Registros:</span><select value={porPagina} onChange={e=>setPorPagina(Number(e.target.value))} className="border rounded px-2 py-1">{PAGE_SIZE_OPTIONS.map(n=><option key={n}>{n}</option>)}</select></div><span className="text-sm text-slate-600">Página {pagina+1} de {totalPaginas}</span><div className="flex gap-2"><button disabled={pagina===0} onClick={()=>setPagina(p=>Math.max(0,p-1))} className="px-3 py-1.5 border rounded disabled:opacity-40">Anterior</button><button disabled={pagina+1>=totalPaginas} onClick={()=>setPagina(p=>p+1)} className="px-3 py-1.5 border rounded disabled:opacity-40">Siguiente</button></div></div>
    </CardContent></Card>
  </div>;
}
function Metric({icon:Icon,label,value}:{icon:any;label:string;value:number}){return <Card className="border-slate-200"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-blue-50 text-[#062A66] flex items-center justify-center"><Icon className="w-5 h-5"/></div><div><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-bold text-[#062A66]">{value.toLocaleString('es-EC')}</p></div></CardContent></Card>}
