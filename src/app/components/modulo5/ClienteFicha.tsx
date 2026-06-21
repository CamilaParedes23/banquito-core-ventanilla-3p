import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Building2, CalendarDays, CreditCard, KeyRound, Landmark, Mail, MapPin, Phone, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ClienteService, getNombreCompleto } from '../../services/clienteService';
import { CuentaService } from '../../services/cuentaService';
import { CatalogoService } from '../../services/catalogoService';
import { IdentityService } from '../../services/identityService';
import type { CustomerUserOnboardingResponse } from '../../services/identityService';
import type { ClienteDetalleResponse } from '../../services/clienteService';
import type { CuentaResponse } from '../../services/cuentaService';
import { formatCurrency, humanizeCode, maskAccount, statusClass, statusLabel } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';

interface ClienteFichaProps { navigate: (screen: string, id?: string) => void; clienteId: string | null; }

export default function ClienteFicha({ navigate, clienteId }: ClienteFichaProps) {
  const { hasRole } = useAuth();
  const puedeEditar = hasRole(['SUPERVISOR_AGENCIA', 'ADMIN_CORE']);
  const [cliente, setCliente] = useState<ClienteDetalleResponse | null>(null);
  const [cuentas, setCuentas] = useState<CuentaResponse[]>([]);
  const [relaciones, setRelaciones] = useState<any[]>([]);
  const [subtipos, setSubtipos] = useState<Record<string,string>>({});
  const [cuentaTipos, setCuentaTipos] = useState<Record<string,string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'STATUS' | 'MASS' | null>(null);
  const [saving, setSaving] = useState(false);
  const [digitalUsers, setDigitalUsers] = useState<CustomerUserOnboardingResponse[]>([]);
  const [loadingDigital, setLoadingDigital] = useState(false);
  const [digitalSwitchAccess, setDigitalSwitchAccess] = useState(true);
  const [form, setForm] = useState({ email:'', mobilePhone:'', address:'', names:'', lastNames:'', nationality:'', businessName:'', tradeName:'', economicActivity:'' });

  const cargarAccesoDigital = async (customerUuid: string) => {
    setLoadingDigital(true);
    try {
      const access = await IdentityService.obtenerAccesoCliente(customerUuid);
      setDigitalUsers(access.users || []);
    } catch {
      setDigitalUsers([]);
    } finally {
      setLoadingDigital(false);
    }
  };

  const cargar = async () => {
    if (!clienteId) return;
    setLoading(true); setError(null);
    try {
      const detail = await ClienteService.obtenerPorUuid(clienteId);
      const [accounts, relationships, customerSubtypes, accountSubtypes] = await Promise.all([
        CuentaService.listarPorCliente(clienteId),
        ClienteService.listarRelaciones(clienteId).catch(()=>[]),
        ClienteService.listarSubtipos(detail.customerType).catch(()=>[]),
        CatalogoService.obtenerSubtiposCuenta().catch(()=>[]),
      ]);
      setCliente(detail); setCuentas(accounts || []); setRelaciones(relationships || []);
      setDigitalSwitchAccess(Boolean(detail.massPaymentsEnabled));
      void cargarAccesoDigital(detail.customerUuid);
      setSubtipos(Object.fromEntries(customerSubtypes.map(s=>[s.code||s.subtypeCode||'',s.name||s.description||humanizeCode(s.code||s.subtypeCode||'')])));
      setCuentaTipos(Object.fromEntries(accountSubtypes.map(s=>[s.code,s.name||s.description||humanizeCode(s.code)])));
    } catch (err:any) { setError(err?.message || 'No fue posible cargar la ficha del cliente.'); }
    finally { setLoading(false); }
  };
  useEffect(()=>{ cargar(); },[clienteId]);

  const totalDisponible = useMemo(()=>cuentas.reduce((sum,c)=>sum+Number(c.availableBalance||0),0),[cuentas]);
  const abrirEdicion = () => {
    if (!cliente) return;
    setForm({
      email: cliente.email||'', mobilePhone: cliente.mobilePhone||'', address: cliente.address||'',
      names: cliente.naturalPerson?.names||'', lastNames: cliente.naturalPerson?.lastNames||'', nationality: cliente.naturalPerson?.nationality||'',
      businessName: cliente.legalPerson?.businessName||'', tradeName: cliente.legalPerson?.tradeName||'', economicActivity: cliente.legalPerson?.economicActivity||'',
    });
    setEditOpen(true); setMensaje(null);
  };
  const guardar = async () => {
    if (!cliente) return;
    if (!form.email.trim() || !form.mobilePhone.trim() || !form.address.trim()) { setError('Correo, teléfono y dirección son obligatorios.'); return; }
    setSaving(true); setError(null);
    try {
      const payload:any = { email:form.email.trim(), mobilePhone:form.mobilePhone.trim(), address:form.address.trim() };
      if (cliente.customerType==='NATURAL') Object.assign(payload,{ names:form.names.trim(), lastNames:form.lastNames.trim(), nationality:form.nationality.trim() });
      else Object.assign(payload,{ businessName:form.businessName.trim(), tradeName:form.tradeName.trim(), economicActivity:form.economicActivity.trim() });
      const updated = await ClienteService.actualizar(cliente.customerUuid,payload);
      setCliente(updated); setEditOpen(false); setMensaje('Datos del cliente actualizados correctamente.');
    } catch(err:any){ setError(err?.message||'No fue posible actualizar el cliente.'); }
    finally{setSaving(false);}
  };
  const ejecutarAccionConfirmada = async () => {
    if (!cliente || !confirmAction) return;
    setSaving(true); setError(null);
    try {
      if (confirmAction === 'STATUS') {
        const status = cliente.status==='ACTIVE' || cliente.status==='ACTIVO' ? 'INACTIVE' : 'ACTIVE';
        const updated = await ClienteService.cambiarEstado(cliente.customerUuid,status);
        setCliente(updated); setMensaje(`Cliente ${statusLabel(status).toLowerCase()}.`);
      } else {
        const enabled = !Boolean(cliente.massPaymentsEnabled);
        const updated = await ClienteService.cambiarPagosMasivos(cliente.customerUuid,enabled);
        setCliente(updated); setMensaje(`Pagos masivos ${enabled?'habilitados':'deshabilitados'}.`);
      }
      setConfirmAction(null);
    } catch(err:any){ setError(err?.message || 'No fue posible completar la acción.'); }
    finally { setSaving(false); }
  };

  const usuarioDigitalPrincipal = digitalUsers[0] || null;
  const tieneAccesoSwitch = usuarioDigitalPrincipal?.roles?.includes('CLIENTE_EMPRESA_PAGOS_MASIVOS') ?? false;

  const habilitarAccesoDigital = async () => {
    if (!cliente) return;
    if (!cliente.email?.trim()) { setError('El cliente requiere un correo electrónico para activar acceso digital.'); return; }
    setSaving(true); setError(null); setMensaje(null);
    try {
      const response = await IdentityService.habilitarAccesoCliente({
        customerUuid: cliente.customerUuid,
        customerType: cliente.customerType,
        identification: cliente.identification,
        displayName: getNombreCompleto(cliente),
        email: cliente.email,
        mobilePhone: cliente.mobilePhone,
        massPaymentsEnabled: Boolean(cliente.massPaymentsEnabled),
        switchAccessEnabled: !natural ? digitalSwitchAccess : false,
      });
      setMensaje(response.message || 'Acceso digital actualizado. Revise Mailpit para el correo de activación.');
      await cargarAccesoDigital(cliente.customerUuid);
    } catch (err: any) {
      setError(err?.message || 'No fue posible habilitar el acceso digital del cliente.');
    } finally { setSaving(false); }
  };

  const reenviarActivacionDigital = async () => {
    if (!cliente || !usuarioDigitalPrincipal) return;
    setSaving(true); setError(null); setMensaje(null);
    try {
      const response = await IdentityService.reenviarActivacionCliente(usuarioDigitalPrincipal.userUuid);
      setMensaje(response.message || 'Correo de activación reenviado.');
      await cargarAccesoDigital(cliente.customerUuid);
    } catch (err: any) {
      setError(err?.message || 'No fue posible reenviar la activación.');
    } finally { setSaving(false); }
  };

  if (loading) return <div className="p-8 min-h-full bg-[#F5F7FA] flex items-center justify-center text-gray-500">Cargando ficha del cliente...</div>;
  if (error && !cliente) return <div className="p-8 min-h-full bg-[#F5F7FA]"><div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-800">{error}</div><button onClick={()=>navigate('clientes-busqueda')} className="mt-4 px-4 py-2 bg-[#062A66] text-white rounded-lg">Volver</button></div>;
  if (!cliente) return null;
  const natural=cliente.customerType==='NATURAL';

  return <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
    <button onClick={()=>navigate('clientes-busqueda')} className="flex gap-2 items-center text-[#062A66] font-semibold mb-5"><ArrowLeft className="w-4 h-4"/>Volver a búsqueda</button>
    <div className="flex flex-wrap justify-between gap-4 mb-7"><div><p className="text-sm uppercase tracking-wider text-[#D4A62A] font-bold">Ficha integral del cliente</p><h1 className="text-3xl font-bold text-[#041E4D] mt-1">{getNombreCompleto(cliente)}</h1><p className="text-gray-600 mt-1">{humanizeCode(cliente.identificationType)} · {cliente.identification}</p></div><div className="flex flex-wrap gap-2 items-start"><Badge className={statusClass(cliente.status)}>{statusLabel(cliente.status)}</Badge><Badge variant="outline">{natural?'Persona natural':'Empresa'}</Badge><Badge variant="outline">{subtipos[cliente.subtypeCode]||humanizeCode(cliente.subtypeCode)}</Badge></div></div>
    {error&&<div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">{error}</div>}
    {mensaje&&<div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-800">{mensaje}</div>}

    <div className="grid lg:grid-cols-4 gap-4 mb-6">
      <Metric icon={CreditCard} label="Cuentas" value={String(cuentas.length)}/>
      <Metric icon={Landmark} label="Saldo disponible total" value={formatCurrency(totalDisponible)}/>
      {natural
        ? <Metric icon={CalendarDays} label="Cliente desde" value={formatCustomerSince(cliente.registrationDate)}/>
        : <Metric icon={ShieldCheck} label="Pagos masivos" value={cliente.massPaymentsEnabled?'Habilitados':'No habilitados'}/>}
      <Metric icon={natural?UserRound:Building2} label="Tipo de cliente" value={natural?'Persona natural':'Persona jurídica'}/>
    </div>

    <div className="grid xl:grid-cols-[1fr_1.4fr] gap-6">
      <div className="space-y-6">
        <Card><CardHeader><CardTitle className="text-[#062A66]">Información general</CardTitle></CardHeader><CardContent className="space-y-4">
          <Info icon={Mail} label="Correo" value={cliente.email}/><Info icon={Phone} label="Teléfono" value={cliente.mobilePhone}/><Info icon={MapPin} label="Dirección" value={cliente.address}/>
          {natural?<><Info label="Nombres" value={cliente.naturalPerson?.names}/><Info label="Apellidos" value={cliente.naturalPerson?.lastNames}/><Info label="Fecha de nacimiento" value={cliente.naturalPerson?.birthDate}/><Info label="Nacionalidad" value={cliente.naturalPerson?.nationality}/></>:<><Info label="Razón social" value={cliente.legalPerson?.businessName}/><Info label="Nombre comercial" value={cliente.legalPerson?.tradeName}/><Info label="Actividad económica" value={cliente.legalPerson?.economicActivity}/><Info label="Fecha de constitución" value={cliente.legalPerson?.incorporationDate}/></>}
          {puedeEditar&&<div className="pt-3 flex flex-wrap gap-2"><button onClick={abrirEdicion} className="px-4 py-2 rounded-lg bg-[#062A66] text-white font-semibold">Editar datos</button><button onClick={()=>setConfirmAction('STATUS')} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">Cambiar estado</button>{!natural&&<button onClick={()=>setConfirmAction('MASS')} className="px-4 py-2 rounded-lg border border-[#D4A62A] text-[#7A5B00] font-semibold">{cliente.massPaymentsEnabled?'Deshabilitar':'Habilitar'} pagos masivos</button>}</div>}
        </CardContent></Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-[#062A66] flex items-center gap-2"><KeyRound className="w-5 h-5"/>Acceso digital</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingDigital ? <p className="text-sm text-gray-500">Consultando estado de acceso...</p> : usuarioDigitalPrincipal ? (
              <div className="space-y-3">
                <div className="rounded-xl border bg-slate-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-500">Usuario</p>
                  <p className="font-bold text-[#041E4D]">{usuarioDigitalPrincipal.username}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge className={statusClass(usuarioDigitalPrincipal.status)}>{statusLabel(usuarioDigitalPrincipal.status)}</Badge>
                    {usuarioDigitalPrincipal.roles.map((role) => <Badge key={role} variant="outline">{humanizeCode(role)}</Badge>)}
                  </div>
                </div>
                {usuarioDigitalPrincipal.status === 'PENDIENTE' && (
                  <button onClick={reenviarActivacionDigital} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#062A66] text-[#062A66] font-semibold disabled:opacity-50">
                    <RefreshCw className="w-4 h-4"/> Reenviar activación
                  </button>
                )}
                {!natural && cliente.massPaymentsEnabled && !tieneAccesoSwitch && (
                  <button onClick={habilitarAccesoDigital} disabled={saving} className="px-4 py-2 rounded-lg bg-[#D4A62A] text-[#041E4D] font-bold disabled:opacity-50">
                    Habilitar portal de pagos masivos
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">Este cliente aún no tiene usuario de Banca Web. Al habilitarlo se enviará un correo de activación por Mailpit.</p>
                {!natural && (
                  <label className="flex items-start gap-2 rounded-lg border p-3 text-sm">
                    <input type="checkbox" className="mt-1" checked={digitalSwitchAccess} disabled={!cliente.massPaymentsEnabled} onChange={(event)=>setDigitalSwitchAccess(event.target.checked)} />
                    <span>
                      Habilitar también portal de pagos masivos.
                      {!cliente.massPaymentsEnabled && <span className="block text-amber-700">Primero debe habilitar pagos masivos para esta empresa.</span>}
                    </span>
                  </label>
                )}
                <button onClick={habilitarAccesoDigital} disabled={saving || (!natural && digitalSwitchAccess && !cliente.massPaymentsEnabled)} className="px-4 py-2 rounded-lg bg-[#062A66] text-white font-bold disabled:opacity-50">
                  {saving ? 'Procesando...' : natural ? 'Habilitar Banca Web' : 'Habilitar acceso empresarial'}
                </button>
              </div>
            )}
          </CardContent>
        </Card>
        {!natural&&<Card><CardHeader><CardTitle className="text-[#062A66]">Relaciones empresariales</CardTitle></CardHeader><CardContent>{relaciones.length?<div className="space-y-3">{relaciones.map((r,i)=><div key={r.relationshipUuid||i} className="p-3 rounded-lg border bg-slate-50"><p className="font-semibold">{r.relatedCustomerName||r.displayName||'Cliente relacionado'}</p><p className="text-sm text-gray-600">{humanizeCode(r.relationshipType||r.type||'RELACION')}</p></div>)}</div>:<p className="text-gray-500">No existen relaciones registradas o el endpoint aún no devuelve detalle.</p>}</CardContent></Card>}
      </div>
      <Card><CardHeader><div className="flex flex-wrap justify-between gap-3"><div><CardTitle className="text-[#062A66]">Productos y cuentas</CardTitle><p className="text-sm text-gray-500 mt-1">Información financiera proveniente del Core.</p></div>{puedeEditar&&<button onClick={()=>navigate('cuenta-nueva',cliente.customerUuid)} className="px-4 py-2 bg-[#D4A62A] text-[#041E4D] rounded-lg font-bold">Abrir cuenta</button>}</div></CardHeader><CardContent>
        {cuentas.length===0?<div className="py-12 text-center text-gray-500">El cliente no tiene cuentas registradas.</div>:<div className="space-y-3">{cuentas.map(c=><button key={c.accountUuid} onClick={()=>navigate('cuenta-ficha',c.accountNumber)} className="w-full text-left p-4 rounded-xl border hover:border-[#062A66] hover:bg-blue-50/40 transition"><div className="flex flex-wrap justify-between gap-3"><div><p className="font-bold text-[#041E4D]">{c.operationalAlias||cuentaTipos[c.subtypeCode]||'Cuenta bancaria'}</p><p className="text-sm text-gray-600 mt-1">{cuentaTipos[c.subtypeCode]||humanizeCode(c.accountPurpose)||'Producto de depósito'} · {maskAccount(c.accountNumber)}</p><div className="flex flex-wrap gap-2 mt-2">{c.favoritePaymentAccount&&<Badge variant="outline">Favorita</Badge>}{c.massPaymentMainAccount&&<Badge variant="outline">Habilitada para pagos masivos</Badge>}<Badge className={statusClass(c.status)}>{statusLabel(c.status)}</Badge></div></div><div className="text-right"><p className="text-xs text-gray-500">Saldo disponible</p><p className="text-xl font-bold text-[#062A66]">{formatCurrency(c.availableBalance)}</p><p className="text-xs text-gray-500 mt-1">Retenido: {formatCurrency(c.withheldAmount)}</p></div></div></button>)}</div>}
      </CardContent></Card>
    </div>

    <Dialog open={Boolean(confirmAction)} onOpenChange={(open)=>!open&&setConfirmAction(null)}><DialogContent className="max-w-lg"><DialogHeader><DialogTitle>{confirmAction==='STATUS'?'Confirmar cambio de estado':'Confirmar servicio de pagos masivos'}</DialogTitle><DialogDescription>{confirmAction==='STATUS'?`El cliente cambiará a ${statusLabel(cliente.status==='ACTIVE'||cliente.status==='ACTIVO'?'INACTIVE':'ACTIVE')}. El historial permanecerá disponible para auditoría.`:`Se ${cliente.massPaymentsEnabled?'deshabilitará':'habilitará'} el servicio de pagos masivos para esta empresa. Esta acción no modifica roles ni credenciales.`}</DialogDescription></DialogHeader><div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Revise el impacto antes de continuar. Los cambios administrativos quedan registrados por el Core.</div><div className="flex gap-3 justify-end"><button onClick={()=>setConfirmAction(null)} disabled={saving} className="px-5 py-2.5 border rounded-lg font-semibold">Cancelar</button><button onClick={ejecutarAccionConfirmada} disabled={saving} className="px-5 py-2.5 bg-[#062A66] text-white rounded-lg font-bold disabled:opacity-50">{saving?'Procesando...':'Confirmar'}</button></div></DialogContent></Dialog>

    <Dialog open={editOpen} onOpenChange={setEditOpen}><DialogContent><DialogHeader><DialogTitle>Editar datos del cliente</DialogTitle><DialogDescription>Los identificadores legales no se modifican desde esta pantalla.</DialogDescription></DialogHeader><div className="space-y-4 py-3">{natural?<><div className="grid grid-cols-2 gap-3"><Field label="Nombres" value={form.names} onChange={v=>setForm({...form,names:v})}/><Field label="Apellidos" value={form.lastNames} onChange={v=>setForm({...form,lastNames:v})}/></div><Field label="Nacionalidad (opcional)" value={form.nationality} onChange={v=>setForm({...form,nationality:v})}/></>:<><Field label="Razón social" value={form.businessName} onChange={v=>setForm({...form,businessName:v})}/><Field label="Nombre comercial" value={form.tradeName} onChange={v=>setForm({...form,tradeName:v})}/><Field label="Actividad económica" value={form.economicActivity} onChange={v=>setForm({...form,economicActivity:v})}/></>}<Field label="Correo" value={form.email} onChange={v=>setForm({...form,email:v})}/><Field label="Teléfono" value={form.mobilePhone} onChange={v=>setForm({...form,mobilePhone:v})}/><Field label="Dirección" value={form.address} onChange={v=>setForm({...form,address:v})}/></div><div className="flex gap-3"><button onClick={()=>setEditOpen(false)} className="flex-1 py-2 border rounded-lg">Cancelar</button><button onClick={guardar} disabled={saving} className="flex-1 py-2 bg-[#062A66] text-white rounded-lg disabled:opacity-50">{saving?'Guardando...':'Guardar cambios'}</button></div></DialogContent></Dialog>
  </div>;
}


function formatCustomerSince(value?: string): string {
  if (!value) return 'No disponible';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(date);
}

function Metric({icon:Icon,label,value}:{icon:any,label:string,value:string}){return <Card><CardContent className="p-5"><div className="flex gap-3 items-center"><div className="w-10 h-10 rounded-xl bg-blue-50 text-[#062A66] flex items-center justify-center"><Icon className="w-5 h-5"/></div><div><p className="text-xs uppercase tracking-wider text-gray-500">{label}</p><p className="font-bold text-[#041E4D] mt-1">{value}</p></div></div></CardContent></Card>}
function Info({icon:Icon,label,value}:{icon?:any,label:string,value?:string}){return <div className="flex gap-3"><div className="w-6 text-[#062A66]">{Icon&&<Icon className="w-4 h-4 mt-1"/>}</div><div><p className="text-xs uppercase tracking-wide text-gray-500">{label}</p><p className="font-medium text-gray-900">{value||'No registrado'}</p></div></div>}
function Field({label,value,onChange}:{label:string,value:string,onChange:(v:string)=>void}){return <div><Label>{label}</Label><Input className="mt-2" value={value} onChange={e=>onChange(e.target.value)}/></div>}
