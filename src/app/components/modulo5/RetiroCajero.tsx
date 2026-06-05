import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ArrowLeft } from 'lucide-react';
import { ClienteService, getNombreCompleto } from '../../services/clienteService';
import { CuentaService } from '../../services/cuentaService';
import { TransaccionService, generarUuidTransaccion } from '../../services/transaccionService';
import type { ClienteResponse } from '../../services/clienteService';
import type { CuentaResponse } from '../../services/cuentaService';

interface RetiroCajeroProps {
  navigate: (screen: string, id?: string) => void;
  clienteId: string | null;
}

export default function RetiroCajero({ navigate, clienteId }: RetiroCajeroProps) {
  const [cliente, setCliente] = useState<ClienteResponse | null>(null);
  const [cuentas, setCuentas] = useState<CuentaResponse[]>([]);
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState('');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [loading, setLoading] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);
  const [comprobante, setComprobante] = useState<{
    numero: string;
    fechaHora: string;
    cuenta: string;
    monto: number;
    saldoRestante: number;
  } | null>(null);

  useEffect(() => {
    if (!clienteId) return;
    const id = parseInt(clienteId, 10);
    if (isNaN(id)) return;

    setLoading(true);
    setError(null);

    Promise.all([
      ClienteService.obtenerPorId(id),
      CuentaService.listar(),
    ])
      .then(([clienteData, todasCuentas]) => {
        setCliente(clienteData);
        const cuentasCliente = todasCuentas.filter(c => c.clienteId === id && c.estado === 'ACTIVA');
        setCuentas(cuentasCliente);
        if (cuentasCliente.length === 0) {
          setError('El cliente no tiene cuentas activas');
        }
      })
      .catch(err => setError(err.message || 'Error al cargar datos del cliente'))
      .finally(() => setLoading(false));
  }, [clienteId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setExito(false);
    setComprobante(null);

    if (!cuentaSeleccionada || !monto) {
      setError('Seleccione una cuenta e ingrese el monto');
      return;
    }

    const montoNum = parseFloat(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      setError('Ingrese un monto válido mayor a 0');
      return;
    }

    // Verificar saldo disponible
    const cuenta = cuentas.find(c => c.numeroCuenta === cuentaSeleccionada);
    if (cuenta && montoNum > cuenta.saldoDisponible) {
      setError(`Saldo insuficiente. Saldo disponible: $${cuenta.saldoDisponible.toFixed(2)}`);
      return;
    }

    setProcesando(true);
    try {
      const resp = await TransaccionService.transferir({
        cuentaOrigen: cuentaSeleccionada,
        cuentaDestino: 'CAJA_VENTANILLA',
        codigoSubtipo: 'RETIRO_VENTANILLA',
        monto: montoNum,
        uuidOperacion: generarUuidTransaccion(),
        descripcion: descripcion.trim() || 'Retiro en ventanilla',
      });

      setComprobante({
        numero: resp.numeroComprobante,
        fechaHora: new Date().toLocaleString('es-EC'),
        cuenta: cuentaSeleccionada,
        monto: montoNum,
        saldoRestante: cuenta ? cuenta.saldoDisponible - montoNum : 0,
      });
      setExito(true);
      setMonto('');
      setDescripcion('');
      setCuentaSeleccionada('');
    } catch (err: any) {
      setError(err?.message || 'Error al procesar el retiro');
    } finally {
      setProcesando(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 bg-[#F5F7FA] min-h-full">
        <div className="flex items-center justify-center">
          <p className="text-gray-600">Cargando datos del cliente...</p>
        </div>
      </div>
    );
  }

  if (error && !cliente) {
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
        </div>
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
          {error}
        </div>
      </div>
    );
  }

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
        <h1 className="text-3xl font-semibold text-[#0D1B4B] mb-2">Retiro en Ventanilla</h1>
        <p className="text-gray-600">
          Cliente: {cliente ? getNombreCompleto(cliente) : 'N/A'}
        </p>
      </div>

      {comprobante && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="bg-[#0D1B4B] px-6 py-5 text-center">
              <div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-3xl">🏦</span>
              </div>
              <h2 className="text-white text-xl font-bold">BanQuito</h2>
              <p className="text-blue-200 text-sm">Comprobante de Retiro</p>
            </div>

            <div className="bg-red-50 border-b border-red-100 px-6 py-4 text-center">
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">N° Comprobante</p>
              <p className="text-2xl font-bold text-red-700 font-mono">{comprobante.numero}</p>
              <p className="text-xs text-gray-400 mt-1">{comprobante.fechaHora}</p>
            </div>

            <div className="px-6 py-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Tipo</span>
                <span className="font-medium text-gray-800">Retiro en Ventanilla</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Cuenta Debitada</span>
                <span className="font-mono font-medium text-gray-800">{comprobante.cuenta}</span>
              </div>
              <div className="border-t pt-3 flex justify-between items-center">
                <span className="text-gray-600 font-medium">Monto Debitado</span>
                <span className="text-2xl font-bold text-red-600">- ${comprobante.monto.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm bg-gray-50 rounded-lg px-3 py-2">
                <span className="text-gray-500">Saldo Restante</span>
                <span className="font-semibold text-gray-700">${comprobante.saldoRestante.toFixed(2)}</span>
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
                onClick={() => navigate('clientes-busqueda')}
                className="flex-1 py-2.5 bg-[#0D1B4B] text-white rounded-lg font-semibold hover:bg-[#1a2d6b] transition-colors"
              >
                Volver
              </button>
            </div>
          </div>
        </div>
      )}

      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="text-[#0D1B4B]">Datos del Retiro</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              ⚠️ {error}
            </div>
          )}

          {exito && !comprobante && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
              ✓ Retiro realizado exitosamente
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>Cuenta del Cliente *</Label>
              <select
                value={cuentaSeleccionada}
                onChange={(e) => setCuentaSeleccionada(e.target.value)}
                disabled={cuentas.length === 0}
                className="w-full mt-2 px-3 py-2 border rounded-lg disabled:bg-gray-100"
              >
                <option value="">Seleccione una cuenta</option>
                {cuentas.map((cuenta) => (
                  <option key={cuenta.id} value={cuenta.numeroCuenta}>
                    {cuenta.numeroCuenta} - Saldo: ${cuenta.saldoDisponible.toFixed(2)}
                  </option>
                ))}
              </select>
              {cuentas.length === 0 && (
                <p className="text-xs text-red-600 mt-1">No hay cuentas activas disponibles</p>
              )}
            </div>

            <div>
              <Label>Monto a Retirar *</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                placeholder="0.00"
                className="mt-2"
              />
            </div>

            <div>
              <Label>Descripción (opcional)</Label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full mt-2 px-3 py-2 border rounded-lg min-h-[80px]"
                placeholder="Descripción del retiro..."
              />
            </div>

            <div className="flex gap-4 mt-6">
              <button
                type="button"
                onClick={() => navigate('clientes-busqueda')}
                disabled={procesando}
                className="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={procesando || !cuentaSeleccionada || !monto}
                className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {procesando ? 'Procesando...' : 'Realizar Retiro'}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
