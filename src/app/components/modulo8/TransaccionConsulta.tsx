import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Search, RotateCcw, Copy, CheckCircle2, CreditCard, Fingerprint } from 'lucide-react';
import { TransaccionService } from '../../services/transaccionService';
import { CuentaService } from '../../services/cuentaService';
import { CatalogoService } from '../../services/catalogoService';
import { AuthService } from '../../services/authService';
import type { MovimientoCuentaResponse } from '../../services/transaccionService';
import type { CuentaResponse } from '../../services/cuentaService';
import { formatCurrency, formatDateTime, humanizeCode, maskAccount } from '../../utils/formatters';
import { parseApiError } from '../../utils/apiErrors';
import { useAuth } from '../../context/AuthContext';

interface Props {
  navigate: (screen: string, id?: string) => void;
}

type SearchMode = 'ACCOUNT' | 'UUID';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REVERSIBLE_TELLER_SUBTYPES = new Set(['DEP_VENTANILLA', 'RET_VENTANILLA']);

function canReverseTellerTransaction(transaction: MovimientoCuentaResponse): boolean {
  const status = String(transaction.status || '').trim().toUpperCase();
  const channel = String(transaction.channel || '').trim().toUpperCase();
  const subtypeCode = String(transaction.subtypeCode || '').trim().toUpperCase();

  return status === 'APLICADA'
    && channel === 'VENTANILLA'
    && REVERSIBLE_TELLER_SUBTYPES.has(subtypeCode);
}

