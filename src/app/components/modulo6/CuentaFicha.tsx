import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Skeleton } from '../ui/skeleton';
import { RefreshCw, ShieldCheck, Unlock, Clock3 } from 'lucide-react';
import { CuentaService } from '../../services/cuentaService';
import { TransaccionService } from '../../services/transaccionService';
import { ClienteService, getNombreCompleto } from '../../services/clienteService';
import { SucursalService } from '../../services/sucursalService';
import { CatalogoService, SubtipoCuentaResponse } from '../../services/catalogoService';
import { formatCurrency, formatDateTime, humanizeCode, statusClass, statusLabel } from '../../utils/formatters';
import type { CuentaResponse, SaldoResponse, CambioEstadoData, BloqueoData, BloqueoResponse, HistorialEstadoCuentaResponse } from '../../services/cuentaService';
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
  const [bloqueos, setBloqueos] = useState<BloqueoResponse[]>([]);
  const [historialEstados, setHistorialEstados] = useState<HistorialEstadoCuentaResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMovimientos, setLoadingMovimientos] = useState(false);
  const [loadingBloqueos, setLoadingBloqueos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cliente, setCliente] = useState<ClienteDetalleResponse | null>(null);
  const [sucursal, setSucursal] = useState<SucursalResponse | null>(null);
  const [showEstadoModal, setShowEstadoModal] = useState(false);
  const [showBloqueoModal, setShowBloqueoModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [subtypeNames, setSubtypeNames] = useState<Record<string,string>>({});
  const [subtypeMetadata, setSubtypeMetadata] = useState<Record<string, SubtipoCuentaResponse>>({});
  const [purposeOptions, setPurposeOptions] = useState<string[]>([]);
  const [configForm, setConfigForm] = useState({ operationalAlias: '', accountPurpose: '', favoritePaymentAccount: false, massPaymentMainAccount: false, overdraftAllowed: false, overdraftLimit: '' });
  const [estadoFormData, setEstadoFormData] = useState({
    status: '' as 'ACTIVA' | 'INACTIVA' | 'BLOQUEADA' | 'SUSPENDIDA',
    reason: '',
  });
  const [bloqueoFormData, setBloqueoFormData] = useState({
    amount: '',
    reason: '',
    orderingAuthority: '',
    expiresAt: '',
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


  const cargarControlOperativo = async (num: string) => {
    setLoadingBloqueos(true);
    try {
      const [blocks, statusHistory] = await Promise.all([
        CuentaService.listarBloqueos(num),
        CuentaService.obtenerHistorialEstados(num),
      ]);
      setBloqueos(blocks);
      setHistorialEstados(statusHistory);
    } catch {
      setBloqueos([]);
      setHistorialEstados([]);
    } finally {
      setLoadingBloqueos(false);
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
    ])
      .then(([cuentaData, saldoData, subtypes]) => {
        setSubtypeNames(Object.fromEntries(subtypes.map((item) => [item.code, item.name || item.description || humanizeCode(item.code)])));
        setSubtypeMetadata(Object.fromEntries(subtypes.map((item) => [item.code, item])));
        const currentSubtype = subtypes.find((item) => item.code === cuentaData.subtypeCode);
        setPurposeOptions(
          currentSubtype?.allowedPurposes?.length
            ? currentSubtype.allowedPurposes
            : [cuentaData.accountPurpose].filter(Boolean),
        );
        setCuenta(cuentaData);
        setSaldo(saldoData);
        cargarMovimientos(numeroCuenta);
        cargarControlOperativo(numeroCuenta);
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
      <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="rounded-xl border bg-white p-6 space-y-4">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-xl border bg-white p-6 space-y-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-9 w-40" />
            </div>
          ))}
        </div>
        <div className="rounded-xl border bg-white p-6 space-y-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-5 w-full" />
          ))}
        </div>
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
  const estadosDisponibles = ['ACTIVA', 'INACTIVA', 'BLOQUEADA', 'SUSPENDIDA']
    .filter((estado) => estado !== cuenta.status);
  const bloqueoActivo = cuenta.status === 'ACTIVA';
  const activeBlocks = bloqueos.filter((bloqueo) => bloqueo.status === 'ACTIVO');
  const statusHelp: Record<string, string> = {
    ACTIVA: 'Permite operaciones financieras según saldo disponible.',
    INACTIVA: 'Admite depósitos en efectivo, pero no permite retiros ni operaciones digitales.',
    BLOQUEADA: 'Admite depósitos en efectivo, pero bloquea retiros, transferencias y pagos masivos.',
    SUSPENDIDA: 'Restricción operativa total: no admite créditos ni débitos.',
  };
  const currentSubtype = subtypeMetadata[cuenta.subtypeCode];
  const overdraftEligible = cliente?.customerType === 'JURIDICO'
    && currentSubtype?.baseType === 'CORRIENTE'
    && Boolean(currentSubtype?.supportsMassPayments);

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
        const [saldoData] = await Promise.all([
          CuentaService.obtenerSaldo(numeroCuenta),
          cargarControlOperativo(numeroCuenta),
        ]);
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
      expiresAt: '',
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
    if (bloqueoFormData.expiresAt && new Date(bloqueoFormData.expiresAt).getTime() <= Date.now()) {
      nuevosErrores.expiresAt = 'La expiración debe ser posterior al momento actual.';
    }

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
        expiresAt: bloqueoFormData.expiresAt ? `${bloqueoFormData.expiresAt}${bloqueoFormData.expiresAt.length === 16 ? ':00' : ''}` : undefined,
      };
      await CuentaService.crearBloqueo(cuenta.accountNumber, data);
      setShowBloqueoModal(false);
      if (numeroCuenta) {
        const [saldoData] = await Promise.all([
          CuentaService.obtenerSaldo(numeroCuenta),
          cargarControlOperativo(numeroCuenta),
        ]);
        setSaldo(saldoData);
      }
    } catch (err: any) {
      setFormErrores({ general: err.message || 'Error al crear bloqueo' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLiberarBloqueo = async (blockUuid: string) => {
    if (!cuenta || !window.confirm('¿Confirma la liberación de este bloqueo monetario?')) return;
    setSubmitting(true);
    try {
      await CuentaService.liberarBloqueo(cuenta.accountNumber, blockUuid);
      const [saldoData] = await Promise.all([
        CuentaService.obtenerSaldo(cuenta.accountNumber),
        cargarControlOperativo(cuenta.accountNumber),
      ]);
      setSaldo(saldoData);
    } catch (err: any) {
      setFormErrores({ general: err.message || 'No fue posible liberar el bloqueo.' });
    } finally {
      setSubmitting(false);
    }
  };

  const abrirConfiguracion = () => {
    const isLegalCustomer = cliente?.customerType === 'JURIDICO';
    setConfigForm({
      operationalAlias: cuenta.operationalAlias || '',
      accountPurpose: cuenta.accountPurpose || '',
      favoritePaymentAccount: Boolean(cuenta.favoritePaymentAccount),
      massPaymentMainAccount: isLegalCustomer && Boolean(cuenta.massPaymentMainAccount),
      overdraftAllowed: overdraftEligible && Boolean(cuenta.overdraftAllowed),
      overdraftLimit: overdraftEligible && Number(cuenta.overdraftLimit) > 0 ? String(cuenta.overdraftLimit) : '',
    });
    setFormErrores({});
    setShowConfigModal(true);
  };

  const guardarConfiguracion = async () => {
    setFormErrores({});
    const overdraftLimit = Number(configForm.overdraftLimit || 0);
    if (configForm.overdraftAllowed && !configForm.massPaymentMainAccount) {
      setFormErrores({ general: 'El sobregiro para comisión requiere que la cuenta esté habilitada para pagos masivos.' });
      return;
    }
    if (configForm.overdraftAllowed && (!Number.isFinite(overdraftLimit) || overdraftLimit <= 0)) {
      setFormErrores({ general: 'Ingrese un límite de sobregiro mayor a cero.' });
      return;
    }

    setSubmitting(true);
    try {
      const updated = await CuentaService.actualizarConfiguracionPagos(cuenta.accountNumber, {
        operationalAlias: configForm.operationalAlias,
        accountPurpose: configForm.accountPurpose,
        favoritePaymentAccount: configForm.favoritePaymentAccount,
        massPaymentMainAccount: configForm.massPaymentMainAccount,
        overdraftAllowed: overdraftEligible ? configForm.overdraftAllowed : false,
        overdraftLimit: overdraftEligible && configForm.overdraftAllowed ? overdraftLimit : 0,
      });
      setCuenta(updated);
      setShowConfigModal(false);
    } catch (err: any) {
      setFormErrores({ general: err?.message || 'No fue posible actualizar la configuración de pagos.' });
    } finally {
      setSubmitting(false);
    }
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
                {cliente?.customerType === 'JURIDICO' && (
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Cuenta habilitada para pagos masivos</p>
                    <p className="font-medium">{cuenta.massPaymentMainAccount ? 'Sí' : 'No'}</p>
                  </div>
                )}
                {overdraftEligible && (
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Sobregiro para comisión masiva</p>
                    <p className="font-medium">{cuenta.overdraftAllowed ? `Sí · Límite ${formatCurrency(Number(cuenta.overdraftLimit))}` : 'No'}</p>
                    {cuenta.overdraftAllowed && <p className="text-xs text-gray-500 mt-1">Cupo adicional disponible: {formatCurrency(Number(cuenta.overdraftAvailable))}</p>}
                  </div>
                )}
              </div>
              <div className="grid lg:grid-cols-2 gap-6 mb-6">
                <div className="border rounded-xl p-4 bg-slate-50">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#062A66]" />
                      <h3 className="font-semibold text-[#0D1B4B]">Bloqueos monetarios</h3>
                    </div>
                    <Badge className="bg-orange-100 text-orange-800">{activeBlocks.length} activos</Badge>
                  </div>
                  {loadingBloqueos ? (
                    <p className="text-sm text-gray-500">Cargando bloqueos...</p>
                  ) : bloqueos.length === 0 ? (
                    <p className="text-sm text-gray-500">No existen bloqueos registrados.</p>
                  ) : (
                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {bloqueos.map((bloqueo) => (
                        <div key={bloqueo.blockUuid} className="bg-white border rounded-lg p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-[#0D1B4B]">{formatCurrency(Number(bloqueo.blockedAmount))}</p>
                              <p className="text-sm text-gray-700">{bloqueo.reason}</p>
                              <p className="text-xs text-gray-500 mt-1">
                                {bloqueo.orderingAuthority ? `Autoridad: ${bloqueo.orderingAuthority} · ` : ''}
                                Registrado: {formatDateTime(bloqueo.blockedAt)}
                              </p>
                              {bloqueo.expiresAt && (
                                <p className="text-xs text-gray-500 flex items-center gap-1 mt-1"><Clock3 className="w-3 h-3" /> Expira: {formatDateTime(bloqueo.expiresAt)}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <Badge className={bloqueo.status === 'ACTIVO' ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-700'}>{humanizeCode(bloqueo.status)}</Badge>
                              {bloqueo.status === 'ACTIVO' && hasRole(['ADMIN_CORE']) && (
                                <button
                                  onClick={() => handleLiberarBloqueo(bloqueo.blockUuid)}
                                  disabled={submitting}
                                  className="mt-2 flex items-center gap-1 text-xs text-[#062A66] hover:underline disabled:opacity-50"
                                >
                                  <Unlock className="w-3 h-3" /> Liberar
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border rounded-xl p-4 bg-slate-50">
                  <h3 className="font-semibold text-[#0D1B4B] mb-3">Historial de estados</h3>
                  {historialEstados.length === 0 ? (
                    <p className="text-sm text-gray-500">No existen cambios de estado registrados.</p>
                  ) : (
                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {historialEstados.map((item, index) => (
                        <div key={`${item.changedAt}-${index}`} className="bg-white border rounded-lg p-3">
                          <p className="text-sm font-medium">{statusLabel(item.previousStatus)} → {statusLabel(item.newStatus)}</p>
                          <p className="text-sm text-gray-700">{item.reason}</p>
                          <p className="text-xs text-gray-500 mt-1">{formatDateTime(item.changedAt)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {formErrores.general && <p className="text-sm text-red-600 mb-4">{formErrores.general}</p>}
              <div className="flex flex-wrap gap-4">
                {hasRole(['SUPERVISOR_AGENCIA','ADMIN_CORE']) && <button onClick={abrirConfiguracion} className="px-6 py-2 bg-[#062A66] text-white rounded-lg hover:bg-[#041E4D]">Configurar cuenta</button>}
                {hasRole(['SUPERVISOR_AGENCIA','ADMIN_CORE']) && (
                  <button onClick={handleAbrirEstadoModal} className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700">
                    Cambiar Estado
                  </button>
                )}
                {hasRole(['ADMIN_CORE']) && bloqueoActivo && (
                  <button onClick={handleAbrirBloqueoModal} className="px-6 py-2 bg-[#C9A84C] text-[#0D1B4B] rounded-lg hover:bg-[#b89640]">
                    Agregar Bloqueo Monetario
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
                            <span className={['DEBIT', 'DEBITO'].includes(mov.movementType) ? 'text-red-600 font-medium' : 'text-green-600 font-medium'}>
                              {['DEBIT', 'DEBITO'].includes(mov.movementType) ? 'Débito' : 'Crédito'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm font-medium">
                            {formatCurrency(mov.amount)}
                          </td>
                          <td className="py-3 px-4 text-sm">
                            {formatCurrency(mov.resultingAccountingBalance)}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-600">{mov.externalReference || mov.subtypeName || humanizeCode(mov.subtypeCode)}</td>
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
            <div><Label>Alias operativo (opcional)</Label><Input className="mt-2" value={configForm.operationalAlias} onChange={(e)=>setConfigForm({...configForm,operationalAlias:e.target.value})} maxLength={120}/><p className="text-xs text-gray-500 mt-1">Si queda vacío, se mostrará el nombre del producto.</p></div>
            <div><Label>Propósito</Label><select className="w-full mt-2 px-3 py-2 border rounded-lg" value={configForm.accountPurpose} onChange={(e)=>setConfigForm({...configForm,accountPurpose:e.target.value})}><option value="">Sin propósito específico</option>{purposeOptions.map((purpose)=><option key={purpose} value={purpose}>{humanizeCode(purpose)}</option>)}</select><p className="text-xs text-gray-500 mt-1">Las opciones corresponden a los propósitos permitidos por el producto.</p></div>
            <label className="flex gap-3 items-center p-3 border rounded-lg"><input type="checkbox" checked={configForm.favoritePaymentAccount} onChange={(e)=>setConfigForm({...configForm,favoritePaymentAccount:e.target.checked})}/><span><strong>Cuenta favorita para pagos</strong><br/><small className="text-gray-500">Usada como preferencia operativa, especialmente en integraciones.</small></span></label>
            {cliente?.customerType === 'JURIDICO' && currentSubtype?.supportsMassPayments && (
              <label className={`flex gap-3 items-center p-3 border rounded-lg ${cliente.massPaymentsEnabled ? '' : 'bg-slate-100 opacity-60'}`}>
                <input
                  type="checkbox"
                  disabled={!cliente.massPaymentsEnabled}
                  checked={configForm.massPaymentMainAccount}
                  onChange={(e)=>setConfigForm({
                    ...configForm,
                    massPaymentMainAccount: e.target.checked,
                    overdraftAllowed: e.target.checked ? configForm.overdraftAllowed : false,
                    overdraftLimit: e.target.checked ? configForm.overdraftLimit : '',
                  })}
                />
                <span><strong>Cuenta habilitada para pagos masivos</strong><br/><small className="text-gray-500">Puede seleccionarse como cuenta de cargo en lotes del Switch. Requiere el servicio habilitado en la empresa.</small></span>
              </label>
            )}
            {overdraftEligible && (
              <div className={`space-y-3 p-4 border rounded-lg ${configForm.massPaymentMainAccount ? '' : 'bg-slate-100 opacity-60'}`}>
                <label className="flex gap-3 items-center">
                  <input
                    type="checkbox"
                    disabled={!configForm.massPaymentMainAccount}
                    checked={configForm.overdraftAllowed}
                    onChange={(e)=>setConfigForm({
                      ...configForm,
                      overdraftAllowed: e.target.checked,
                      overdraftLimit: e.target.checked ? configForm.overdraftLimit : '',
                    })}
                  />
                  <span><strong>Autorizar sobregiro para comisión de pagos masivos</strong><br/><small className="text-gray-500">El cupo se usa únicamente para la comisión final del lote; no habilita retiros ni transferencias sin fondos.</small></span>
                </label>
                {configForm.overdraftAllowed && (
                  <div>
                    <Label>Límite autorizado *</Label>
                    <div className="relative mt-2">
                      <span className="absolute left-3 top-2.5 text-slate-500">$</span>
                      <Input
                        className="pl-7"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={configForm.overdraftLimit}
                        onChange={(e)=>setConfigForm({...configForm,overdraftLimit:e.target.value})}
                        placeholder="0.00"
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">La comisión se rechazará si el saldo resultante supera este límite.</p>
                  </div>
                )}
              </div>
            )}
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
                {estadosDisponibles.map((estado) => (
                  <option key={estado} value={estado}>{statusLabel(estado)}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">{statusHelp[estadoFormData.status]}</p>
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
              Reduce el saldo disponible sin alterar el saldo contable. El movimiento puede liberarse manualmente o expirar.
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
            <div>
              <Label>Expiración automática (Opcional)</Label>
              <Input
                type="datetime-local"
                value={bloqueoFormData.expiresAt}
                onChange={(e) => {
                  setBloqueoFormData({ ...bloqueoFormData, expiresAt: e.target.value });
                  setFormErrores((prev) => ({ ...prev, expiresAt: '' }));
                }}
                className={`mt-2 ${formErrores.expiresAt ? 'border-red-400' : ''}`}
              />
              <p className="text-xs text-gray-500 mt-1">Si se omite, el bloqueo permanecerá hasta su liberación manual.</p>
              {formErrores.expiresAt && <p className="text-xs text-red-600 mt-1">{formErrores.expiresAt}</p>}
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
