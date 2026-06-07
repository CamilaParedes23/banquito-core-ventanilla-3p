import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Alert, AlertDescription } from '../ui/alert';
import { ArrowLeft } from 'lucide-react';
import { TransaccionService, generarUuidTransaccion, type SubtipoTransaccionResponse } from '../../services/transaccionService';
import { CuentaService } from '../../services/cuentaService';
import { ClienteService } from '../../services/clienteService';
import { validarDebitoManual, debeBloquearFormularioDebito, debeDeshabilitarCampoMonto, obtenerMensajeAdvertencia, type Customer, type Account } from '../../utils/validacionesTransacciones';

interface TransaccionDebitoProps {
  navigate: (screen: string) => void;
}

function formatFechaHora(d: Date): string {
  return d.toLocaleString('es-EC', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function formatCuenta(cuenta: string): string {
  if (!cuenta || cuenta.length <= 4) return cuenta;
  return '*'.repeat(cuenta.length - 4) + cuenta.slice(-4);
}

export default function TransaccionDebito({ navigate }: TransaccionDebitoProps) {
  const [formData, setFormData] = useState({
    cuentaOrigen: '',
    cuentaDestino: '',
    subtipo: 'RETIRO_CAJERO',
    monto: '',
    descripcion: '',
  });

  const [ejecutando, setEjecutando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [cuentaOrigen, setCuentaOrigen] = useState<Account | null>(null);
  const [clienteOrigen, setClienteOrigen] = useState<Customer | null>(null);
  const [cargandoCuenta, setCargandoCuenta] = useState(false);
  const [subtipos, setSubtipos] = useState<SubtipoTransaccionResponse[]>([]);
  const [cargandoSubtipos, setCargandoSubtipos] = useState(false);
  const [comprobante, setComprobante] = useState<{
    numero: string;
    fechaHora: string;
    cuentaOrigen: string;
    cuentaDestino: string;
    monto: number;
    comision: number;
    subtipo: string;
    descripcion: string;
    saldoDisponible: number;
    uuid: string;
    nombreBeneficiario: string;
  } | null>(null);
  const validar = (): boolean => {
    const nuevos: Record<string, string> = {};
    if (!formData.cuentaOrigen.trim()) nuevos.cuentaOrigen = 'La cuenta a debitar es obligatoria.';
    if (!formData.cuentaDestino.trim()) nuevos.cuentaDestino = 'La cuenta destino es obligatoria.';
    if (formData.cuentaOrigen.trim() === formData.cuentaDestino.trim() && formData.cuentaOrigen.trim())
      nuevos.cuentaDestino = 'La cuenta destino no puede ser la misma que la cuenta origen.';
    if (!formData.monto.trim() || isNaN(Number(formData.monto)) || Number(formData.monto) <= 0)
      nuevos.monto = 'Ingrese un monto válido mayor a 0.';
    if (!formData.subtipo) nuevos.subtipo = 'Seleccione el subtipo de transacción.';
    setErrores(nuevos);
    return Object.keys(nuevos).length === 0;
  };
  useEffect(() => {
    const cargarSubtipos = async () => {
      setCargandoSubtipos(true);
      try {
        const subtiposData = await TransaccionService.obtenerSubtiposPorTipo('DEBITO');
        setSubtipos(subtiposData);
        if (subtiposData.length > 0 && !formData.subtipo) {
          setFormData(prev => ({ ...prev, subtipo: subtiposData[0].codigo }));
        }
      } catch (err) {
      } finally {
        setCargandoSubtipos(false);
      }
    };
    cargarSubtipos();
  }, []);
  useEffect(() => {
    const cargarCuentaOrigen = async () => {
      if (!formData.cuentaOrigen.trim()) {
        setCuentaOrigen(null);
        setClienteOrigen(null);
        return;
      }
      setCargandoCuenta(true);
      try {
        const cuenta = await CuentaService.obtenerPorNumero(formData.cuentaOrigen.trim());
        setCuentaOrigen({
          status: cuenta.estado as any,
          available_balance: cuenta.saldoDisponible
        });
        const cliente = await ClienteService.obtenerPorId(cuenta.clienteId);
        setClienteOrigen({
          status: cliente.estado as any
        });
      } catch (err) {
        setCuentaOrigen(null);
        setClienteOrigen(null);
      } finally {
        setCargandoCuenta(false);
      }
    };
    cargarCuentaOrigen();
  }, [formData.cuentaOrigen]);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorGeneral(null);
    setComprobante(null);
    if (!validar()) return;

    if (!cuentaOrigen || !clienteOrigen) {
      setErrorGeneral('No se pudo cargar la información de la cuenta origen.');
      return;
    }
    const validation = validarDebitoManual(
      clienteOrigen,
      cuentaOrigen,
      Number(formData.monto)
    );
    if (!validation.isValid) {
      setErrorGeneral(validation.errorMessage);
      return;
    }

    setEjecutando(true);
    const snapshotFormData = { ...formData };
    try {
      const resp = await TransaccionService.transferir({
        cuentaOrigen: formData.cuentaOrigen.trim(),
        cuentaDestino: formData.cuentaDestino.trim(),
        codigoSubtipo: formData.subtipo,
        monto: Number(formData.monto),
        uuidOperacion: generarUuidTransaccion(),
        descripcion: formData.descripcion.trim() || undefined,
      });

      const uuid = String(resp.uuidDebitoCore);
      setComprobante({
        numero: resp.numeroComprobante,
        fechaHora: formatFechaHora(new Date()),
        cuentaOrigen: snapshotFormData.cuentaOrigen.trim(),
        cuentaDestino: snapshotFormData.cuentaDestino.trim(),
        monto: Number(snapshotFormData.monto),
        comision: 0,
        subtipo: snapshotFormData.subtipo,
        descripcion: snapshotFormData.descripcion.trim(),
        saldoDisponible: Number(resp.saldoDisponibleOrigen),
        uuid,
        nombreBeneficiario: 'Cliente Beneficiario',
      });

      setFormData({ cuentaOrigen: '', cuentaDestino: '', subtipo: 'RET_EFECTIVO', monto: '', descripcion: '' });
    } catch (err: any) {
      setErrorGeneral(
        err?.statusText || err?.message || 'No se pudo ejecutar el débito. Verifique las cuentas y el saldo disponible.'
      );
    } finally {
      setEjecutando(false);
    }
  };

  return (
    <div className="p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-8">
        <button
          onClick={() => navigate('clientes-busqueda')}
          className="flex items-center gap-2 text-[#0D1B4B] hover:text-[#1a2d6b] mb-4 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Volver</span>
        </button>
        <h1 className="text-3xl font-semibold text-[#0D1B4B] mb-2">Débito Manual</h1>
        <p className="text-gray-600">Ejecutar un débito (retiro) en una cuenta</p>
      </div>

      {comprobante && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="bg-[#0D1B4B] px-6 py-5 text-center">
              <div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-3xl">🏦</span>
              </div>
              <h2 className="text-white text-xl font-bold">BanQuito</h2>
              <p className="text-blue-200 text-sm">Comprobante de Débito</p>
            </div>

            <div className="bg-red-50 border-b border-red-100 px-6 py-4 text-center">
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">N° Comprobante</p>
              <p className="text-2xl font-bold text-red-700 font-mono">{comprobante.numero}</p>
            </div>

            <div className="px-6 py-4 space-y-4">
              <h3 className="text-lg font-semibold text-[#0D1B4B] border-b border-gray-200 pb-2">Detalle</h3>

              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Tipo</span>
                  <span className="font-medium text-gray-800">{comprobante.subtipo.replace(/_/g, ' ')}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Cuenta de origen</span>
                  <span className="font-mono font-semibold text-gray-800">{formatCuenta(comprobante.cuentaOrigen)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Cuenta acreditada</span>
                  <span className="font-mono font-semibold text-gray-800">{formatCuenta(comprobante.cuentaDestino)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Fecha</span>
                  <span className="font-medium text-gray-800">{comprobante.fechaHora}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Nombre del beneficiario</span>
                  <span className="font-medium text-gray-800 text-right max-w-[55%]">{comprobante.nombreBeneficiario || 'N/A'}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Monto</span>
                  <span className="text-xl font-bold text-[#0D1B4B]">$ {comprobante.monto.toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Comisión</span>
                  <span className="font-semibold text-gray-700">$ {comprobante.comision.toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 font-medium">Concepto</span>
                  <span className="font-medium text-gray-800 text-right max-w-[55%]">{comprobante.descripcion || comprobante.subtipo.replace(/_/g, ' ')}</span>
                </div>
              </div>
            </div>

            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setComprobante(null)}
                className="flex-1 py-2.5 border-2 border-[#0D1B4B] text-[#0D1B4B] rounded-lg font-semibold hover:bg-[#0D1B4B]/5 transition-colors"
              >
                Nueva Operación
              </button>
              <button
                onClick={() => navigate('dashboard')}
                className="flex-1 py-2.5 bg-[#0D1B4B] text-white rounded-lg font-semibold hover:bg-[#1a2d6b] transition-colors"
              >
                Ir al Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle className="text-[#0D1B4B]">Datos de la Transacción</CardTitle>
        </CardHeader>
        <CardContent>
          {errorGeneral && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              ⚠️ {errorGeneral}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {cuentaOrigen && clienteOrigen && obtenerMensajeAdvertencia(clienteOrigen, cuentaOrigen, true) && (
              <div className="mb-4 p-3 bg-orange-50 border border-orange-200 rounded-lg text-sm text-orange-800">
                ⚠️ {obtenerMensajeAdvertencia(clienteOrigen, cuentaOrigen, true)}
              </div>
            )}
            <div>
              <Label>Cuenta a Debitar (Origen) *</Label>
              <Input
                value={formData.cuentaOrigen}
                onChange={(e) => { setFormData({ ...formData, cuentaOrigen: e.target.value }); setErrores((p) => ({ ...p, cuentaOrigen: '' })); }}
                placeholder="Ej: 0010000000001"
                className={`mt-2 ${errores.cuentaOrigen ? 'border-red-400' : ''}`}
              />
              {errores.cuentaOrigen && <p className="text-xs text-red-600 mt-1">{errores.cuentaOrigen}</p>}
            </div>

            <div>
              <Label>Cuenta Receptora (Destino) *</Label>
              <Input
                value={formData.cuentaDestino}
                onChange={(e) => { setFormData({ ...formData, cuentaDestino: e.target.value }); setErrores((p) => ({ ...p, cuentaDestino: '' })); }}
                placeholder="Número de cuenta destino activa"
                className={`mt-2 ${errores.cuentaDestino ? 'border-red-400' : ''}`}
              />
              {errores.cuentaDestino && <p className="text-xs text-red-600 mt-1">{errores.cuentaDestino}</p>}
            </div>

            <div>
              <Label>Subtipo de Transacción *</Label>
              <select
                value={formData.subtipo}
                onChange={(e) => { setFormData({ ...formData, subtipo: e.target.value }); setErrores((p) => ({ ...p, subtipo: '' })); }}
                disabled={cargandoSubtipos}
                className={`w-full mt-2 px-3 py-2 border rounded-lg ${errores.subtipo ? 'border-red-400' : ''}`}
              >
                {cargandoSubtipos ? (
                  <option value="">Cargando subtipos...</option>
                ) : subtipos.length === 0 ? (
                  <option value="">No hay subtipos disponibles</option>
                ) : (
                  subtipos.map((subtipo) => (
                    <option key={subtipo.id} value={subtipo.codigo}>
                      {subtipo.nombre}
                    </option>
                  ))
                )}
              </select>
              {errores.subtipo && <p className="text-xs text-red-600 mt-1">{errores.subtipo}</p>}
            </div>

            <div>
              <Label>Monto *</Label>
              <Input
                type="number" step="0.01" min="0.01"
                value={formData.monto}
                onChange={(e) => { setFormData({ ...formData, monto: e.target.value }); setErrores((p) => ({ ...p, monto: '' })); }}
                placeholder="0.00"
                disabled={debeDeshabilitarCampoMonto(clienteOrigen || { status: 'ACTIVO' }, cuentaOrigen || { status: 'ACTIVA', available_balance: 0 }, true)}
                className={`mt-2 ${errores.monto ? 'border-red-400' : ''}`}
              />
              {errores.monto && <p className="text-xs text-red-600 mt-1">{errores.monto}</p>}
            </div>

            <div>
              <Label>Descripción</Label>
              <textarea
                value={formData.descripcion}
                onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                className="w-full mt-2 px-3 py-2 border rounded-lg min-h-[80px]"
                placeholder="Descripción de la transacción..."
              />
            </div>

            <div className="flex gap-4 mt-6">
              <button type="button" onClick={() => navigate('dashboard')} disabled={ejecutando}
                className="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50">
                Cancelar
              </button>
              <button type="submit" disabled={ejecutando || debeBloquearFormularioDebito(clienteOrigen || { status: 'ACTIVO' }, cuentaOrigen || { status: 'ACTIVA', available_balance: 0 })}
                className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
                {ejecutando ? 'Ejecutando...' : 'Ejecutar Débito'}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
