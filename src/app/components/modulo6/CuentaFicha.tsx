import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { RefreshCw } from 'lucide-react';
import { CuentaService } from '../../services/cuentaService';
import { TransaccionService } from '../../services/transaccionService';
import { ClienteService, getNombreCompleto } from '../../services/clienteService';
import { SucursalService } from '../../services/sucursalService';
import { CatalogoService } from '../../services/catalogoService';
import { formatCurrency, formatDateTime, humanizeCode, statusClass, statusLabel } from '../../utils/formatters';
import type { CuentaResponse, SaldoResponse, CambioEstadoData, BloqueoData } from '../../services/cuentaService';
import type { MovimientoCuentaResponse } from '../../services/transaccionService';
import type { ClienteDetalleResponse } from '../../services/clienteService';
import type { SucursalResponse } from '../../services/sucursalService';
import { useAuth } from '../../context/AuthContext';

interface CuentaFichaProps {
  navigate: (screen: string, id?: string) => void;
  numeroCuenta: string | null;
}

export default function CuentaFicha({ navigate, numeroCuenta }: CuentaFichaProps) {
  const { hasRole } = useAuth();
  const [cuenta, setCuenta] = useState<CuentaResponse | null>(null);
  const [saldo, setSaldo] = useState<SaldoResponse | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoCuentaResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMovimientos, setLoadingMovimientos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cliente, setCliente] = useState<ClienteDetalleResponse | null>(null);
  const [sucursal, setSucursal] = useState<SucursalResponse | null>(null);
  const [showEstadoModal, setShowEstadoModal] = useState(false);
  const [showBloqueoModal, setShowBloqueoModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [subtypeNames, setSubtypeNames] = useState<Record<string,string>>({});
  const [purposeOptions, setPurposeOptions] = useState<string[]>([]);
  const [configForm, setConfigForm] = useState({ operationalAlias: '', accountPurpose: '', favoritePaymentAccount: false, massPaymentMainAccount: false });
  const [estadoFormData, setEstadoFormData] = useState({
    status: '' as 'ACTIVA' | 'INACTIVA' | 'BLOQUEADA' | 'SUSPENDIDA',
    reason: '',
  });
  const [bloqueoFormData, setBloqueoFormData] = useState({
    amount: '',
    reason: '',
    orderingAuthority: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formErrores, setFormErrores] = useState<Record<string, string>>({});

  const cargarMovimientos = async (num: string) => {
    setLoadingMovimientos(true);
    try {
      const movs = await TransaccionService.obtenerMovimientosPorCuenta(num);
      setMovimientos(movs);
    } catch {
      setMovimientos([]);
    } finally {
      setLoadingMovimientos(false);
    }
  };

  useEffect(() => {
    if (!numeroCuenta) return;
    setLoading(true);
    setError(null);

    Promise.all([
      CuentaService.obtenerPorNumero(numeroCuenta),
      CuentaService.obtenerSaldo(numeroCuenta),
      CatalogoService.obtenerSubtiposCuenta().catch(() => []),
      CuentaService.listarTodas().catch(() => []),
    ])
      .then(([cuentaData, saldoData, subtypes, allAccounts]) => {
        setSubtypeNames(Object.fromEntries(subtypes.map((item) => [item.code, item.name || item.description || humanizeCode(item.code)])));
        setPurposeOptions(Array.from(new Set([cuentaData.accountPurpose, ...allAccounts.map((item) => item.accountPurpose)].filter(Boolean))));
        setCuenta(cuentaData);
        setSaldo(saldoData);
        cargarMovimientos(numeroCuenta);
        if (cuentaData.customerUuid) {
          ClienteService.obtenerPorUuid(cuentaData.customerUuid)
            .then(setCliente)
            .catch(() => {});
        }
        if (cuentaData.branchCode) {
          SucursalService.obtenerPorCodigo(cuentaData.branchCode)
            .then(setSucursal)
            .catch(() => {});
        }
      })
      .catch(err => setError(err.message || 'Error al cargar datos de la cuenta'))
      .finally(() => setLoading(false));
  }, [numeroCuenta]);

  if (loading) {
    return (
      <div className="p-8 bg-[#F5F7FA] min-h-full flex items-center justify-center">
        <p className="text-gray-500">Cargando datos de la cuenta...</p>
      </div>
    );
  }

  if (error || !cuenta) {
    return (
      <div className="p-8 bg-[#F5F7FA] min-h-full">
        <div className="p-4 bg-red-50 border border-red-300 rounded-lg text-red-800">
          ⚠️ {error || 'Cuenta no encontrada'}
        </div>
        <button
          onClick={() => navigate('cuentas')}
          className="mt-4 px-4 py-2 bg-[#0D1B4B] text-white rounded-lg"
        >
          Volver a Cuentas
        </button>
      </div>
    );
  }

  const saldoContable = saldo ? Number(saldo.accountingBalance) : Number(cuenta.accountingBalance);
  const saldoDisponible = saldo ? Number(saldo.availableBalance) : Number(cuenta.availableBalance);
  const totalBloqueado = saldo ? Number(saldo.withheldAmount) : (saldoContable - saldoDisponible);

  const handleAbrirEstadoModal = () => {
    if (!cuenta) return;
    const opciones = ['ACTIVA', 'INACTIVA', 'BLOQUEADA', 'SUSPENDIDA'] as const;
    const siguiente = opciones.find(e => e !== cuenta.status) || 'INACTIVA';
    setEstadoFormData({
      status: siguiente,
      reason: '',
    });
    setFormErrores({});
    setShowEstadoModal(true);
  };

  const handleGuardarEstado = async () => {
    if (!cuenta) return;

    const nuevosErrores: Record<string, string> = {};
    if (!estadoFormData.reason.trim()) nuevosErrores.reason = 'El motivo es obligatorio.';

    if (Object.keys(nuevosErrores).length > 0) {
      setFormErrores(nuevosErrores);
      return;
    }

    setSubmitting(true);
    try {
      const data: CambioEstadoData = {
        status: estadoFormData.status,
        reason: estadoFormData.reason.trim(),
      };
      const actualizada = await CuentaService.cambiarEstado(cuenta.accountNumber, data);
      setCuenta(actualizada);
      setShowEstadoModal(false);
      if (numeroCuenta) {
        const saldoData = await CuentaService.obtenerSaldo(numeroCuenta);
        setSaldo(saldoData);
      }
    } catch (err: any) {
      setFormErrores({ general: err.message || 'Error al cambiar estado' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAbrirBloqueoModal = () => {
    setBloqueoFormData({
      amount: '',
      reason: '',
      orderingAuthority: '',
    });
    setFormErrores({});
    setShowBloqueoModal(true);
  };

  const handleGuardarBloqueo = async () => {
    if (!cuenta) return;

    const nuevosErrores: Record<string, string> = {};
    if (!bloqueoFormData.amount.trim()) nuevosErrores.amount = 'El monto es obligatorio.';
    else if (isNaN(Number(bloqueoFormData.amount)) || Number(bloqueoFormData.amount) <= 0) {
      nuevosErrores.amount = 'Ingrese un monto válido mayor a 0.';
    }
    if (!bloqueoFormData.reason.trim()) nuevosErrores.reason = 'El motivo es obligatorio.';

    if (Object.keys(nuevosErrores).length > 0) {
      setFormErrores(nuevosErrores);
      return;
    }

    setSubmitting(true);
    try {
      const data: BloqueoData = {
        amount: Number(bloqueoFormData.amount),
        reason: bloqueoFormData.reason.trim(),
        orderingAuthority: bloqueoFormData.orderingAuthority.trim() || undefined,
      };
      await CuentaService.crearBloqueo(cuenta.accountNumber, data);
      setShowBloqueoModal(false);
      if (numeroCuenta) {
        const saldoData = await CuentaService.obtenerSaldo(numeroCuenta);
        setSaldo(saldoData);
      }
    } catch (err: any) {
      setFormErrores({ general: err.message || 'Error al crear bloqueo' });
    } finally {
      setSubmitting(false);
    }
  };

  const abrirConfiguracion = () => {
    setConfigForm({
      operationalAlias: cuenta.operationalAlias || '',
      accountPurpose: cuenta.accountPurpose || '',
      favoritePaymentAccount: Boolean(cuenta.favoritePaymentAccount),
      massPaymentMainAccount: Boolean(cuenta.massPaymentMainAccount),
    });
    setFormErrores({});
    setShowConfigModal(true);
  };

  const guardarConfiguracion = async () => {
    setSubmitting(true); setFormErrores({});
    try {
      const updated = await CuentaService.actualizarConfiguracionPagos(cuenta.accountNumber, configForm);
      setCuenta(updated); setShowConfigModal(false);
    } catch (err: any) { setFormErrores({ general: err?.message || 'No fue posible actualizar la configuración de pagos.' }); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold text-[#0D1B4B] mb-2">Ficha de Cuenta</h1>
        <p className="text-gray-600">Información detallada de la cuenta {cuenta.accountNumber}</p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl text-[#0D1B4B]">{cuenta.operationalAlias || subtypeNames[cuenta.subtypeCode] || 'Cuenta bancaria'}</CardTitle>
              <p className="text-gray-600 mt-1">N.º {cuenta.accountNumber} · {subtypeNames[cuenta.subtypeCode] || humanizeCode(cuenta.subtypeCode)} · {sucursal?.name || humanizeCode(cuenta.branchCode)}</p><p className="text-sm text-gray-500 mt-1">Titular: {cliente ? getNombreCompleto(cliente) : cuenta.holderName}</p>
            </div>
            <Badge className={statusClass(cuenta.status)}>{statusLabel(cuenta.status)}</Badge>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-3 gap-6 mb-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600 mb-2">Saldo Contable</p>
            <p className="text-3xl font-bold text-[#0D1B4B]">{formatCurrency(saldoContable)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600 mb-2">Total Bloqueado</p>
            <p className="text-3xl font-bold text-orange-600">{formatCurrency(totalBloqueado)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Saldo Disponible</p>
              <RefreshCw
                className="w-4 h-4 text-gray-400 cursor-pointer hover:text-gray-600"
                onClick={async () => {
                  if (!numeroCuenta) return;
                  try {
                    const saldoData = await CuentaService.obtenerSaldo(numeroCuenta);
                    setSaldo(saldoData);
                  } catch {}
                }}
              />
            </div>
            <p className="text-3xl font-bold text-green-600">{formatCurrency(saldoDisponible)}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="saldo">
        <TabsList className="mb-6">
          <TabsTrigger value="saldo">Saldo y Bloqueos</TabsTrigger>
          <TabsTrigger value="movimientos">Movimientos</TabsTrigger>
        </TabsList>

        <TabsContent value="saldo">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#0D1B4B]">Información de la Cuenta</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div><p className="text-sm text-gray-600 mb-1">Producto</p><p className="font-medium">{subtypeNames[cuenta.subtypeCode] || humanizeCode(cuenta.subtypeCode)}</p></div>
                <div><p className="text-sm text-gray-600 mb-1">Propósito</p><p className="font-medium">{humanizeCode(cuenta.accountPurpose || 'GENERAL')}</p></div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Cuenta Favorita Pagos</p>
                  <p className="font-medium">{cuenta.favoritePaymentAccount ? 'Sí' : 'No'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Cuenta Matriz Pagos</p>
                  <p className="font-medium">{cuenta.massPaymentMainAccount ? 'Sí' : 'No'}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-4">
                {hasRole(['SUPERVISOR_AGENCIA','ADMIN_CORE']) && <button onClick={abrirConfiguracion} className="px-6 py-2 bg-[#062A66] text-white rounded-lg hover:bg-[#041E4D]">Configurar cuenta</button>}
                <button onClick={handleAbrirEstadoModal} className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700">
                  Cambiar Estado
                </button>
                {hasRole(['ADMIN_CORE']) && (
                  <button onClick={handleAbrirBloqueoModal} className="px-6 py-2 bg-[#C9A84C] text-[#0D1B4B] rounded-lg hover:bg-[#b89640]">
                    Agregar Bloqueo
                  </button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movimientos">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#0D1B4B]">Movimientos Recientes</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingMovimientos ? (
                <p className="text-gray-500 py-4">Cargando movimientos...</p>
              ) : movimientos.length === 0 ? (
                <p className="text-gray-500 py-4">No hay movimientos registrados para esta cuenta</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Fecha</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Tipo</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Monto</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Saldo Resultante</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Descripción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientos.map((mov) => (
                        <tr key={mov.transactionUuid} className="border-b hover:bg-gray-50">
                          <td className="py-3 px-4 text-sm">
                            {formatDateTime(mov.timestamp)}
                          </td>
                          <td className="py-3 px-4 text-sm">
                            <span className={mov.movementType === 'DEBIT' ? 'text-red-600 font-medium' : 'text-green-600 font-medium'}>
                              {mov.movementType === 'DEBIT' ? 'Débito' : 'Crédito'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm font-medium">
                            {formatCurrency(mov.amount)}
                          </td>
                          <td className="py-3 px-4 text-sm">
                            {formatCurrency(mov.resultingAccountingBalance)}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-600">{humanizeCode(mov.subtypeCode)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showConfigModal} onOpenChange={setShowConfigModal}>
        <DialogContent>
          <DialogHeader><DialogTitle className="text-[#0D1B4B]">Configuración operativa de la cuenta</DialogTitle><DialogDescription>Defina alias, propósito y uso para pagos. Estas opciones no conceden permisos de usuario.</DialogDescription></DialogHeader>
          <div className="space-y-4 py-4">
            <div><Label>Alias operativo</Label><Input className="mt-2" value={configForm.operationalAlias} onChange={(e)=>setConfigForm({...configForm,operationalAlias:e.target.value})}/></div>
            <div><Label>Propósito</Label><select className="w-full mt-2 px-3 py-2 border rounded-lg" value={configForm.accountPurpose} onChange={(e)=>setConfigForm({...configForm,accountPurpose:e.target.value})}><option value="">Sin propósito específico</option>{purposeOptions.map((purpose)=><option key={purpose} value={purpose}>{humanizeCode(purpose)}</option>)}</select><p className="text-xs text-gray-500 mt-1">Las opciones provienen de propósitos ya registrados por el Core; falta un catálogo administrativo específico.</p></div>
            <label className="flex gap-3 items-center p-3 border rounded-lg"><input type="checkbox" checked={configForm.favoritePaymentAccount} onChange={(e)=>setConfigForm({...configForm,favoritePaymentAccount:e.target.checked})}/><span><strong>Cuenta favorita para pagos</strong><br/><small className="text-gray-500">Usada como preferencia operativa, especialmente en integraciones.</small></span></label>
            <label className="flex gap-3 items-center p-3 border rounded-lg"><input type="checkbox" checked={configForm.massPaymentMainAccount} onChange={(e)=>setConfigForm({...configForm,massPaymentMainAccount:e.target.checked})}/><span><strong>Cuenta matriz de pagos masivos</strong><br/><small className="text-gray-500">Cuenta de cargo principal para el Switch, cuando el servicio está habilitado.</small></span></label>
            {formErrores.general && <p className="text-sm text-red-600">{formErrores.general}</p>}
          </div>
          <DialogFooter><button onClick={()=>setShowConfigModal(false)} className="px-4 py-2 bg-gray-200 rounded-lg">Cancelar</button><button onClick={guardarConfiguracion} disabled={submitting} className="px-4 py-2 bg-[#062A66] text-white rounded-lg disabled:opacity-50">{submitting?'Guardando...':'Guardar'}</button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Cambiar Estado */}
      <Dialog open={showEstadoModal} onOpenChange={setShowEstadoModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#0D1B4B]">Cambiar Estado de la Cuenta</DialogTitle>
            <DialogDescription>
              Estado actual: <strong>{cuenta?.status}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Nuevo Estado *</Label>
              <select
                value={estadoFormData.status}
                onChange={(e) => {
                  setEstadoFormData({ ...estadoFormData, status: e.target.value as any });
                  setFormErrores((prev) => ({ ...prev, status: '' }));
                }}
                className="w-full mt-2 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D1B4B]/40"
              >
                {['ACTIVA', 'INACTIVA', 'BLOQUEADA', 'SUSPENDIDA']
                  .filter(e => e !== cuenta?.status)
                  .map(e => (
                    <option key={e} value={e}>{e}</option>
                  ))
                }
              </select>
            </div>
            <div>
              <Label>Motivo del Cambio *</Label>
              <Input
                value={estadoFormData.reason}
                onChange={(e) => {
                  setEstadoFormData({ ...estadoFormData, reason: e.target.value });
                  setFormErrores((prev) => ({ ...prev, reason: '' }));
                }}
                placeholder="Ingrese el motivo del cambio de estado"
                className={`mt-2 ${formErrores.reason ? 'border-red-400' : ''}`}
              />
              {formErrores.reason && <p className="text-xs text-red-600 mt-1">{formErrores.reason}</p>}
            </div>
            {formErrores.general && <p className="text-xs text-red-600 mt-2">{formErrores.general}</p>}
          </div>
          <DialogFooter className="mt-4">
            <button
              onClick={() => setShowEstadoModal(false)}
              disabled={submitting}
              className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleGuardarEstado}
              disabled={submitting}
              className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Confirmar Cambio'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Agregar Bloqueo */}
      <Dialog open={showBloqueoModal} onOpenChange={setShowBloqueoModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#0D1B4B]">Agregar Bloqueo</DialogTitle>
            <DialogDescription>
              Bloquear monto del saldo disponible de la cuenta
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Monto a Bloquear *</Label>
              <Input
                type="number"
                value={bloqueoFormData.amount}
                onChange={(e) => {
                  setBloqueoFormData({ ...bloqueoFormData, amount: e.target.value });
                  setFormErrores((prev) => ({ ...prev, amount: '' }));
                }}
                className={`mt-2 ${formErrores.amount ? 'border-red-400' : ''}`}
                placeholder="0.00"
                step="0.01"
                min="0"
              />
              {formErrores.amount && <p className="text-xs text-red-600 mt-1">{formErrores.amount}</p>}
            </div>
            <div>
              <Label>Motivo del Bloqueo *</Label>
              <Input
                value={bloqueoFormData.reason}
                onChange={(e) => {
                  setBloqueoFormData({ ...bloqueoFormData, reason: e.target.value });
                  setFormErrores((prev) => ({ ...prev, reason: '' }));
                }}
                className={`mt-2 ${formErrores.reason ? 'border-red-400' : ''}`}
                placeholder="Ingrese el motivo del bloqueo"
              />
              {formErrores.reason && <p className="text-xs text-red-600 mt-1">{formErrores.reason}</p>}
            </div>
            <div>
              <Label>Autoridad Ordenante (Opcional)</Label>
              <Input
                value={bloqueoFormData.orderingAuthority}
                onChange={(e) => {
                  setBloqueoFormData({ ...bloqueoFormData, orderingAuthority: e.target.value });
                }}
                className="mt-2"
                placeholder="Autoridad que ordena el bloqueo"
              />
            </div>
            {formErrores.general && <p className="text-xs text-red-600 mt-2">{formErrores.general}</p>}
          </div>
          <DialogFooter className="mt-4">
            <button
              onClick={() => setShowBloqueoModal(false)}
              disabled={submitting}
              className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleGuardarBloqueo}
              disabled={submitting}
              className="px-4 py-2 bg-[#C9A84C] text-[#0D1B4B] rounded-lg hover:bg-[#b89640] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Crear Bloqueo'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
