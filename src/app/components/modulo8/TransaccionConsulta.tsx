import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Search, RotateCcw, Copy, CheckCircle2, Info, CreditCard, Fingerprint } from 'lucide-react';
import { TransaccionService } from '../../services/transaccionService';
import { CuentaService } from '../../services/cuentaService';
import { CatalogoService } from '../../services/catalogoService';
import type { MovimientoCuentaResponse } from '../../services/transaccionService';
import type { CuentaResponse } from '../../services/cuentaService';
import { formatCurrency, formatDateTime, humanizeCode, maskAccount } from '../../utils/formatters';
import { parseApiError } from '../../utils/apiErrors';
import { useAuth } from '../../context/AuthContext';

interface Props { navigate: (screen: string, id?: string) => void; }

export default function TransaccionConsulta({}: Props) {
  const { hasRole } = useAuth();
  const [mode,setMode]=useState<'ACCOUNT'|'REFERENCE'>('ACCOUNT');
  const [numeroCuenta,setNumeroCuenta]=useState(''); const [referencia,setReferencia]=useState('');
  const [cuenta,setCuenta]=useState<CuentaResponse|null>(null); const [resultados,setResultados]=useState<MovimientoCuentaResponse[]>([]); const [nombres,setNombres]=useState<Record<string,string>>({});
  const [buscando,setBuscando]=useState(false); const [reversando,setReversando]=useState<string|null>(null); const [error,setError]=useState<string|null>(null); const [mensaje,setMensaje]=useState<string|null>(null);
  const [confirm,setConfirm]=useState<MovimientoCuentaResponse|null>(null);
  const puedeReversar=hasRole(['SUPERVISOR_AGENCIA','ADMIN_CORE']);

  const visibles=useMemo(()=>{const filtro=referencia.trim().toLowerCase();if(!filtro)return resultados;return resultados.filter(m=>m.transactionUuid.toLowerCase().includes(filtro)||String(m.externalReference||'').toLowerCase().includes(filtro));},[resultados,referencia]);

  const handleBuscar=async()=>{
    if(mode==='REFERENCE'&&!numeroCuenta.trim()) { setError('El Core actual todavía requiere el número de cuenta para ubicar una referencia. Ingrese la cuenta y el UUID; la búsqueda global por UUID queda preparada para el endpoint pendiente.'); return; }
    const accountNumber=numeroCuenta.trim(); if(!accountNumber)return;
    setBuscando(true);setError(null);setMensaje(null);setResultados([]);setCuenta(null);
    try{const [account,movements,subtypes]=await Promise.all([CuentaService.obtenerPorNumero(accountNumber),TransaccionService.obtenerMovimientosPorCuenta(accountNumber),CatalogoService.obtenerSubtiposTransaccion().catch(()=>[])]);setCuenta(account);setResultados(Array.isArray(movements)?movements:[]);setNombres(Object.fromEntries(subtypes.map(s=>[s.code,s.name||s.description||humanizeCode(s.code)])));}
    catch(err:any){const parsed=parseApiError(err,'No fue posible consultar la cuenta y sus movimientos.');setError(parsed.message+(parsed.correlationId?` Referencia: ${parsed.correlationId}`:''));}
    finally{setBuscando(false)}
  };

  const executeReverse=async()=>{if(!confirm||reversando)return;setReversando(confirm.transactionUuid);setError(null);setMensaje(null);try{await TransaccionService.reversarTransaccion(confirm.transactionUuid);setConfirm(null);setMensaje('Reverso procesado. La transacción original se conserva y se creó un movimiento compensatorio.');await handleBuscar();}catch(err:any){const parsed=parseApiError(err,'No fue posible ejecutar el reverso.');setError(parsed.message+(parsed.code?` (${parsed.code})`:'')+(parsed.correlationId?` Referencia: ${parsed.correlationId}`:''));setConfirm(null);}finally{setReversando(null)}};

  return <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
    <div className="mb-7"><p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Ventanilla y auditoría</p><h1 className="text-3xl font-bold text-[#062A66]">Consulta de movimientos</h1><p className="text-slate-600 mt-1">Consulte la bitácora inmutable de una cuenta y filtre por referencia técnica.</p></div>
    <Card className="mb-6"><CardHeader><CardTitle className="text-[#062A66] flex gap-2"><Search className="w-5 h-5"/>Criterio de búsqueda</CardTitle></CardHeader><CardContent>
      <div className="inline-flex p-1 rounded-xl bg-slate-100 mb-4"><button onClick={()=>setMode('ACCOUNT')} className={`px-4 py-2 rounded-lg text-sm font-semibold inline-flex gap-2 ${mode==='ACCOUNT'?'bg-white text-[#062A66] shadow-sm':'text-slate-600'}`}><CreditCard className="w-4 h-4"/>Por cuenta</button><button onClick={()=>setMode('REFERENCE')} className={`px-4 py-2 rounded-lg text-sm font-semibold inline-flex gap-2 ${mode==='REFERENCE'?'bg-white text-[#062A66] shadow-sm':'text-slate-600'}`}><Fingerprint className="w-4 h-4"/>Por UUID</button></div>
      {mode==='REFERENCE'&&<div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-100 text-sm text-blue-900 flex gap-2"><Info className="w-5 h-5 shrink-0"/><span>Con el contrato actual, el UUID se filtra dentro de los movimientos de una cuenta. La consulta global por UUID quedará automática cuando el Core exponga <code>GET /accounts/transactions/{'{transactionUuid}'}</code>.</span></div>}
      <div className="grid md:grid-cols-[1fr_1fr_auto] gap-4 items-end"><div><Label>Número de cuenta {mode==='ACCOUNT'?'*':'* (temporalmente requerido)'}</Label><Input value={numeroCuenta} onChange={e=>setNumeroCuenta(e.target.value.replace(/\D/g,''))} onKeyDown={e=>e.key==='Enter'&&handleBuscar()} placeholder="Ej. 0010000010749" className="mt-2 font-mono"/></div><div><Label>{mode==='ACCOUNT'?'Referencia o UUID (opcional)':'UUID de transacción *'}</Label><Input value={referencia} onChange={e=>setReferencia(e.target.value.trim())} placeholder="Ej. 8d5d8673-3d06-482c-a0cb-68223b25acd9" className="mt-2 font-mono"/></div><button onClick={handleBuscar} disabled={!numeroCuenta.trim()||buscando||(mode==='REFERENCE'&&!referencia.trim())} className="px-6 py-2.5 rounded-lg bg-[#062A66] text-white font-semibold disabled:opacity-50">{buscando?'Consultando...':'Consultar'}</button></div>
      {error&&<div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">{error}</div>}{mensaje&&<div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-800 flex gap-2"><CheckCircle2 className="w-5 h-5"/>{mensaje}</div>}
    </CardContent></Card>
    {cuenta&&<Card><CardHeader><div className="flex flex-wrap justify-between gap-3"><div><CardTitle className="text-[#062A66]">{cuenta.operationalAlias||'Cuenta bancaria'}</CardTitle><p className="text-sm text-slate-500 mt-1">{cuenta.holderName} · {maskAccount(cuenta.accountNumber)}</p></div><Badge className={String(cuenta.status).toUpperCase()==='ACTIVA'?'bg-green-600':'bg-amber-500'}>{humanizeCode(cuenta.status)}</Badge></div></CardHeader><CardContent>
      {visibles.length===0?<div className="py-10 text-center text-slate-500">No se encontraron movimientos con los criterios indicados.</div>:<div className="overflow-x-auto"><table className="w-full min-w-[1050px]"><thead><tr className="border-b bg-slate-50"><th className="text-left p-3">Fecha y hora</th><th className="text-left p-3">Movimiento</th><th className="text-left p-3">Descripción</th><th className="text-right p-3">Monto</th><th className="text-right p-3">Saldo disponible</th><th className="text-left p-3">Referencia</th>{puedeReversar&&<th className="p-3">Acción</th>}</tr></thead><tbody>{visibles.map(m=>{const debit=m.movementType==='DEBIT'||m.movementType==='DEBITO';return <tr key={m.transactionUuid} className="border-b hover:bg-slate-50"><td className="p-3 text-sm">{formatDateTime(m.timestamp)}</td><td className="p-3"><Badge className={debit?'bg-blue-100 text-blue-800 border-blue-200':'bg-green-100 text-green-800 border-green-200'}>{debit?'Débito':'Crédito'}</Badge></td><td className="p-3 text-sm">{nombres[m.subtypeCode]||humanizeCode(m.subtypeCode)}</td><td className="p-3 text-right font-semibold text-slate-900">{debit?'− ':'+ '}{formatCurrency(m.amount)}</td><td className="p-3 text-right">{formatCurrency(m.resultingAvailableBalance)}</td><td className="p-3"><div className="flex items-center gap-2"><span className="font-mono text-xs max-w-[190px] truncate" title={m.transactionUuid}>{m.transactionUuid}</span><button title="Copiar referencia" onClick={()=>navigator.clipboard.writeText(m.transactionUuid)}><Copy className="w-4 h-4 text-slate-500"/></button></div></td>{puedeReversar&&<td className="p-3 text-center"><button onClick={()=>setConfirm(m)} disabled={!!reversando||String(m.status).includes('REVER')} className="inline-flex gap-2 items-center px-3 py-1.5 border border-red-200 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-40"><RotateCcw className="w-4 h-4"/>Reversar</button></td>}</tr>})}</tbody></table></div>}
    </CardContent></Card>}
    <Dialog open={!!confirm} onOpenChange={open=>!open&&setConfirm(null)}><DialogContent><DialogHeader><DialogTitle>Confirmar reverso</DialogTitle><DialogDescription>Esta acción no elimina la transacción original. El Core debe crear un movimiento compensatorio y conservar la trazabilidad.</DialogDescription></DialogHeader>{confirm&&<div className="space-y-3 rounded-xl bg-slate-50 border p-4 text-sm"><p><b>Referencia:</b> <span className="font-mono">{confirm.transactionUuid}</span></p><p><b>Movimiento:</b> {humanizeCode(confirm.movementType)}</p><p><b>Monto:</b> {formatCurrency(confirm.amount)}</p><p><b>Fecha:</b> {formatDateTime(confirm.timestamp)}</p></div>}<div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">Ejecute esta acción únicamente cuando exista autorización y evidencia operacional.</div><div className="flex gap-3"><button onClick={()=>setConfirm(null)} className="flex-1 py-2.5 border rounded-lg">Cancelar</button><button onClick={executeReverse} disabled={!!reversando} className="flex-1 py-2.5 bg-red-700 text-white rounded-lg font-bold disabled:opacity-50">{reversando?'Procesando...':'Confirmar reverso'}</button></div></DialogContent></Dialog>
  </div>;
}
