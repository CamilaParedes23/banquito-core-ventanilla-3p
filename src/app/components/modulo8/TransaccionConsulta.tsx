import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Search } from 'lucide-react';
import { TransaccionService } from '../../services/transaccionService';
import type { MovimientoCuentaResponse } from '../../services/transaccionService';

interface TransaccionConsultaProps {
  navigate: (screen: string) => void;
}

export default function TransaccionConsulta({ navigate }: TransaccionConsultaProps) {
  const [numeroCuenta, setNumeroCuenta] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState<MovimientoCuentaResponse[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleBuscar = async () => {
    if (!numeroCuenta.trim()) return;
    setBuscando(true);
    setError(null);
    setResultados([]);

    try {
      const txn = await TransaccionService.obtenerMovimientosPorCuenta(numeroCuenta.trim());
      if (Array.isArray(txn) && txn.length > 0) {
        setResultados(txn);
      } else {
        setError('No se encontraron transacciones para esta cuenta.');
      }
    } catch (err: any) {
      if (err?.status === 404) {
        setError('No se encontraron transacciones para esta cuenta.');
      } else {
        setError(err?.message || 'Error al consultar las transacciones.');
      }
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div className="p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold text-[#0D1B4B] mb-2">Consultar Transacciones</h1>
        <p className="text-gray-600">Busque transacciones por número de cuenta</p>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle className="text-[#0D1B4B] flex items-center gap-2">
            <Search className="w-5 h-5" />
            Buscar Transacciones
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <Label>Número de Cuenta</Label>
              <Input
                value={numeroCuenta}
                onChange={(e) => {
                  setNumeroCuenta(e.target.value);
                  setError(null);
                  setResultados([]);
                }}
                placeholder="Ej: 0010000010749"
                className="mt-2 font-mono text-sm"
                onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                ⚠️ {error}
              </div>
            )}

            <button
              onClick={handleBuscar}
              disabled={!numeroCuenta.trim() || buscando}
              className="w-full py-3 bg-[#0D1B4B] text-white rounded-lg hover:bg-[#1a2d6b] disabled:opacity-50"
            >
              {buscando ? 'Buscando...' : 'Buscar Transacciones'}
            </button>

            {resultados.length > 0 && (
              <Card className="mt-6 bg-gray-50">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg text-[#0D1B4B]">
                      {resultados.length} Transacciones Encontradas
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {resultados.map((movimiento) => (
                      <div key={movimiento.transactionUuid} className="bg-white p-4 rounded-lg border">
                        <div className="flex items-center justify-between mb-3">
                          <Badge
                            className={movimiento.movementType === 'DEBIT'
                              ? 'bg-red-600'
                              : 'bg-green-600'}
                          >
                            {movimiento.movementType}
                          </Badge>
                          <div className="text-right">
                            <span className="text-xs text-gray-500 block">
                              Cuenta
                            </span>
                            <span className="text-sm font-mono text-gray-700">
                              {movimiento.accountNumber}
                            </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <p className="text-gray-600 mb-1">Monto</p>
                            <p className="font-medium">${Number(movimiento.amount).toFixed(2)}</p>
                          </div>
                          <div>
                            <p className="text-gray-600 mb-1">Fecha</p>
                            <p className="font-medium">{new Date(movimiento.timestamp).toLocaleString('es-EC')}</p>
                          </div>
                          <div>
                            <p className="text-gray-600 mb-1">Subtipo</p>
                            <p className="font-medium">{movimiento.subtypeCode}</p>
                          </div>
                          <div>
                            <p className="text-gray-600 mb-1">Saldo Resultante</p>
                            <p className="font-medium">${Number(movimiento.resultingAvailableBalance).toFixed(2)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
