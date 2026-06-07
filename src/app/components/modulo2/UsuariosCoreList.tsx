import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { UsuarioCoreService } from '../../services/usuarioCoreService';
import type { UsuarioIdentidadResponse } from '../../services/usuarioCoreService';

interface UsuariosCoreListProps {
  navigate: (screen: string) => void;
}

const ROLES = ['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE', 'AUDITOR'];

export default function UsuariosCoreList({ navigate }: UsuariosCoreListProps) {
  const [usernameBuscado, setUsernameBuscado] = useState('');
  const [usuarios, setUsuarios] = useState<UsuarioIdentidadResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBuscar = async () => {
    if (!usernameBuscado.trim()) {
      setUsuarios([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user = await UsuarioCoreService.obtenerPorUsername(usernameBuscado.trim());
      setUsuarios([user]);
    } catch (err: any) {
      if (err?.status === 404) {
        setError('Usuario no encontrado.');
      } else {
        setError('Error al consultar el usuario.');
      }
      setUsuarios([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold text-[#0D1B4B] mb-2">Usuarios Core</h1>
        <p className="text-gray-600">Gestión de usuarios internos del sistema</p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-300 rounded-lg text-sm text-red-800">
          ⚠️ {error}
        </div>
      )}

      {/* Buscador */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px]">
              <Label>Buscar por Username</Label>
              <Input
                value={usernameBuscado}
                onChange={(e) => setUsernameBuscado(e.target.value)}
                placeholder="Ej: admin, cajero01..."
                className="mt-2"
                onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
              />
            </div>
            <button
              onClick={handleBuscar}
              disabled={loading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm"
            >
              {loading ? 'Buscando...' : 'Buscar'}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Resultados */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[#0D1B4B]">Resultados de Búsqueda</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Username</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Email</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Tipo Actor</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Estado</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Roles</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Último Login</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.length === 0 && !loading && (
                  <tr>
                    <td colSpan={6} className="text-center py-6 text-gray-400">
                      Ingrese un username y presione Buscar (ej: admin)
                    </td>
                  </tr>
                )}
                {usuarios.map((u) => (
                  <tr key={u.userUuid} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm font-mono font-medium">{u.username}</td>
                    <td className="py-3 px-4 text-sm">{u.email}</td>
                    <td className="py-3 px-4 text-sm">
                      <Badge variant="outline" className="text-xs">{u.actorType}</Badge>
                    </td>
                    <td className="py-3 px-4 text-sm">
                      <Badge className={u.status === 'ACTIVO' ? 'bg-green-600' : 'bg-red-600'}>
                        {u.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-sm">
                      {u.roles.map((rol, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs mr-1">{rol}</Badge>
                      ))}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {u.lastLogin ? new Date(u.lastLogin).toLocaleString('es-EC') : 'Nunca'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