export default function TransaccionConsulta({}: Props) {
  const { hasRole } = useAuth();
  const [mode, setMode] = useState<SearchMode>('ACCOUNT');
  const [numeroCuenta, setNumeroCuenta] = useState('');
  const [referencia, setReferencia] = useState('');
  const [cuenta, setCuenta] = useState<CuentaResponse | null>(null);
  const [resultados, setResultados] = useState<MovimientoCuentaResponse[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [buscando, setBuscando] = useState(false);
  const [reversando, setReversando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<MovimientoCuentaResponse | null>(null);
  const [motivoReverso, setMotivoReverso] = useState('');

  const usuarioPuedeReversar = hasRole(['SUPERVISOR_AGENCIA', 'ADMIN_CORE']);

  const visibles = useMemo(() => {
    if (mode === 'UUID') return resultados;

    const filtro = referencia.trim().toLowerCase();
    if (!filtro) return resultados;

    return resultados.filter((movement) =>
      movement.transactionUuid.toLowerCase().includes(filtro)
      || String(movement.externalReference || '').toLowerCase().includes(filtro)
      || String(movement.receiptNumber || '').toLowerCase().includes(filtro),
    );
  }, [mode, resultados, referencia]);

  const mostrarColumnaAccion = usuarioPuedeReversar
    && visibles.some(canReverseTellerTransaction);

  const cambiarModo = (nextMode: SearchMode) => {
    setMode(nextMode);
    setError(null);
    setMensaje(null);
    setCuenta(null);
    setResultados([]);
    setReferencia('');
    if (nextMode === 'UUID') setNumeroCuenta('');
  };

  const cargarNombresSubtipos = async () => {
    const subtypes = await CatalogoService.obtenerSubtiposTransaccion().catch(() => []);
    setNombres(Object.fromEntries(
      subtypes.map((subtype) => [
        subtype.code,
        subtype.name || subtype.description || humanizeCode(subtype.code),
      ]),
    ));
  };

  const handleBuscar = async () => {
    setError(null);
    setMensaje(null);

    if (mode === 'UUID') {
      const transactionUuid = referencia.trim();
      if (!UUID_PATTERN.test(transactionUuid)) {
        setError('Ingrese un UUID de transacción válido.');
        return;
      }

      setBuscando(true);
      setResultados([]);
      setCuenta(null);

      try {
        const transaction = await TransaccionService.obtenerPorUuid(transactionUuid);
        const [account] = await Promise.all([
          CuentaService.obtenerPorNumero(transaction.accountNumber),
          cargarNombresSubtipos(),
        ]);
        setCuenta(account);
        setResultados([transaction]);
      } catch (err: any) {
        const parsed = parseApiError(err, 'No fue posible consultar la transacción por UUID.');
        setError(parsed.message + (parsed.correlationId ? ` Referencia: ${parsed.correlationId}` : ''));
      } finally {
        setBuscando(false);
      }
      return;
    }

    const accountNumber = numeroCuenta.trim();
    if (!accountNumber) {
      setError('Ingrese el número de cuenta que desea consultar.');
      return;
    }

    setBuscando(true);
    setResultados([]);
    setCuenta(null);

    try {
      const [account, movements] = await Promise.all([
        CuentaService.obtenerPorNumero(accountNumber),
        TransaccionService.obtenerMovimientosPorCuenta(accountNumber),
        cargarNombresSubtipos(),
      ]);
      setCuenta(account);
      setResultados(Array.isArray(movements) ? movements : []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'No fue posible consultar la cuenta y sus movimientos.');
      setError(parsed.message + (parsed.correlationId ? ` Referencia: ${parsed.correlationId}` : ''));
    } finally {
      setBuscando(false);
    }
  };

  const abrirConfirmacionReverso = (transaction: MovimientoCuentaResponse) => {
    if (!usuarioPuedeReversar || !canReverseTellerTransaction(transaction)) return;
    setMotivoReverso('');
    setConfirm(transaction);
  };

  const executeReverse = async () => {
    if (!confirm || reversando) return;

    if (!canReverseTellerTransaction(confirm)) {
      setConfirm(null);
      setError('La operación seleccionada no admite reverso desde Ventanilla.');
      return;
    }

    const reason = motivoReverso.trim();
    if (reason.length < 5) {
      setError('Ingrese un motivo de reverso de al menos 5 caracteres.');
      return;
    }

    setReversando(confirm.transactionUuid);
    setError(null);
    setMensaje(null);

    try {
      const authenticatedUser = await AuthService.me();
      const userCoreUuid = authenticatedUser.referenceUuid?.trim();
      if (!userCoreUuid) {
        throw new Error('No fue posible identificar el perfil operativo del usuario autenticado.');
      }

      await TransaccionService.reversarTransaccion(confirm.transactionUuid, {
        reason,
        userCoreUuid,
        correlationId: crypto.randomUUID(),
      });

      setConfirm(null);
      setMotivoReverso('');
      setMensaje('Reverso procesado. La transacción original se conserva y se creó un movimiento compensatorio.');
      await handleBuscar();
    } catch (err: any) {
      const parsed = parseApiError(err, 'No fue posible ejecutar el reverso.');
      setError(
        parsed.message
        + (parsed.code ? ` (${parsed.code})` : '')
        + (parsed.correlationId ? ` Referencia: ${parsed.correlationId}` : ''),
      );
      setConfirm(null);
    } finally {
      setReversando(null);
    }
  };

  const searchDisabled = buscando
    || (mode === 'ACCOUNT' ? !numeroCuenta.trim() : !referencia.trim());

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-7">
        <p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Ventanilla y auditoría</p>
        <h1 className="text-3xl font-bold text-[#062A66]">Consulta de movimientos</h1>
        <p className="text-slate-600 mt-1">Consulte movimientos por cuenta o localice directamente una transacción por UUID.</p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-[#062A66] flex gap-2">
            <Search className="w-5 h-5" />
            Criterio de búsqueda
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 mb-4">
            <button
              onClick={() => cambiarModo('ACCOUNT')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold inline-flex gap-2 ${mode === 'ACCOUNT' ? 'bg-white text-[#062A66] shadow-sm' : 'text-slate-600'}`}
            >
              <CreditCard className="w-4 h-4" />
              Por cuenta
            </button>
            <button
              onClick={() => cambiarModo('UUID')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold inline-flex gap-2 ${mode === 'UUID' ? 'bg-white text-[#062A66] shadow-sm' : 'text-slate-600'}`}
            >
              <Fingerprint className="w-4 h-4" />
              Por UUID
            </button>
          </div>

          {mode === 'ACCOUNT' ? (
            <div className="grid md:grid-cols-[1fr_1fr_auto] gap-4 items-end">
              <div>
                <Label>Número de cuenta *</Label>
                <Input
                  value={numeroCuenta}
                  onChange={(event) => setNumeroCuenta(event.target.value.replace(/\D/g, ''))}
                  onKeyDown={(event) => event.key === 'Enter' && handleBuscar()}
                  placeholder="Ej. 0010000010749"
                  className="mt-2 font-mono"
                />
              </div>
              <div>
                <Label>Referencia, comprobante o UUID (opcional)</Label>
                <Input
                  value={referencia}
                  onChange={(event) => setReferencia(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && handleBuscar()}
                  placeholder="Filtrar los movimientos cargados"
                  className="mt-2 font-mono"
                />
              </div>
              <button
                onClick={handleBuscar}
                disabled={searchDisabled}
                className="px-6 py-2.5 rounded-lg bg-[#062A66] text-white font-semibold disabled:opacity-50"
              >
                {buscando ? 'Consultando...' : 'Consultar'}
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-[1fr_auto] gap-4 items-end">
              <div>
                <Label>UUID de transacción *</Label>
                <Input
                  value={referencia}
                  onChange={(event) => setReferencia(event.target.value.trim())}
                  onKeyDown={(event) => event.key === 'Enter' && handleBuscar()}
                  placeholder="Ej. 8d5d8673-3d06-482c-a0cb-68223b25acd9"
                  className="mt-2 font-mono"
                />
              </div>
              <button
                onClick={handleBuscar}
                disabled={searchDisabled}
                className="px-6 py-2.5 rounded-lg bg-[#062A66] text-white font-semibold disabled:opacity-50"
              >
                {buscando ? 'Consultando...' : 'Consultar'}
              </button>
            </div>
          )}

          {error && <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">{error}</div>}
          {mensaje && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-800 flex gap-2">
              <CheckCircle2 className="w-5 h-5" />
              {mensaje}
            </div>
          )}
        </CardContent>
      </Card>

      {cuenta && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <CardTitle className="text-[#062A66]">{cuenta.operationalAlias || 'Cuenta bancaria'}</CardTitle>
                <p className="text-sm text-slate-500 mt-1">{cuenta.holderName} · {maskAccount(cuenta.accountNumber)}</p>
              </div>
              <Badge className={String(cuenta.status).toUpperCase() === 'ACTIVA' ? 'bg-green-600' : 'bg-amber-500'}>
                {humanizeCode(cuenta.status)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {visibles.length === 0 ? (
              <div className="py-10 text-center text-slate-500">No se encontraron movimientos con los criterios indicados.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px]">
                  <thead>
                    <tr className="border-b bg-slate-50">
                      <th className="text-left p-3">Fecha y hora</th>
                      <th className="text-left p-3">Movimiento</th>
                      <th className="text-left p-3">Descripción</th>
                      <th className="text-right p-3">Monto</th>
                      <th className="text-right p-3">Saldo disponible</th>
                      <th className="text-left p-3">Referencia</th>
                      {mostrarColumnaAccion && <th className="p-3">Acción</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((movement) => {
                      const debit = movement.movementType === 'DEBIT' || movement.movementType === 'DEBITO';
                      const reversible = usuarioPuedeReversar && canReverseTellerTransaction(movement);
                      return (
                        <tr key={movement.transactionUuid} className="border-b hover:bg-slate-50">
                          <td className="p-3 text-sm">{formatDateTime(movement.timestamp)}</td>
                          <td className="p-3">
                            <Badge className={debit ? 'bg-blue-100 text-blue-800 border-blue-200' : 'bg-green-100 text-green-800 border-green-200'}>
                              {debit ? 'Débito' : 'Crédito'}
                            </Badge>
                          </td>
                          <td className="p-3 text-sm">
                            {movement.subtypeName || nombres[movement.subtypeCode] || humanizeCode(movement.subtypeCode)}
                          </td>
                          <td className="p-3 text-right font-semibold text-slate-900">
                            {debit ? '− ' : '+ '}{formatCurrency(movement.amount)}
                          </td>
                          <td className="p-3 text-right">{formatCurrency(movement.resultingAvailableBalance)}</td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs max-w-[190px] truncate" title={movement.transactionUuid}>
                                {movement.transactionUuid}
                              </span>
                              <button
                                title="Copiar UUID"
                                onClick={() => navigator.clipboard.writeText(movement.transactionUuid)}
                              >
                                <Copy className="w-4 h-4 text-slate-500" />
                              </button>
                            </div>
                          </td>
                          {mostrarColumnaAccion && (
                            <td className="p-3 text-center">
                              {reversible ? (
                                <button
                                  onClick={() => abrirConfirmacionReverso(movement)}
                                  disabled={!!reversando}
                                  className="inline-flex gap-2 items-center px-3 py-1.5 border border-red-200 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-40"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                  Reversar
                                </button>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open) {
            setConfirm(null);
            setMotivoReverso('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar reverso</DialogTitle>
            <DialogDescription>
              Esta acción no elimina la transacción original. El Core creará un movimiento compensatorio y conservará la trazabilidad.
            </DialogDescription>
          </DialogHeader>

          {confirm && (
            <div className="space-y-3 rounded-xl bg-slate-50 border p-4 text-sm">
              <p><b>Referencia:</b> <span className="font-mono">{confirm.transactionUuid}</span></p>
              <p><b>Movimiento:</b> {confirm.subtypeName || nombres[confirm.subtypeCode] || humanizeCode(confirm.subtypeCode)}</p>
              <p><b>Monto:</b> {formatCurrency(confirm.amount)}</p>
              <p><b>Fecha:</b> {formatDateTime(confirm.timestamp)}</p>
            </div>
          )}

          <div>
            <Label htmlFor="reversal-reason">Motivo del reverso *</Label>
            <textarea
              id="reversal-reason"
              value={motivoReverso}
              onChange={(event) => setMotivoReverso(event.target.value.slice(0, 300))}
              placeholder="Ej. Valor digitado incorrectamente y validado por supervisor"
              rows={3}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062A66] focus:ring-2 focus:ring-blue-100"
            />
            <p className="mt-1 text-xs text-slate-500">{motivoReverso.length}/300 caracteres</p>
          </div>

          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
            Ejecute esta acción únicamente cuando exista autorización y evidencia operacional.
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => {
                setConfirm(null);
                setMotivoReverso('');
              }}
              className="flex-1 py-2.5 border rounded-lg"
            >
              Cancelar
            </button>
            <button
              onClick={executeReverse}
              disabled={!!reversando || motivoReverso.trim().length < 5}
              className="flex-1 py-2.5 bg-red-700 text-white rounded-lg font-bold disabled:opacity-50"
            >
              {reversando ? 'Procesando...' : 'Confirmar reverso'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
