import { useEffect, useMemo, useState } from 'react';
import { Badge } from '../ui/badge';
import { Skeleton } from '../ui/skeleton';
import { CuentaService } from '../../services/cuentaService';
import { CatalogoService } from '../../services/catalogoService';
import { formatCurrency, humanizeCode, statusLabel } from '../../utils/formatters';
import type { CuentaResponse } from '../../services/cuentaService';
import type { SubtipoCuentaResponse, SucursalResponse } from '../../services/catalogoService';

interface CuentasListProps {
  navigate: (screen: string, id?: string) => void;
}

const estadoColor: Record<string, string> = {
  ACTIVA: 'bg-green-600',
  INACTIVA: 'bg-orange-500',
  BLOQUEADA: 'bg-red-600',
  SUSPENDIDA: 'bg-yellow-600',
};

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];
const SEARCH_DEBOUNCE_MS = 450;

export default function CuentasList({ navigate }: CuentasListProps) {
  const [cuentas, setCuentas] = useState<CuentaResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroSubtipo, setFiltroSubtipo] = useState('');
  const [filtroSucursal, setFiltroSucursal] = useState('');
  const [filtroProposito, setFiltroProposito] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(0);
  const [subtypes, setSubtypes] = useState<SubtipoCuentaResponse[]>([]);
  const [branches, setBranches] = useState<SucursalResponse[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setBusquedaAplicada(busqueda.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [busqueda]);

  useEffect(() => {
    Promise.all([
      CatalogoService.obtenerSubtiposCuenta(),
      CatalogoService.obtenerSucursales(),
    ])
      .then(([subtypeData, branchData]) => {
        setSubtypes(subtypeData);
        setBranches(branchData);
      })
      .catch(() => {
        setSubtypes([]);
        setBranches([]);
      });
  }, []);

  useEffect(() => {
    setPagina(1);
  }, [
    filtroEstado,
    filtroSubtipo,
    filtroSucursal,
    filtroProposito,
    busquedaAplicada,
    porPagina,
  ]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    CuentaService.listarPaginadas({
      status: filtroEstado || undefined,
      subtypeCode: filtroSubtipo || undefined,
      branchCode: filtroSucursal || undefined,
      accountPurpose: filtroProposito || undefined,
      search: busquedaAplicada || undefined,
      page: pagina - 1,
      size: porPagina,
    })
      .then((response) => {
        if (!active) return;
        setCuentas(response.accounts || []);
        setTotal(Number(response.total || 0));
        setTotalPaginas(Number(response.totalPages || 0));
      })
      .catch((err) => {
        if (!active) return;
        setCuentas([]);
        setTotal(0);
        setTotalPaginas(0);
        setError(err?.message || 'Error al cargar cuentas');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    filtroEstado,
    filtroSubtipo,
    filtroSucursal,
    filtroProposito,
    busquedaAplicada,
    pagina,
    porPagina,
  ]);

  useEffect(() => {
    if (totalPaginas > 0 && pagina > totalPaginas) {
      setPagina(totalPaginas);
    }
  }, [pagina, totalPaginas]);

  const subtypeNames = useMemo(
    () => Object.fromEntries(
      subtypes.map((item) => [
        item.code,
        item.name || item.description || humanizeCode(item.code),
      ]),
    ),
    [subtypes],
  );
  const branchNames = useMemo(
    () => Object.fromEntries(
      branches.map((item) => [
        item.code,
        [item.name, item.city].filter(Boolean).join(' · '),
      ]),
    ),
    [branches],
  );
  const purposeOptions = useMemo(
    () => Array.from(new Set(
      subtypes.flatMap((item) => item.allowedPurposes || []),
    )).sort(),
    [subtypes],
  );

  const inicio = total === 0 ? 0 : ((pagina - 1) * porPagina) + 1;
  const fin = total === 0 ? 0 : Math.min((pagina - 1) * porPagina + cuentas.length, total);
  const filtersApplied = Boolean(
    filtroEstado
      || filtroSubtipo
      || filtroSucursal
      || filtroProposito
      || busquedaAplicada,
  );

  const clearFilters = () => {
    setFiltroEstado('');
    setFiltroSubtipo('');
    setFiltroSucursal('');
    setFiltroProposito('');
    setBusqueda('');
    setBusquedaAplicada('');
  };

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1B4B] mb-2">Cuentas</h1>
          <p className="text-gray-600">Consulta paginada y gestión de cuentas bancarias</p>
        </div>
        <button
          onClick={() => navigate('cuenta-nueva')}
          className="px-6 py-2.5 bg-[#0D1B4B] text-white rounded-lg hover:bg-[#1a2d6b] text-sm font-medium transition-colors"
        >
          + Nueva cuenta
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Total según filtros</p>
          {loading ? <Skeleton className="h-8 w-24 mt-2" /> : (
            <p className="text-2xl font-bold text-[#062A66] mt-1">{total}</p>
          )}
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Registros en esta página</p>
          {loading ? <Skeleton className="h-8 w-20 mt-2" /> : (
            <p className="text-2xl font-bold text-emerald-700 mt-1">{cuentas.length}</p>
          )}
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Páginas disponibles</p>
          {loading ? <Skeleton className="h-8 w-16 mt-2" /> : (
            <p className="text-2xl font-bold text-[#062A66] mt-1">{totalPaginas}</p>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-300 rounded-lg text-sm text-red-800">
          ⚠️ {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-5 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-end">
          <div className="xl:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Cuenta, identificación, titular o alias
            </label>
            <input
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Ej.: 0010000000001 o 1712345678"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0D1B4B]/40"
            />
            {busqueda !== busquedaAplicada && (
              <p className="text-xs text-gray-500 mt-1">Preparando búsqueda...</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              value={filtroEstado}
              onChange={(event) => setFiltroEstado(event.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Todos</option>
              <option value="ACTIVA">Activa</option>
              <option value="INACTIVA">Inactiva</option>
              <option value="BLOQUEADA">Bloqueada</option>
              <option value="SUSPENDIDA">Suspendida</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Producto</label>
            <select
              value={filtroSubtipo}
              onChange={(event) => setFiltroSubtipo(event.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Todos</option>
              {subtypes.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name || item.description || humanizeCode(item.code)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Sucursal</label>
            <select
              value={filtroSucursal}
              onChange={(event) => setFiltroSucursal(event.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Todas</option>
              {branches.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}{item.city ? ` · ${item.city}` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-col md:flex-row gap-4 md:items-end mt-4">
          <div className="w-full md:max-w-xs">
            <label className="block text-sm font-medium text-gray-700 mb-1">Propósito</label>
            <select
              value={filtroProposito}
              onChange={(event) => setFiltroProposito(event.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Todos</option>
              {purposeOptions.map((purpose) => (
                <option key={purpose} value={purpose}>{humanizeCode(purpose)}</option>
              ))}
            </select>
          </div>
          {filtersApplied && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Número de cuenta</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Producto / titular</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Sucursal de apertura</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Estado</th>
                <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Saldo contable</th>
                <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Saldo disponible</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                Array.from({ length: Math.min(porPagina, 8) }).map((_, index) => (
                  <tr key={`account-skeleton-${index}`}>
                    {Array.from({ length: 7 }).map((__, cell) => (
                      <td key={cell} className="py-4 px-4">
                        <Skeleton className={`h-4 ${cell === 1 ? 'w-44' : 'w-28'}`} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : cuentas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-500 text-sm">
                    No se encontraron cuentas para los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                cuentas.map((cuenta) => (
                  <tr
                    key={cuenta.accountNumber}
                    onClick={() => navigate('cuenta-ficha', cuenta.accountNumber)}
                    className="hover:bg-[#0D1B4B]/5 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-sm font-mono font-medium text-gray-800">
                      {cuenta.accountNumber}
                    </td>
                    <td className="py-3 px-4 text-sm">
                      <p className="font-semibold text-gray-800">
                        {cuenta.operationalAlias || subtypeNames[cuenta.subtypeCode] || 'Cuenta bancaria'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {cuenta.holderName} · {humanizeCode(cuenta.accountPurpose || 'GENERAL')}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-700">
                      <p className="font-medium">{branchNames[cuenta.branchCode] || 'Sucursal no disponible'}</p>
                      <p className="text-xs text-gray-500">Código {cuenta.branchCode}</p>
                    </td>
                    <td className="py-3 px-4 text-sm">
                      <Badge className={estadoColor[String(cuenta.status)] || 'bg-gray-400'}>
                        {statusLabel(cuenta.status)}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-gray-800 text-right">
                      {formatCurrency(cuenta.accountingBalance)}
                    </td>
                    <td className="py-3 px-4 text-sm font-semibold text-green-700 text-right">
                      {formatCurrency(cuenta.availableBalance)}
                    </td>
                    <td className="py-3 px-4 text-sm">
                      <span className="text-[#0D1B4B] hover:underline font-medium">Ver detalle</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600">Registros por página:</span>
              <select
                value={porPagina}
                onChange={(event) => setPorPagina(Number(event.target.value))}
                className="px-2 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0D1B4B]/40"
              >
                {PAGE_SIZE_OPTIONS.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </div>

            <span className="text-sm text-gray-600">
              {inicio}–{fin} de {total} registros
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPagina((current) => Math.max(1, current - 1))}
                disabled={pagina === 1}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                aria-label="Página anterior"
              >
                ‹
              </button>
              <span className="text-sm text-gray-700 min-w-[110px] text-center">
                Pág. {pagina} de {Math.max(totalPaginas, 1)}
              </span>
              <button
                onClick={() => setPagina((current) => Math.min(totalPaginas, current + 1))}
                disabled={pagina >= totalPaginas}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                aria-label="Página siguiente"
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
