import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, PlayCircle, RefreshCw, Scale } from 'lucide-react';
import { AccountingService, AccountingDateResponse, EodResponse, TrialBalanceResponse } from '../services/accountingService';
import { formatCurrency, formatDateTime, humanizeCode, statusClass } from '../utils/formatters';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';

export default function ContabilidadPanel() {
  const [current, setCurrent] = useState<AccountingDateResponse | null>(null);
  const [balance, setBalance] = useState<TrialBalanceResponse | null>(null);
  const [eod, setEod] = useState<EodResponse | null>(null);
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [showEodConfirm, setShowEodConfirm] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const response = await AccountingService.obtenerFechaActual();
      setCurrent(response);
      const activeDate = String(response.accountingDate || response.date || '');
      setDate((existing) => existing || activeDate);
      if (activeDate) {
        const [balanceResponse, eodResponse] = await Promise.all([
          AccountingService.consultarBalance(activeDate).catch(() => null),
          AccountingService.consultarEodPorFecha(activeDate).catch(() => null),
        ]);
        setBalance(balanceResponse);
        setEod(eodResponse);
      }
    } catch (err: any) { setError(err?.message || 'No se pudo consultar la jornada contable.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const queryDate = async () => {
    if (!date) return;
    setLoading(true); setError('');
    try {
      const [balanceResponse, eodResponse] = await Promise.all([
        AccountingService.consultarBalance(date).catch(() => null),
        AccountingService.consultarEodPorFecha(date).catch(() => null),
      ]);
      setBalance(balanceResponse); setEod(eodResponse);
    } catch (err: any) { setError(err?.message || 'No se pudo consultar la fecha indicada.'); }
    finally { setLoading(false); }
  };

  const runEod = async () => {
    if (!date) return;
    setRunning(true); setError('');
    try {
      setEod(await AccountingService.ejecutarEod(date));
      setShowEodConfirm(false);
    }
    catch (err: any) { setError(err?.message || 'No fue posible ejecutar el cierre EOD.'); }
    finally { setRunning(false); }
  };

  const details = useMemo(() => balance?.details || balance?.lines || [], [balance]);
  const totalDebit = Number(balance?.totalDebit || 0);
  const totalCredit = Number(balance?.totalCredit || 0);
  const balanced = balance?.balanced ?? Math.abs(totalDebit - totalCredit) < 0.005;

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-7">
        <div><p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Contabilidad</p><h1 className="text-3xl font-bold text-[#062A66]">Jornada y balance</h1><p className="text-slate-600 mt-1">Consulta de fecha contable, EOD y balance de comprobación.</p></div>
        <button onClick={load} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-[#062A66] font-semibold"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Actualizar</button>
      </div>

      {error && <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 flex gap-2"><AlertTriangle className="w-5 h-5" />{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4"><p className="font-bold text-[#062A66]">Jornada contable</p><p className="text-sm text-blue-900 mt-1">Define el día financiero en el que se registran las operaciones, incluso cuando la fecha calendario ya cambió.</p></div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="font-bold text-amber-900">Cierre de fin de día (EOD)</p><p className="text-sm text-amber-900 mt-1">Valida el cuadre, cierra la jornada actual y prepara el siguiente día hábil. Solo debe ejecutarlo personal autorizado.</p></div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="font-bold text-emerald-900">Balance de comprobación</p><p className="text-sm text-emerald-900 mt-1">Confirma que el total de débitos y créditos coincida. Un descuadre debe resolverse antes de cerrar.</p></div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-slate-200"><CardContent className="p-5"><div className="flex items-center gap-2 text-sm text-slate-500"><CalendarClock className="w-4 h-4 text-[#D4A62A]" />Fecha contable activa</div><p className="text-2xl font-bold text-[#062A66] mt-2">{String(current?.accountingDate || current?.date || 'No disponible')}</p><span className={`inline-block mt-2 text-xs px-2 py-1 rounded-full border ${statusClass(current?.status)}`}>{humanizeCode(current?.status || 'ACTIVA')}</span></CardContent></Card>
        <Card className="border-slate-200"><CardContent className="p-5"><div className="flex items-center gap-2 text-sm text-slate-500"><Scale className="w-4 h-4 text-[#D4A62A]" />Balance consultado</div><p className={`text-2xl font-bold mt-2 ${balanced ? 'text-emerald-700' : 'text-red-700'}`}>{balanced ? 'Cuadrado' : 'Descuadrado'}</p><p className="text-xs text-slate-500 mt-2">Diferencia: {formatCurrency(totalDebit - totalCredit)}</p></CardContent></Card>
        <Card className="border-slate-200"><CardContent className="p-5"><div className="flex items-center gap-2 text-sm text-slate-500"><CheckCircle2 className="w-4 h-4 text-[#D4A62A]" />Estado EOD</div><p className="text-2xl font-bold text-[#062A66] mt-2">{humanizeCode(eod?.status || 'Sin ejecución')}</p><p className="text-xs text-slate-500 mt-2">{formatDateTime(eod?.finishedAt || eod?.startedAt)}</p></CardContent></Card>
      </div>

      <Card className="border-slate-200 mb-6"><CardContent className="p-5 flex flex-col lg:flex-row gap-3 lg:items-end"><div className="flex-1"><label className="text-sm font-semibold text-slate-700">Fecha a consultar</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg" /></div><button onClick={queryDate} disabled={!date || loading} className="px-5 py-2.5 rounded-lg bg-[#062A66] text-white font-semibold disabled:opacity-50">Consultar balance</button><button onClick={()=>setShowEodConfirm(true)} disabled={!date || running} className="px-5 py-2.5 rounded-lg bg-[#D4A62A] text-[#041E4D] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"><PlayCircle className="w-4 h-4" />{running ? 'Ejecutando...' : 'Ejecutar EOD'}</button></CardContent></Card>

      <Card className="border-slate-200">
        <CardHeader><CardTitle className="text-[#062A66]">Balance de comprobación</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 mb-4"><div className="bg-slate-50 rounded-xl p-4"><p className="text-xs text-slate-500">Total deudor</p><p className="text-xl font-bold text-[#062A66]">{formatCurrency(totalDebit)}</p></div><div className="bg-slate-50 rounded-xl p-4"><p className="text-xs text-slate-500">Total acreedor</p><p className="text-xl font-bold text-[#062A66]">{formatCurrency(totalCredit)}</p></div></div>
          {details.length === 0 ? <p className="text-sm text-slate-500 text-center py-8">El servicio no devolvió líneas de balance para la fecha seleccionada.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b bg-slate-50"><th className="text-left p-3">Código</th><th className="text-left p-3">Cuenta contable</th><th className="text-right p-3">Saldo deudor</th><th className="text-right p-3">Saldo acreedor</th></tr></thead><tbody>{details.map((line: any, index) => <tr key={line.code || line.accountCode || index} className="border-b"><td className="p-3 font-mono">{line.code || line.accountCode || '—'}</td><td className="p-3">{line.name || line.accountName || 'Cuenta contable'}</td><td className="p-3 text-right">{formatCurrency(line.debitBalance ?? line.debit ?? 0)}</td><td className="p-3 text-right">{formatCurrency(line.creditBalance ?? line.credit ?? 0)}</td></tr>)}</tbody></table></div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showEodConfirm} onOpenChange={setShowEodConfirm}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirmar cierre de fin de día</DialogTitle>
            <DialogDescription>Se solicitará al Core ejecutar el EOD para la fecha contable {date || 'seleccionada'}.</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
            <p className="font-bold">Antes de continuar verifique:</p>
            <p>• Que las operaciones del día estén registradas.</p>
            <p>• Que el balance esté cuadrado.</p>
            <p>• Que cuenta con autorización de Operador Contable.</p>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={()=>setShowEodConfirm(false)} disabled={running} className="px-5 py-2.5 border rounded-lg font-semibold">Cancelar</button>
            <button onClick={runEod} disabled={running || !date || !balanced} className="px-5 py-2.5 rounded-lg bg-[#062A66] text-white font-bold disabled:opacity-50">{running?'Ejecutando...':'Ejecutar EOD'}</button>
          </div>
          {!balanced && <p className="text-sm text-red-700">El balance consultado está descuadrado; el cierre permanece bloqueado en la interfaz.</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
