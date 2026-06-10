import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { UsuarioCoreService } from '../../services/usuarioCoreService';
import { IdentityService } from '../../services/identityService';
import type { UsuarioIdentidadResponse, BranchResponse } from '../../services/usuarioCoreService';

interface UsuariosCoreListProps {
  navigate: (screen: string) => void;
}

const ROLES = ['ADMIN_SEGURIDAD', 'CAJERO', 'OPERADOR_CONTABLE'];

export default function UsuariosCoreList({ navigate }: UsuariosCoreListProps) {
  const [usernameBuscado, setUsernameBuscado] = useState('');
  const [usuarios, setUsuarios] = useState<UsuarioIdentidadResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [creandoUsuario, setCreandoUsuario] = useState(false);
  const [errorCreacion, setErrorCreacion] = useState<string | null>(null);
  const [sucursales, setSucursales] = useState<BranchResponse[]>([]);
  const [cargandoSucursales, setCargandoSucursales] = useState(false);

  const [nuevoUsuario, setNuevoUsuario] = useState({
    username: '',
    email: '',
    telefonoMovil: '',
    password: '',
    fullName: '',
    branchCode: '',
    roleCodes: ['CAJERO'],
  });

  useEffect(() => {
    if (showModal && sucursales.length === 0) {
      setCargandoSucursales(true);
      UsuarioCoreService.listarSucursales('ACTIVA')
        .then(setSucursales)
        .catch(() => setSucursales([]))
        .finally(() => setCargandoSucursales(false));
    }
  }, [showModal, sucursales.length]);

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

  const handleCrearUsuario = async () => {
    if (!nuevoUsuario.username || !nuevoUsuario.email || !nuevoUsuario.password || !nuevoUsuario.fullName) {
      setErrorCreacion('Todos los campos son obligatorios');
      return;
    }

    if (nuevoUsuario.password.length < 8) {
      setErrorCreacion('El password debe tener al menos 8 caracteres');
      return;
    }

    if (nuevoUsuario.telefonoMovil && !/^\+?[0-9]{7,15}$/.test(nuevoUsuario.telefonoMovil)) {
      setErrorCreacion('El teléfono debe tener entre 7 y 15 dígitos (opcionalmente con + al inicio)');
      return;
    }

    setCreandoUsuario(true);
    setErrorCreacion(null);

    try {
      // Paso 1: Crear usuario en identity-access-service
      const identityUser = await IdentityService.crearUsuario({
        username: nuevoUsuario.username,
        email: nuevoUsuario.email,
        telefonoMovil: nuevoUsuario.telefonoMovil || undefined,
        password: nuevoUsuario.password,
        actorType: 'EMPLEADO',
        roleCodes: nuevoUsuario.roleCodes,
        status: 'ACTIVE',
      });

      // Paso 2: Crear usuario en core-admin-service
      await UsuarioCoreService.crear({
        identityUuid: identityUser.userUuid,
        branchCode: nuevoUsuario.branchCode,
        fullName: nuevoUsuario.fullName,
        status: 'ACTIVE',
      });

      // Resetear formulario y cerrar
      setNuevoUsuario({
        username: '',
        email: '',
        telefonoMovil: '',
        password: '',
        fullName: '',
        branchCode: '',
        roleCodes: ['CAJERO'],
      });
      setShowModal(false);
    } catch (err: any) {
      setErrorCreacion(err?.message || 'Error al crear usuario');
    } finally {
      setCreandoUsuario(false);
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
            <button
              onClick={() => {
                setNuevoUsuario({
                  username: '',
                  email: '',
                  telefonoMovil: '',
                  password: '',
                  fullName: '',
                  branchCode: '',
                  roleCodes: ['CAJERO'],
                });
                setShowModal(true);
              }}
              className="px-6 py-2 bg-[#0D1B4B] text-white rounded-lg hover:bg-[#1a2d6b] transition-colors text-sm"
            >
              Nuevo Usuario
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Modal Crear Usuario */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#0D1B4B]">Nuevo Usuario</DialogTitle>
            <DialogDescription className="text-gray-500">
              Complete los datos para registrar un nuevo usuario en el sistema.
            </DialogDescription>
          </DialogHeader>
          {errorCreacion && (
            <div className="mb-4 p-3 bg-red-50 border border-red-300 rounded-lg text-sm text-red-800">
              ⚠️ {errorCreacion}
            </div>
          )}
          <div className="space-y-4 py-4">
            <div>
              <Label>Username *</Label>
              <Input
                value={nuevoUsuario.username}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, username: e.target.value })}
                placeholder="Ej: cajero01"
                className="mt-2"
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                type="email"
                value={nuevoUsuario.email}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, email: e.target.value })}
                placeholder="Ej: cajero01@banquito.com"
                className="mt-2"
              />
            </div>
            <div>
              <Label>Teléfono Móvil</Label>
              <Input
                value={nuevoUsuario.telefonoMovil}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, telefonoMovil: e.target.value })}
                placeholder="Ej: +593991234567"
                className="mt-2"
              />
            </div>
            <div>
              <Label>Password *</Label>
              <Input
                type="password"
                value={nuevoUsuario.password}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, password: e.target.value })}
                placeholder="Mínimo 8 caracteres"
                className="mt-2"
              />
            </div>
            <div>
              <Label>Nombre Completo *</Label>
              <Input
                value={nuevoUsuario.fullName}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, fullName: e.target.value })}
                placeholder="Ej: Juan Pérez"
                className="mt-2"
              />
            </div>
            <div>
              <Label>Sucursal *</Label>
              <select
                value={nuevoUsuario.branchCode}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, branchCode: e.target.value })}
                className="w-full mt-2 px-3 py-2 border rounded-lg"
                disabled={cargandoSucursales}
              >
                <option value="">Seleccione una sucursal</option>
                {sucursales.map((sucursal) => (
                  <option key={sucursal.code} value={sucursal.code}>
                    {sucursal.name} ({sucursal.city}) - {sucursal.code}
                  </option>
                ))}
              </select>
              {cargandoSucursales && <span className="text-xs text-gray-500 mt-1">Cargando sucursales...</span>}
            </div>
            <div>
              <Label>Rol de Seguridad</Label>
              <select
                value={nuevoUsuario.roleCodes[0]}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, roleCodes: [e.target.value] })}
                className="w-full mt-2 px-3 py-2 border rounded-lg"
              >
                {ROLES.map((rol) => (
                  <option key={rol} value={rol}>{rol}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-4">
            <button
              onClick={() => setShowModal(false)}
              className="flex-1 px-4 py-2 bg-gray-300 rounded-lg hover:bg-gray-400"
              disabled={creandoUsuario}
            >
              Cancelar
            </button>
            <button
              onClick={handleCrearUsuario}
              disabled={creandoUsuario}
              className="flex-1 px-4 py-2 bg-[#0D1B4B] text-white rounded-lg hover:bg-[#1a2d6b] disabled:opacity-50"
            >
              {creandoUsuario ? 'Creando...' : 'Crear Usuario'}
            </button>
          </div>
        </DialogContent>
      </Dialog>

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
