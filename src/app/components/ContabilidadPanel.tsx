import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Info,
  PlayCircle,
  RefreshCw,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AccountingDailyStatusResponse,
  AccountingService,
  AccountingDateResponse,
  TrialBalanceResponse,
} from '../services/accountingService';
import {
  formatCurrency,
  formatDateTime,
  humanizeCode,
  statusClass,
} from '../utils/formatters';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from './ui/card';
import { Skeleton } from './ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

function dayTypeLabel(status: AccountingDailyStatusResponse | null): string {
  if (!status) return 'No disponible';
  switch (status.dayType) {
    case 'BUSINESS_DAY': return 'Día hábil';
    case 'WEEKEND': return 'Fin de semana';
    case 'HOLIDAY': return 'Feriado';
    default: return status.businessDay ? 'Día hábil' : 'Día no hábil';
  }
}

function shortTime(value?: string): string {
  if (!value) return '—';
  return value.slice(0, 8);
}

function balanceTotals(balance: TrialBalanceResponse | null) {
  return {
    debit: Number(balance?.totalDebitBalance ?? balance?.totalDebit ?? 0),
    credit: Number(balance?.totalCreditBalance ?? balance?.totalCredit ?? 0),
  };
}

export default function ContabilidadPanel() {
  const { user } = useAuth();
  const [current, setCurrent] = useState<AccountingDateResponse | null>(null);
  const [dailyStatus, setDailyStatus] = useState<AccountingDailyStatusResponse | null>(null);
  const [date, setDate] = useState('');
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [running, setRunning] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showEodConfirm, setShowEodConfirm] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  const isAdmin = Boolean(user?.uiRoles.includes('ADMIN_CORE'));
  const activeDate = String(current?.accountingDate || current?.date || '');

  const loadCurrent = useCallback(async (preserveSelectedDate = false) => {
    setLoadingCurrent(true);
    setError('');

    try {
      const response = await AccountingService.obtenerFechaActual();
      const currentDate = String(response.accountingDate || response.date || '');
      setCurrent(response);
      if (!preserveSelectedDate || !date) setDate(currentDate);
      return currentDate;
    } catch (err: any) {
      setCurrent(null);
      if (err?.status === 404 && err?.body?.code === 'ACCOUNTING_DATE_NOT_OPEN') {
        setError('');
        if (!preserveSelectedDate) setDate('');
        return '';
      }
      setError(err?.message || 'No se pudo consultar la jornada contable activa.');
      return '';
    } finally {
      setLoadingCurrent(false);
    }
  }, [date]);

  useEffect(() => {
    loadCurrent(false);
    // La carga inicial debe ejecutarse una sola vez; las recargas posteriores son explícitas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!date) {
      setDailyStatus(null);
      setLoadingStatus(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingStatus(true);
      setDailyStatus(null);
      setError('');

      try {
        const response = await AccountingService.obtenerEstadoDiario(date, controller.signal);
        if (!controller.signal.aborted) setDailyStatus(response);
      } catch (err: any) {
        if (!controller.signal.aborted) {
          setError(err?.message || 'No se pudo consultar el estado de la fecha indicada.');
        }
      } finally {
        if (!controller.signal.aborted) setLoadingStatus(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [date, refreshVersion]);

  const refresh = async () => {
    await loadCurrent(true);
    setRefreshVersion((value) => value + 1);
  };

  const recoverNextDate = async () => {
    setRecovering(true);
    setError('');
    setSuccess('');

    try {
      const recovered = await AccountingService.recuperarSiguienteFecha();
      const recoveredDate = String(recovered.accountingDate || recovered.date || '');
      setSuccess(`Jornada ${recoveredDate} abierta mediante recuperación operativa.`);
      setCurrent(recovered);
      setDate(recoveredDate);
      setRefreshVersion((value) => value + 1);
    } catch (err: any) {
      setError(err?.message || 'No fue posible abrir la siguiente jornada.');
    } finally {
      setRecovering(false);
    }
  };

  const balance = dailyStatus?.trialBalance || null;
  const eod = dailyStatus?.eod || null;
  const execution = dailyStatus?.eodExecution;
  const details = useMemo(() => balance?.details || balance?.lines || [], [balance]);
  const { debit: totalDebit, credit: totalCredit } = balanceTotals(balance);
  const hasBalance = Boolean(dailyStatus?.trialBalanceGenerated && balance);
  const balanced = hasBalance && Math.abs(totalDebit - totalCredit) < 0.005;
  const eodCompleted = Boolean(dailyStatus?.eodGenerated && eod?.status === 'EXITOSO');
  const selectedDateIsActive = Boolean(
    activeDate
    && date === activeDate
    && dailyStatus?.activeAccountingDate,
  );
  const isOpen = dailyStatus?.accountingDateStatus === 'ABIERTA';
  const requiresOverride = Boolean(execution?.overrideRequired && !execution.normalExecutionAllowed);
  const overrideAvailableToUser = Boolean(requiresOverride && execution?.overrideAllowed && isAdmin);
  const canOpenEodDialog = Boolean(
    selectedDateIsActive
    && isOpen
    && !eodCompleted
    && !loadingStatus
    && !running
    && (execution?.normalExecutionAllowed || overrideAvailableToUser),
  );
  const overrideReasonValid = !requiresOverride || overrideReason.trim().length >= 10;
  const canConfirmEod = canOpenEodDialog && overrideReasonValid;
  const initialLoading = loadingCurrent && !current;

  const openEodDialog = () => {
    setOverrideReason('');
    setShowEodConfirm(true);
  };

  const runEod = async () => {
    if (!activeDate || !canConfirmEod) return;

    setRunning(true);
    setError('');
    setSuccess('');

    try {
      const response = await AccountingService.ejecutarEod(activeDate, {
        windowOverride: requiresOverride,
        overrideReason: requiresOverride ? overrideReason.trim() : undefined,
      });
      setShowEodConfirm(false);
      setOverrideReason('');
      setSuccess(
        `EOD exitoso. Jornada ${activeDate} cerrada. Nueva jornada ${response.nextAccountingDate || 'siguiente'} abierta.`,
      );
      const nextDate = await loadCurrent(false);
      if (nextDate) setDate(nextDate);
      setRefreshVersion((value) => value + 1);
    } catch (err: any) {
      setError(err?.message || 'No fue posible ejecutar el cierre EOD.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Contabilidad</p>
          <h1 className="text-3xl font-bold text-[#062A66]">Jornada y balance</h1>
          <p className="text-slate-600 mt-1">Estado consolidado de jornada, EOD y balance de comprobación.</p>
        </div>
        <button
          onClick={refresh}
          disabled={loadingCurrent || loadingStatus}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-[#062A66] font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loadingCurrent || loadingStatus ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {success && (
        <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 flex gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          {success}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 flex gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      {!current && !loadingCurrent && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="font-bold text-amber-900">No existe una jornada contable abierta</p>
            <p className="text-sm text-amber-800 mt-1">Las operaciones financieras permanecen bloqueadas hasta recuperar la siguiente fecha hábil.</p>
          </div>
          <button
            onClick={recoverNextDate}
            disabled={recovering}
            className="px-5 py-2.5 rounded-lg bg-[#062A66] text-white font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <CalendarPlus className="w-4 h-4" />
            {recovering ? 'Abriendo...' : 'Abrir siguiente jornada'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
          <p className="font-bold text-[#062A66]">Jornada contable</p>
          <p className="text-sm text-blue-900 mt-1">La fecha financiera puede diferir de la fecha física, pero su avance debe conservar el calendario y la secuencia operativa.</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="font-bold text-amber-900">Cierre de fin de día (EOD)</p>
          <p className="text-sm text-amber-900 mt-1">Se ejecuta dentro de la ventana contable. Toda excepción exige autorización administrativa, motivo y auditoría.</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-bold text-emerald-900">Balance de comprobación</p>
          <p className="text-sm text-emerald-900 mt-1">Cada EOD exitoso genera y conserva el balance de la jornada cerrada; días inhábiles no generan jornada ni balance.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <CalendarClock className="w-4 h-4 text-[#D4A62A]" />
              Fecha contable activa
            </div>
            {initialLoading ? <Skeleton className="h-8 w-36 mt-2" /> : (
              <p className="text-2xl font-bold text-[#062A66] mt-2">{activeDate || 'No disponible'}</p>
            )}
            <span className={`inline-block mt-2 text-xs px-2 py-1 rounded-full border ${current ? statusClass(current.status) : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
              {current ? humanizeCode(current.status || 'ABIERTA') : 'Sin jornada abierta'}
            </span>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Scale className="w-4 h-4 text-[#D4A62A]" />
              Balance de la fecha seleccionada
            </div>
            {loadingStatus ? (
              <><Skeleton className="h-8 w-28 mt-2" /><Skeleton className="h-4 w-40 mt-2" /></>
            ) : (
              <>
                <p className={`text-2xl font-bold mt-2 ${!hasBalance ? 'text-amber-700' : balanced ? 'text-emerald-700' : 'text-red-700'}`}>
                  {!hasBalance ? 'No generado' : balanced ? 'Cuadrado' : 'Descuadrado'}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  {hasBalance ? `Diferencia: ${formatCurrency(totalDebit - totalCredit)}` : 'No existe balance final para esta fecha.'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <CheckCircle2 className="w-4 h-4 text-[#D4A62A]" />
              Estado EOD
            </div>
            {loadingStatus ? (
              <><Skeleton className="h-8 w-32 mt-2" /><Skeleton className="h-4 w-44 mt-2" /></>
            ) : (
              <>
                <p className="text-2xl font-bold text-[#062A66] mt-2">{dailyStatus?.eodGenerated ? humanizeCode(eod?.status || 'EJECUTADO') : 'Sin ejecución'}</p>
                <p className="text-xs text-slate-500 mt-2">{dailyStatus?.eodGenerated ? formatDateTime(eod?.finishedAt || eod?.startedAt) : 'No disponible'}</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 mb-6">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-end">
            <div className="flex-1">
              <label className="text-sm font-semibold text-slate-700">Fecha a consultar</label>
              <input
                type="date"
                value={date}
                onChange={(event) => { setSuccess(''); setDate(event.target.value); }}
                className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white"
              />
              <p className="mt-2 text-xs text-slate-500">La información se actualiza automáticamente al cambiar la fecha.</p>
            </div>
            {activeDate && date !== activeDate && (
              <button
                type="button"
                onClick={() => setDate(activeDate)}
                className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#062A66] font-semibold"
              >
                Ir a fecha activa
              </button>
            )}
            <button
              onClick={openEodDialog}
              disabled={!canOpenEodDialog}
              className="px-5 py-2.5 rounded-lg bg-[#D4A62A] text-[#041E4D] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <PlayCircle className="w-4 h-4" />
              {running ? 'Ejecutando...' : 'Ejecutar EOD'}
            </button>
          </div>

          {loadingStatus ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
              {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-20 w-full" />)}
            </div>
          ) : dailyStatus && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-slate-500 font-semibold">
                  <CalendarCheck2 className="w-4 h-4" /> Día seleccionado
                </div>
                <p className="font-bold text-[#062A66] mt-2">{dayTypeLabel(dailyStatus)}</p>
                <p className="text-xs text-slate-500 mt-1">{dailyStatus.dayDescription || 'Sin novedad de calendario.'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-slate-500 font-semibold">
                  <Info className="w-4 h-4" /> Jornada consultada
                </div>
                <p className="font-bold text-[#062A66] mt-2">{humanizeCode(dailyStatus.accountingDateStatus)}</p>
                <p className="text-xs text-slate-500 mt-1">{dailyStatus.activeAccountingDate ? 'Es la jornada activa.' : dailyStatus.accountingDateRegistered ? 'Consulta histórica.' : 'No existe jornada registrada.'}</p>
              </div>
              <div className={`rounded-xl border p-4 ${execution?.normalExecutionAllowed ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-slate-500 font-semibold">
                  <Clock3 className="w-4 h-4" /> Ventana EOD
                </div>
                <p className={`font-bold mt-2 ${execution?.normalExecutionAllowed ? 'text-emerald-800' : 'text-amber-900'}`}>
                  {execution?.normalExecutionAllowed ? 'Ejecución normal habilitada' : 'Ejecución normal restringida'}
                </p>
                <p className="text-xs text-slate-600 mt-1">Corte {shortTime(execution?.cutoffTime)} · Fin {shortTime(execution?.endTime)} · Servidor {execution?.serverDate || '—'} {shortTime(execution?.serverTime)}</p>
              </div>
            </div>
          )}

          {dailyStatus && !loadingStatus && execution?.restrictionMessage && selectedDateIsActive && (
            <div className={`mt-4 rounded-xl border p-4 flex gap-3 ${overrideAvailableToUser ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{execution.restrictionMessage}</p>
                <p className="text-sm mt-1">
                  {overrideAvailableToUser
                    ? 'Como Administrador Core puede registrar una excepción justificada y auditada.'
                    : execution.overrideRequired
                      ? 'La ejecución excepcional está reservada al Administrador Core.'
                      : 'La acción permanece bloqueada para este estado de jornada.'}
                </p>
              </div>
            </div>
          )}

          {activeDate && date && date !== activeDate && (
            <p className="mt-4 text-sm text-amber-800">La consulta histórica está disponible, pero el EOD solo puede ejecutarse para la fecha contable activa {activeDate}.</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-[#062A66]">Balance de comprobación</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total deudor</p>
              <p className="text-xl font-bold text-[#062A66]">{hasBalance ? formatCurrency(totalDebit) : '—'}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total acreedor</p>
              <p className="text-xl font-bold text-[#062A66]">{hasBalance ? formatCurrency(totalCredit) : '—'}</p>
            </div>
          </div>

          {loadingStatus ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="grid grid-cols-4 gap-4 border-b pb-3">
                  <Skeleton className="h-5 w-20" /><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-24 justify-self-end" /><Skeleton className="h-5 w-24 justify-self-end" />
                </div>
              ))}
            </div>
          ) : details.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">No existe un balance generado para la fecha seleccionada.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-slate-50">
                    <th className="text-left p-3">Código</th>
                    <th className="text-left p-3">Cuenta contable</th>
                    <th className="text-right p-3">Saldo deudor</th>
                    <th className="text-right p-3">Saldo acreedor</th>
                  </tr>
                </thead>
                <tbody>
                  {details.map((line: any, index) => (
                    <tr key={line.code || line.accountCode || index} className="border-b last:border-b-0">
                      <td className="p-3 font-mono">{line.code || line.accountCode || '—'}</td>
                      <td className="p-3">{line.name || line.accountName || 'Cuenta contable'}</td>
                      <td className="p-3 text-right">{formatCurrency(line.debitBalance ?? line.debit ?? 0)}</td>
                      <td className="p-3 text-right">{formatCurrency(line.creditBalance ?? line.credit ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showEodConfirm} onOpenChange={setShowEodConfirm}>
        <DialogContent className="max-w-xl overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>Confirmar cierre de fin de día</DialogTitle>
            <DialogDescription>Se cerrará la jornada activa {activeDate || 'no disponible'} y el Core abrirá automáticamente el siguiente día hábil.</DialogDescription>
          </DialogHeader>

          <div className={`rounded-xl border p-4 text-sm space-y-2 ${requiresOverride ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-blue-100 bg-blue-50 text-blue-950'}`}>
            <p className="font-bold">{requiresOverride ? 'Excepción operativa requerida' : 'Ejecución dentro de ventana normal'}</p>
            <p>{requiresOverride ? execution?.restrictionMessage : 'La fecha y hora del servidor cumplen la ventana operativa configurada.'}</p>
            <p>• El Core validará el cuadre antes de cerrar.</p>
            <p>• El EOD exitoso generará el balance y abrirá el siguiente día hábil.</p>
          </div>

          {requiresOverride && (
            <label className="text-sm font-semibold text-slate-700">
              Motivo de excepción auditada
              <textarea
                value={overrideReason}
                onChange={(event) => setOverrideReason(event.target.value)}
                maxLength={500}
                rows={4}
                placeholder="Describa la autorización y la causa operativa (mínimo 10 caracteres)."
                className="mt-2 w-full px-3 py-2.5 border border-slate-300 rounded-lg resize-y"
              />
              <span className={`block mt-1 text-xs ${overrideReason.trim().length >= 10 ? 'text-emerald-700' : 'text-slate-500'}`}>
                {overrideReason.trim().length}/500 caracteres · mínimo 10
              </span>
            </label>
          )}

          <div className="flex justify-end gap-3">
            <button onClick={() => setShowEodConfirm(false)} disabled={running} className="px-5 py-2.5 border rounded-lg font-semibold">Cancelar</button>
            <button onClick={runEod} disabled={!canConfirmEod} className="px-5 py-2.5 rounded-lg bg-[#062A66] text-white font-bold disabled:opacity-50">
              {running ? 'Ejecutando...' : requiresOverride ? 'Autorizar y ejecutar' : 'Ejecutar EOD'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
