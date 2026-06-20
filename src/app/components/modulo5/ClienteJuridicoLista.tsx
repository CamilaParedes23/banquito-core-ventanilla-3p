import { useEffect, useMemo, useState } from 'react';
import { Badge } from '../ui/badge';
import { ClienteService, ClienteDetalleResponse, ClienteResponse } from '../../services/clienteService';
import { humanizeCode, statusClass, statusLabel } from '../../utils/formatters';
import { Card, CardContent } from '../ui/card';
import { Building2, Search, ShieldCheck, WalletCards } from 'lucide-react';

interface Props {
  navigate: (screen: string, id?: string) => void;
}

const isActive = (status?: string) => ['ACTIVO', 'ACTIVE', 'ACTIVA'].includes(String(status || '').toUpperCase());

export default function ClienteJuridicoLista({ navigate }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [mass, setMass] = useState('');
  const [rows, setRows] = useState<ClienteResponse[]>([]);
  const [details, setDetails] = useState<Record<string, ClienteDetalleResponse>>({});
  const [subtypeNames, setSubtypeNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    ClienteService.listarSubtipos('JURIDICO')
      .then((items) => {
        const names: Record<string, string> = {};
        items.forEach((item) => {
          if (item.code) names[item.code] = item.name || item.description || humanizeCode(item.code);
        });
        setSubtypeNames(names);
      })
      .catch(() => setSubtypeNames({}));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await ClienteService.listarPaginado({
          customerType: 'JURIDICO',
          status: status || undefined,
          search: search.trim() || undefined,
          page,
          size,
        });

        let data = response.customers || [];
        if (mass === 'SI') data = data.filter((customer) => customer.massPaymentsEnabled);
        if (mass === 'NO') data = data.filter((customer) => !customer.massPaymentsEnabled);

        setRows(data);
        setTotal(response.total || 0);
        setPages(Math.max(1, response.totalPages || 1));

        const settled = await Promise.allSettled(data.map((customer) => ClienteService.obtenerPorUuid(customer.customerUuid)));
        const mapped: Record<string, ClienteDetalleResponse> = {};
        settled.forEach((result, index) => {
          if (result.status === 'fulfilled') mapped[data[index].customerUuid] = result.value;
        });
        setDetails(mapped);
      } catch (requestError: any) {
        setError(requestError?.message || 'No fue posible cargar las empresas.');
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search, status, mass, page, size]);

  useEffect(() => setPage(0), [search, status, mass, size]);

  const active = useMemo(() => rows.filter((customer) => isActive(customer.status)).length, [rows]);
  const massEnabled = rows.filter((customer) => customer.massPaymentsEnabled).length;

  const subtypeLabel = (code?: string) => {
    if (!code) return 'No disponible';
    return subtypeNames[code] || humanizeCode(code.replace(/^JUR_/, ''));
  };

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="flex flex-wrap justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Clientes y cuentas</p>
          <h1 className="text-3xl font-bold text-[#062A66]">Empresas</h1>
          <p className="text-slate-600 mt-1">Personas jurídicas, representantes y habilitación de pagos masivos.</p>
        </div>
        <button onClick={() => navigate('cliente-juridico-nuevo')} className="px-5 py-2.5 bg-[#D4A62A] text-[#041E4D] rounded-xl font-bold">
          + Nueva empresa
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <Metric icon={Building2} label="Resultados" value={total} />
        <Metric icon={ShieldCheck} label="Activas en esta página" value={active} />
        <Metric icon={WalletCards} label="Pagos masivos habilitados" value={massEnabled} />
      </div>

      {error && <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800">{error}</div>}

      <Card className="border-slate-200">
        <CardContent className="p-0">
          <div className="p-4 border-b flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por RUC, razón social o nombre comercial"
                className="w-full pl-9 pr-3 py-2.5 border rounded-lg"
              />
            </div>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="px-3 py-2.5 border rounded-lg">
              <option value="">Todos los estados</option>
              <option value="ACTIVO">Activos</option>
              <option value="INACTIVO">Inactivos</option>
            </select>
            <select value={mass} onChange={(event) => setMass(event.target.value)} className="px-3 py-2.5 border rounded-lg">
              <option value="">Pagos masivos: todos</option>
              <option value="SI">Habilitados</option>
              <option value="NO">No habilitados</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px]">
              <thead>
                <tr className="bg-slate-50 border-b">
                  <th className="p-3 text-left">RUC</th>
                  <th className="p-3 text-left">Razón social / comercial</th>
                  <th className="p-3 text-left">Representante legal</th>
                  <th className="p-3 text-left">Segmento</th>
                  <th className="p-3 text-left">Pagos masivos</th>
                  <th className="p-3 text-left">Estado</th>
                  <th className="p-3 text-left">Acción</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="p-10 text-center text-slate-500">Cargando empresas...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={7} className="p-10 text-center text-slate-500">No se encontraron empresas.</td></tr>
                ) : rows.map((customer) => {
                  const detail = details[customer.customerUuid];
                  return (
                    <tr key={customer.customerUuid} className="border-b hover:bg-blue-50/30">
                      <td className="p-3 font-mono text-sm">{customer.identification}</td>
                      <td className="p-3">
                        <p className="font-semibold text-[#062A66]">{detail?.legalPerson?.businessName || customer.displayName}</p>
                        <p className="text-xs text-slate-500">{detail?.legalPerson?.tradeName || 'Sin nombre comercial'}</p>
                      </td>
                      <td className="p-3 text-sm">
                        <p className="font-medium text-slate-800">
                          {customer.legalRepresentativeName || detail?.legalPerson?.legalRepresentativeName || 'No disponible'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {customer.legalRepresentativeIdentification || detail?.legalPerson?.legalRepresentativeIdentification || 'Sin identificación'}
                        </p>
                      </td>
                      <td className="p-3 text-sm font-medium text-slate-700">
                        {customer.subtypeName || detail?.subtypeName || subtypeLabel(detail?.subtypeCode)}
                      </td>
                      <td className="p-3">
                        {customer.massPaymentsEnabled
                          ? <Badge className="bg-blue-100 text-blue-800 border-blue-200">Habilitado</Badge>
                          : <span className="text-slate-500">No habilitado</span>}
                      </td>
                      <td className="p-3"><Badge className={statusClass(customer.status)}>{statusLabel(customer.status)}</Badge></td>
                      <td className="p-3">
                        <button onClick={() => navigate('cliente-ficha', customer.customerUuid)} className="text-[#062A66] font-semibold hover:underline">Ver ficha</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <select value={size} onChange={(event) => setSize(Number(event.target.value))} className="border rounded px-2 py-1">
              <option>10</option><option>20</option><option>50</option>
            </select>
            <span className="text-sm text-slate-600">Página {page + 1} de {pages}</span>
            <div className="flex gap-2">
              <button disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))} className="px-3 py-1.5 border rounded disabled:opacity-40">Anterior</button>
              <button disabled={page + 1 >= pages} onClick={() => setPage((current) => current + 1)} className="px-3 py-1.5 border rounded disabled:opacity-40">Siguiente</button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <Card className="border-slate-200">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#062A66] flex items-center justify-center"><Icon className="w-5 h-5" /></div>
        <div><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-bold text-[#062A66]">{value.toLocaleString('es-EC')}</p></div>
      </CardContent>
    </Card>
  );
}
