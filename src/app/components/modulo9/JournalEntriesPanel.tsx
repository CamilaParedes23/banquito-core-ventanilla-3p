import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Filter,
  RefreshCw,
  Scale,
  Search,
} from 'lucide-react';
import {
  AccountingService,
  JournalEntryQuery,
  JournalEntryResponse,
  JournalEntrySummaryResponse,
} from '../../services/accountingService';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  humanizeCode,
  statusClass,
} from '../../utils/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Skeleton } from '../ui/skeleton';

const EMPTY_FILTERS: JournalEntryQuery = {
  dateFrom: '',
  dateTo: '',
  operationType: '',
  status: '',
  journalEntryUuid: '',
  transactionUuid: '',
  correlationId: '',
};

function cleanFilters(filters: JournalEntryQuery): JournalEntryQuery {
  return Object.fromEntries(
    Object.entries(filters).map(([key, value]) => [
      key,
      typeof value === 'string' ? value.trim() : value,
    ]),
  ) as JournalEntryQuery;
}

function shortUuid(value?: string): string {
  if (!value) return '—';
  if (value.length <= 18) return value;
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

interface CopyableValueProps {
  value?: string;
  copiedValue: string;
  onCopy: (value: string) => void;
  compact?: boolean;
}

function CopyableValue({ value, copiedValue, onCopy, compact = false }: CopyableValueProps) {
  if (!value) return <span className="text-slate-400">—</span>;
  const copied = copiedValue === value;
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className={`font-mono text-xs text-slate-700 ${compact ? 'truncate' : 'break-all'}`} title={value}>
        {compact ? shortUuid(value) : value}
      </span>
      <button
        type="button"
        onClick={() => onCopy(value)}
        className="shrink-0 p-1 rounded text-slate-400 hover:text-[#062A66] hover:bg-blue-50"
        title="Copiar valor completo"
        aria-label="Copiar valor completo"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

export default function JournalEntriesPanel() {
  const [draftFilters, setDraftFilters] = useState<JournalEntryQuery>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<JournalEntryQuery>(EMPTY_FILTERS);
  const [entries, setEntries] = useState<JournalEntrySummaryResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<JournalEntryResponse | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [copiedValue, setCopiedValue] = useState('');

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      window.setTimeout(() => setCopiedValue((current) => (current === value ? '' : current)), 1600);
    } catch {
      setCopiedValue('');
    }
  };

  const loadEntries = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await AccountingService.listarAsientos({
        ...cleanFilters(appliedFilters),
        page,
        size,
      });
      setEntries(response.entries || []);
      setTotal(Number(response.total || 0));
      setTotalPages(Number(response.totalPages || 0));
      if (page > 0 && response.totalPages > 0 && page >= response.totalPages) {
        setPage(response.totalPages - 1);
      }
    } catch (err: any) {
      setEntries([]);
      setTotal(0);
      setTotalPages(0);
      setError(err?.message || 'No fue posible consultar los asientos contables.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const execute = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await AccountingService.listarAsientos({
          ...cleanFilters(appliedFilters),
          page,
          size,
        });
        if (!active) return;
        setEntries(response.entries || []);
        setTotal(Number(response.total || 0));
        setTotalPages(Number(response.totalPages || 0));
        if (page > 0 && response.totalPages > 0 && page >= response.totalPages) {
          setPage(response.totalPages - 1);
        }
      } catch (err: any) {
        if (!active) return;
        setEntries([]);
        setTotal(0);
        setTotalPages(0);
        setError(err?.message || 'No fue posible consultar los asientos contables.');
      } finally {
        if (active) setLoading(false);
      }
    };
    execute();
    return () => { active = false; };
  }, [appliedFilters, page, size]);

  const applyFilters = (event: FormEvent) => {
    event.preventDefault();
    if (draftFilters.dateFrom && draftFilters.dateTo && draftFilters.dateFrom > draftFilters.dateTo) {
      setError('La fecha inicial no puede ser posterior a la fecha final.');
      return;
    }
    setError('');
    setPage(0);
    setAppliedFilters(cleanFilters(draftFilters));
  };

  const clearFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(0);
    setError('');
  };

  const openDetail = async (journalEntryUuid: string) => {
    setDetailOpen(true);
    setSelectedEntry(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      setSelectedEntry(await AccountingService.obtenerAsiento(journalEntryUuid));
    } catch (err: any) {
      setDetailError(err?.message || 'No fue posible consultar el detalle del asiento.');
    } finally {
      setDetailLoading(false);
    }
  };

  const detailDebit = (selectedEntry?.lines || [])
    .filter((line) => line.movementType === 'DEBITO')
    .reduce((sum, line) => sum + Number(line.amount || 0), 0);
  const detailCredit = (selectedEntry?.lines || [])
    .filter((line) => line.movementType === 'CREDITO')
    .reduce((sum, line) => sum + Number(line.amount || 0), 0);
  const detailDifference = detailDebit - detailCredit;
  const detailBalanced = Math.abs(detailDifference) < 0.005;
  const pageLabel = totalPages > 0 ? page + 1 : 1;

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Contabilidad</p>
          <h1 className="text-3xl font-bold text-[#062A66]">Asientos contables</h1>
          <p className="text-slate-600 mt-1">Consulta operativa y de auditoría, paginada y exclusivamente de lectura.</p>
        </div>
        <button
          onClick={loadEntries}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-[#062A66] font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 flex gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      <Card className="border-slate-200 mb-6">
        <CardHeader>
          <CardTitle className="text-[#062A66] flex items-center gap-2">
            <Filter className="w-5 h-5 text-[#D4A62A]" />
            Filtros de consulta
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={applyFilters} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <label className="text-sm font-semibold text-slate-700">
              Fecha desde
              <input type="date" value={draftFilters.dateFrom || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, dateFrom: event.target.value }))} className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Fecha hasta
              <input type="date" value={draftFilters.dateTo || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, dateTo: event.target.value }))} className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Tipo de operación
              <input type="text" value={draftFilters.operationType || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, operationType: event.target.value }))} placeholder="Ej. DEPOSITO_EFECTIVO" className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Estado
              <select value={draftFilters.status || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))} className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white">
                <option value="">Todos</option>
                <option value="BORRADOR">Borrador</option>
                <option value="REGISTRADO">Registrado</option>
                <option value="RECHAZADO">Rechazado</option>
                <option value="REVERSADO">Reversado</option>
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-700">
              UUID de asiento
              <input type="text" value={draftFilters.journalEntryUuid || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, journalEntryUuid: event.target.value }))} placeholder="UUID exacto" className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white font-mono text-xs" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              UUID de transacción
              <input type="text" value={draftFilters.transactionUuid || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, transactionUuid: event.target.value }))} placeholder="UUID exacto" className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white font-mono text-xs" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Correlación
              <input type="text" value={draftFilters.correlationId || ''} onChange={(event) => setDraftFilters((current) => ({ ...current, correlationId: event.target.value }))} placeholder="UUID o correlación exacta" className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white font-mono text-xs" />
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="flex-1 px-4 py-2.5 rounded-lg bg-[#062A66] text-white font-bold inline-flex items-center justify-center gap-2">
                <Search className="w-4 h-4" /> Aplicar
              </button>
              <button type="button" onClick={clearFilters} className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold">Limpiar</button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-slate-200"><CardContent className="p-5"><p className="text-sm text-slate-500">Registros encontrados</p><p className="text-3xl font-bold text-[#062A66] mt-1">{loading ? '—' : total}</p></CardContent></Card>
        <Card className="border-slate-200"><CardContent className="p-5"><p className="text-sm text-slate-500">Página actual</p><p className="text-3xl font-bold text-[#062A66] mt-1">{pageLabel} <span className="text-base text-slate-400">de {Math.max(totalPages, 1)}</span></p></CardContent></Card>
        <Card className="border-slate-200"><CardContent className="p-5"><p className="text-sm text-slate-500">Modo de operación</p><p className="text-xl font-bold text-emerald-700 mt-2 flex items-center gap-2"><BookOpenCheck className="w-5 h-5" /> Solo lectura</p></CardContent></Card>
      </div>

      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-[#062A66]">Libro de asientos</CardTitle>
          <label className="text-sm text-slate-600 flex items-center gap-2">
            Filas
            <select value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(0); }} className="px-3 py-2 rounded-lg border bg-white">
              {[10, 20, 50].map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[1120px] table-fixed text-sm">
              <colgroup>
                <col className="w-[145px]" />
                <col className="w-[150px]" />
                <col className="w-[190px]" />
                <col className="w-[220px]" />
                <col className="w-[105px]" />
                <col className="w-[145px]" />
                <col className="w-[105px]" />
                <col className="w-[95px]" />
              </colgroup>
              <thead>
                <tr className="border-b bg-slate-50 text-slate-700">
                  <th className="text-left p-3">Fecha</th>
                  <th className="text-left p-3">Asiento</th>
                  <th className="text-left p-3">Operación</th>
                  <th className="text-left p-3">Trazabilidad</th>
                  <th className="text-left p-3">Estado</th>
                  <th className="text-right p-3">Movimientos</th>
                  <th className="text-center p-3">Cuadre</th>
                  <th className="text-center p-3 sticky right-0 bg-slate-50 shadow-[-8px_0_10px_-10px_rgba(15,23,42,0.35)]">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {loading && Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index} className="border-b">
                    {Array.from({ length: 8 }).map((__, cell) => <td key={cell} className={`p-3 ${cell === 7 ? 'sticky right-0 bg-white' : ''}`}><Skeleton className="h-9 w-full" /></td>)}
                  </tr>
                ))}
                {!loading && entries.map((entry) => (
                  <tr key={entry.journalEntryUuid} className="border-b last:border-b-0 hover:bg-slate-50 align-top group">
                    <td className="p-3">
                      <p className="font-semibold text-slate-800">{formatDate(entry.accountingDate)}</p>
                      <p className="text-xs text-slate-500 mt-1 leading-5">Registro<br />{formatDateTime(entry.registeredAt)}</p>
                    </td>
                    <td className="p-3"><CopyableValue value={entry.journalEntryUuid} copiedValue={copiedValue} onCopy={copyValue} compact /></td>
                    <td className="p-3">
                      <p className="font-semibold text-slate-800 leading-5">{humanizeCode(entry.operationType)}</p>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2" title={entry.description}>{entry.description}</p>
                    </td>
                    <td className="p-3 space-y-2">
                      <div><p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Transacción</p><CopyableValue value={entry.transactionUuid} copiedValue={copiedValue} onCopy={copyValue} compact /></div>
                      <div><p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Correlación</p><CopyableValue value={entry.correlationId} copiedValue={copiedValue} onCopy={copyValue} compact /></div>
                    </td>
                    <td className="p-3">
                      <span className={`inline-block text-xs px-2 py-1 rounded-full border ${statusClass(entry.status)}`}>{humanizeCode(entry.status)}</span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <p><span className="text-xs text-slate-400 mr-1">D</span><span className="font-semibold">{formatCurrency(entry.totalDebit)}</span></p>
                      <p className="mt-1"><span className="text-xs text-slate-400 mr-1">C</span><span className="font-semibold">{formatCurrency(entry.totalCredit)}</span></p>
                    </td>
                    <td className="p-3 text-center">
                      <span className={`inline-flex flex-col items-center gap-1 text-xs font-semibold ${entry.balanced ? 'text-emerald-700' : 'text-red-700'}`}>
                        <Scale className="w-4 h-4" />{entry.balanced ? 'Cuadrado' : 'Descuadrado'}
                      </span>
                    </td>
                    <td className="p-3 text-center sticky right-0 bg-white group-hover:bg-slate-50 shadow-[-8px_0_10px_-10px_rgba(15,23,42,0.35)]">
                      <button type="button" onClick={() => openDetail(entry.journalEntryUuid)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-[#062A66] font-semibold hover:bg-blue-50">
                        <Eye className="w-4 h-4" /> Ver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!loading && entries.length === 0 && !error && (
            <div className="text-center py-12 text-slate-500"><BookOpenCheck className="w-10 h-10 mx-auto mb-3 text-slate-300" />No existen asientos que coincidan con los filtros aplicados.</div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-5 pt-4 border-t">
            <p className="text-sm text-slate-500">Mostrando {entries.length} de {total} registros.</p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage((current) => Math.max(current - 1, 0))} disabled={loading || page === 0} className="px-3 py-2 rounded-lg border bg-white inline-flex items-center gap-1 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /> Anterior</button>
              <span className="text-sm font-semibold text-slate-700 px-2">{pageLabel} / {Math.max(totalPages, 1)}</span>
              <button onClick={() => setPage((current) => current + 1)} disabled={loading || totalPages === 0 || page + 1 >= totalPages} className="px-3 py-2 rounded-lg border bg-white inline-flex items-center gap-1 disabled:opacity-40">Siguiente <ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="w-[96vw] max-w-none sm:max-w-[96vw] xl:max-w-[1440px] max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 md:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-[#062A66]">Detalle del asiento contable</DialogTitle>
            <DialogDescription>Evidencia financiera inmutable. Esta vista no permite crear, editar, eliminar ni reversar.</DialogDescription>
          </DialogHeader>

          {detailLoading && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-24 w-full" />)}</div>
              {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-10 w-full" />)}
            </div>
          )}

          {detailError && <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 flex gap-2"><AlertTriangle className="w-5 h-5 shrink-0" />{detailError}</div>}

          {!detailLoading && selectedEntry && (
            <div className="space-y-5 min-w-0">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 min-w-0 xl:col-span-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">UUID del asiento</p>
                  <div className="mt-2"><CopyableValue value={selectedEntry.journalEntryUuid} copiedValue={copiedValue} onCopy={copyValue} /></div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 xl:col-span-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fecha contable</p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">{formatDate(selectedEntry.accountingDate)}</p>
                  <p className="text-xs text-slate-500 mt-1">Registro: {formatDateTime(selectedEntry.registeredAt)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 xl:col-span-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Estado y cuadre</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className={`text-xs px-2 py-1 rounded-full border ${statusClass(selectedEntry.status)}`}>{humanizeCode(selectedEntry.status)}</span>
                    <span className={`text-xs font-semibold ${detailBalanced ? 'text-emerald-700' : 'text-red-700'}`}>{detailBalanced ? 'Cuadrado' : 'Descuadrado'}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 xl:col-span-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tipo de operación</p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">{humanizeCode(selectedEntry.operationType)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 min-w-0 xl:col-span-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Transacción</p>
                  <div className="mt-2"><CopyableValue value={selectedEntry.transactionUuid} copiedValue={copiedValue} onCopy={copyValue} /></div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 min-w-0 xl:col-span-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Correlación</p>
                  <div className="mt-2"><CopyableValue value={selectedEntry.correlationId} copiedValue={copiedValue} onCopy={copyValue} /></div>
                </div>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Glosa</p>
                <p className="mt-1 text-sm text-blue-950">{selectedEntry.description}</p>
                {selectedEntry.externalReference && <p className="mt-2 text-xs text-blue-800 break-words">Referencia externa: {selectedEntry.externalReference}</p>}
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden min-w-0">
                <table className="w-full table-fixed text-sm">
                  <colgroup><col className="w-[72px]" /><col className="w-[150px]" /><col /><col className="w-[140px]" /><col className="w-[140px]" /></colgroup>
                  <thead><tr className="bg-slate-50 border-b"><th className="text-left p-3">Línea</th><th className="text-left p-3">Código</th><th className="text-left p-3">Cuenta contable / referencia</th><th className="text-left p-3">Movimiento</th><th className="text-right p-3">Monto</th></tr></thead>
                  <tbody>
                    {(selectedEntry.lines || []).map((line) => (
                      <tr key={`${line.lineOrder}-${line.accountingCode}`} className="border-b last:border-b-0 align-top">
                        <td className="p-3">{line.lineOrder}</td>
                        <td className="p-3 font-mono break-all">{line.accountingCode}</td>
                        <td className="p-3"><p className="font-medium text-slate-800 break-words">{line.accountingName}</p>{line.reference && <p className="text-xs text-slate-500 mt-1 break-words">{line.reference}</p>}</td>
                        <td className="p-3">{humanizeCode(line.movementType)}</td>
                        <td className="p-3 text-right font-semibold whitespace-nowrap">{formatCurrency(line.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Total débitos</p><p className="font-bold text-[#062A66] mt-1">{formatCurrency(detailDebit)}</p></div>
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Total créditos</p><p className="font-bold text-[#062A66] mt-1">{formatCurrency(detailCredit)}</p></div>
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Diferencia</p><p className={`font-bold mt-1 ${detailBalanced ? 'text-emerald-700' : 'text-red-700'}`}>{formatCurrency(detailDifference)}</p></div>
                <div className={`rounded-xl p-4 ${detailBalanced ? 'bg-emerald-50' : 'bg-red-50'}`}><p className="text-xs text-slate-500">Estado de cuadre</p><p className={`font-bold mt-1 ${detailBalanced ? 'text-emerald-700' : 'text-red-700'}`}>{detailBalanced ? 'Cuadrado' : 'Descuadrado'}</p></div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
