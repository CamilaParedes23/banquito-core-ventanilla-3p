import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, Eye, EyeOff, Printer, Search, ShieldCheck } from 'lucide-react';
import { config } from '../../config/env';
import { ClienteService, ClienteDetalleResponse, getNombreCompleto } from '../../services/clienteService';
import { CuentaService, CuentaResponse } from '../../services/cuentaService';
import { MovimientoCuentaResponse, TransaccionService } from '../../services/transaccionService';
import { formatCurrency, formatDateTime, generateUuid, humanizeCode, maskAccount, statusClass } from '../../utils/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface Props {
  operation: 'DEPOSIT' | 'WITHDRAWAL';
  navigate: (screen: string, id?: string) => void;
  customerId: string | null;
}

type Step = 'DATA' | 'CONFIRM' | 'RECEIPT';

export default function TellerOperation({ operation, navigate, customerId }: Props) {
  const isDeposit = operation === 'DEPOSIT';
  const [step, setStep] = useState<Step>('DATA');
  const [identification, setIdentification] = useState('');
  const [customer, setCustomer] = useState<ClienteDetalleResponse | null>(null);
  const [accounts, setAccounts] = useState<CuentaResponse[]>([]);
  const [accountNumber, setAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [showFullAccount, setShowFullAccount] = useState(false);
  const [searching, setSearching] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<MovimientoCuentaResponse | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const allowedStatuses = isDeposit ? ['ACTIVA', 'INACTIVA', 'BLOQUEADA'] : ['ACTIVA'];

  const loadCustomer = async (uuid: string) => {
    const detail = await ClienteService.obtenerPorUuid(uuid);
    const accountData = await CuentaService.listarPorCliente(uuid);
    setCustomer(detail);
    setIdentification(detail.identification);
    setAccounts(accountData.filter((account) => allowedStatuses.includes(account.status)));
  };

  useEffect(() => {
    if (!customerId) return;
    setSearching(true);
    loadCustomer(customerId).catch((err) => setError(err?.message || 'No se pudo cargar el cliente.')).finally(() => setSearching(false));
  }, [customerId, operation]);

  const searchCustomer = async () => {
    if (!identification.trim()) return;
    setSearching(true); setError('');
    try {
      const basic = await ClienteService.obtenerPorIdentificacion(identification.trim());
      await loadCustomer(basic.customerUuid);
    } catch (err: any) { setError(err?.status === 404 ? 'No se encontró el cliente.' : err?.message || 'No fue posible buscar el cliente.'); }
    finally { setSearching(false); }
  };

  const selectedAccount = useMemo(() => accounts.find((account) => account.accountNumber === accountNumber), [accounts, accountNumber]);
  const numericAmount = Number(amount || 0);

  const goConfirm = (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (!customer || !selectedAccount) { setError('Busque un cliente y seleccione una cuenta.'); return; }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) { setError('Ingrese un monto mayor a cero.'); return; }
    if (!isDeposit && numericAmount > Number(selectedAccount.availableBalance)) { setError(`Saldo insuficiente. Disponible: ${formatCurrency(selectedAccount.availableBalance)}.`); return; }
    idempotencyKey.current = idempotencyKey.current || generateUuid();
    setStep('CONFIRM');
  };

  const process = async () => {
    if (!selectedAccount || !customer) return;
    setProcessing(true); setError('');
    const payload = {
      accountNumber: selectedAccount.accountNumber,
      amount: numericAmount,
      channel: 'VENTANILLA',
      externalReference: reference.trim() || (isDeposit ? 'Depósito en efectivo por ventanilla' : 'Retiro en efectivo por ventanilla'),
      correlationId: generateUuid(),
    };
    try {
      const result = isDeposit
        ? await TransaccionService.depositar(payload, config.enableTellerIdempotency ? idempotencyKey.current || undefined : undefined)
        : await TransaccionService.retirar(payload, config.enableTellerIdempotency ? idempotencyKey.current || undefined : undefined);
      setReceipt(result); setStep('RECEIPT');
    } catch (err: any) { setError(err?.message || `No fue posible procesar el ${isDeposit ? 'depósito' : 'retiro'}.`); }
    finally { setProcessing(false); }
  };

  const reset = () => {
    setStep('DATA'); setAmount(''); setReference(''); setReceipt(null); setError(''); setAccountNumber(''); setShowFullAccount(false); idempotencyKey.current = null;
  };

  const printReceipt = () => {
    if (!receipt || !customer || !selectedAccount) return;
    const title = isDeposit ? 'Comprobante de depósito' : 'Comprobante de retiro';
    const windowRef = window.open('', '_blank', 'width=760,height=900');
    if (!windowRef) return;
    windowRef.document.write(`<!doctype html><html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;color:#10264f;padding:36px}.box{max-width:650px;margin:auto;border:1px solid #dbe2ea;border-radius:16px;overflow:hidden}.header{background:#062A66;color:#fff;padding:24px}.content{padding:24px}.row{display:flex;justify-content:space-between;gap:24px;padding:10px 0;border-bottom:1px solid #eef2f7}.amount{font-size:30px;font-weight:bold;color:${isDeposit ? '#047857' : '#062A66'};text-align:center;padding:22px}.small{font-size:12px;color:#64748b}.footer{padding:20px;background:#f8fafc;text-align:center}</style></head><body><div class="box"><div class="header"><h1>Banco BanQuito</h1><p>${title}</p></div><div class="content"><div class="amount">${isDeposit ? '+' : '-'} ${formatCurrency(receipt.amount)}</div><div class="row"><span>Referencia de transacción</span><strong>${receipt.transactionUuid}</strong></div><div class="row"><span>Fecha y hora</span><strong>${formatDateTime(receipt.timestamp)}</strong></div><div class="row"><span>Titular</span><strong>${getNombreCompleto(customer)}</strong></div><div class="row"><span>Cuenta</span><strong>${maskAccount(selectedAccount.accountNumber)}</strong></div><div class="row"><span>Operación</span><strong>${isDeposit ? 'Depósito en efectivo' : 'Retiro en efectivo'}</strong></div><div class="row"><span>Concepto</span><strong>${reference || 'Operación de ventanilla'}</strong></div><div class="row"><span>Saldo contable posterior</span><strong>${formatCurrency(receipt.resultingAccountingBalance)}</strong></div><div class="row"><span>Saldo disponible posterior</span><strong>${formatCurrency(receipt.resultingAvailableBalance)}</strong></div><p class="small">Canal: Ventanilla · Fecha contable: ${receipt.accountingDate || 'No disponible'}</p></div><div class="footer">Conserve este comprobante para consultas. La referencia técnica permite rastrear la operación en el Core.</div></div><script>window.onload=()=>window.print()</script></body></html>`);
    windowRef.document.close();
  };

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <button onClick={() => navigate('clientes-busqueda')} className="inline-flex items-center gap-2 text-[#062A66] font-semibold mb-4"><ArrowLeft className="w-4 h-4" />Volver a búsqueda</button>
      <div className="mb-6"><p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Ventanilla</p><h1 className="text-3xl font-bold text-[#062A66]">{isDeposit ? 'Depósito en efectivo' : 'Retiro en efectivo'}</h1><p className="text-slate-600 mt-1">{step === 'DATA' ? 'Complete los datos y valide la cuenta.' : step === 'CONFIRM' ? 'Revise cuidadosamente antes de procesar.' : 'Operación confirmada por el Core.'}</p></div>
      <div className="flex gap-2 mb-5">{['DATA','CONFIRM','RECEIPT'].map((value, index) => <div key={value} className={`flex-1 h-2 rounded-full ${['DATA','CONFIRM','RECEIPT'].indexOf(step) >= index ? 'bg-[#D4A62A]' : 'bg-slate-200'}`} />)}</div>
      {error && <div className="mb-5 bg-red-50 border border-red-200 rounded-xl p-4 text-red-800">{error}</div>}

      {step === 'DATA' && <Card className="max-w-4xl border-slate-200"><CardHeader><CardTitle className="text-[#062A66]">Datos de la operación</CardTitle></CardHeader><CardContent><form onSubmit={goConfirm} className="space-y-5">{!customerId && <div><Label>Identificación del cliente</Label><div className="flex gap-2 mt-2"><Input value={identification} onChange={(e) => { setIdentification(e.target.value); setCustomer(null); setAccounts([]); }} placeholder="Cédula, RUC o pasaporte" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchCustomer())} /><button type="button" onClick={searchCustomer} disabled={searching || !identification.trim()} className="px-5 bg-[#062A66] text-white rounded-lg font-semibold inline-flex items-center gap-2"><Search className="w-4 h-4" />{searching ? 'Buscando...' : 'Buscar'}</button></div></div>}{customer && <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-600" /><div><p className="font-bold">{getNombreCompleto(customer)}</p><p className="text-sm text-emerald-800">{customer.identification} · {humanizeCode(customer.status)}</p></div></div>}<div><Label>Cuenta *</Label><select value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} disabled={!customer || accounts.length === 0} className="w-full mt-2 px-3 py-2.5 border border-slate-300 rounded-lg disabled:bg-slate-100"><option value="">Seleccione una cuenta</option>{accounts.map((account) => <option key={account.accountUuid} value={account.accountNumber}>{account.operationalAlias || 'Cuenta bancaria'} · {account.accountNumber} · Disponible {formatCurrency(account.availableBalance)}</option>)}</select>{customer && accounts.length === 0 && <p className="text-xs text-red-600 mt-1">No existen cuentas habilitadas para esta operación.</p>}{isDeposit && customer && accounts.length > 0 && <p className="text-xs text-slate-500 mt-1">Los depósitos en efectivo se permiten en cuentas activas, inactivas o bloqueadas. Las cuentas suspendidas o cerradas no admiten movimientos.</p>}</div><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><Label>Monto *</Label><div className="relative mt-2"><span className="absolute left-3 top-2.5 text-slate-500">$</span><Input className="pl-7" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></div></div><div><Label>Concepto o referencia</Label><Input className="mt-2" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder="Motivo de la operación" /></div></div>{selectedAccount && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-4"><div><p className="text-xs text-slate-500">Estado</p><span className={`text-xs px-2 py-1 rounded-full border ${statusClass(selectedAccount.status)}`}>{humanizeCode(selectedAccount.status)}</span></div><div><p className="text-xs text-slate-500">Saldo contable</p><p className="font-bold">{formatCurrency(selectedAccount.accountingBalance)}</p></div><div><p className="text-xs text-slate-500">Saldo disponible</p><p className="font-bold">{formatCurrency(selectedAccount.availableBalance)}</p></div></div>}<div className="flex justify-end"><button type="submit" disabled={!selectedAccount || !amount} className={`px-6 py-2.5 rounded-lg text-white font-bold disabled:opacity-50 ${isDeposit ? 'bg-emerald-600' : 'bg-[#062A66]'}`}>Continuar a confirmación</button></div></form></CardContent></Card>}

      {step === 'CONFIRM' && customer && selectedAccount && <Card className="max-w-3xl border-slate-200"><CardHeader><CardTitle className="text-[#062A66]">Confirmar {isDeposit ? 'depósito' : 'retiro'}</CardTitle></CardHeader><CardContent className="space-y-4"><div className="text-center rounded-xl bg-slate-50 p-6"><p className="text-sm text-slate-500">Monto a {isDeposit ? 'depositar' : 'retirar'}</p><p className={`text-4xl font-bold mt-2 ${isDeposit ? 'text-emerald-700' : 'text-[#062A66]'}`}>{formatCurrency(numericAmount)}</p></div><div className="divide-y border rounded-xl"><div className="flex justify-between gap-4 p-4"><span className="text-slate-500">Titular</span><strong className="text-right">{getNombreCompleto(customer)}</strong></div><div className="flex justify-between gap-4 p-4"><span className="text-slate-500">Cuenta</span><strong className="flex items-center gap-2">{showFullAccount ? selectedAccount.accountNumber : maskAccount(selectedAccount.accountNumber)}<button onClick={() => setShowFullAccount((value) => !value)} className="text-[#062A66]">{showFullAccount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></strong></div><div className="flex justify-between gap-4 p-4"><span className="text-slate-500">Concepto</span><strong className="text-right">{reference || 'Operación de ventanilla'}</strong></div>{!isDeposit && <div className="flex justify-between gap-4 p-4"><span className="text-slate-500">Saldo estimado posterior</span><strong>{formatCurrency(Number(selectedAccount.availableBalance) - numericAmount)}</strong></div>}</div><div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-900 flex gap-3"><ShieldCheck className="w-5 h-5" /><p>Confirme los datos físicos del cliente antes de procesar. Esta operación no debe repetirse si el Core tarda; utilice la misma confirmación para reintentar.</p></div><div className="flex gap-3 justify-end"><button onClick={() => setStep('DATA')} disabled={processing} className="px-5 py-2.5 border rounded-lg font-semibold">Corregir datos</button><button onClick={process} disabled={processing} className={`px-6 py-2.5 rounded-lg text-white font-bold ${isDeposit ? 'bg-emerald-600' : 'bg-[#062A66]'}`}>{processing ? 'Procesando...' : `Confirmar ${isDeposit ? 'depósito' : 'retiro'}`}</button></div></CardContent></Card>}

      {step === 'RECEIPT' && receipt && customer && selectedAccount && <Card className="max-w-3xl border-emerald-200 shadow-sm overflow-hidden"><div className="bg-[#062A66] text-white p-6 text-center"><CheckCircle2 className="w-12 h-12 mx-auto text-[#E4C96B]" /><h2 className="text-2xl font-bold mt-2">Operación procesada</h2><p className="text-blue-100">Comprobante de {isDeposit ? 'depósito' : 'retiro'} en efectivo</p></div><CardContent className="p-6 space-y-4"><div className="text-center"><p className="text-sm text-slate-500">Monto</p><p className={`text-4xl font-bold ${isDeposit ? 'text-emerald-700' : 'text-[#062A66]'}`}>{isDeposit ? '+' : '-'} {formatCurrency(receipt.amount)}</p></div><div className="divide-y border rounded-xl"><div className="p-4 flex justify-between gap-4"><span className="text-slate-500">Titular</span><strong>{getNombreCompleto(customer)}</strong></div><div className="p-4 flex justify-between gap-4"><span className="text-slate-500">Cuenta</span><strong>{maskAccount(selectedAccount.accountNumber)}</strong></div><div className="p-4 flex justify-between gap-4"><span className="text-slate-500">Fecha y hora</span><strong>{formatDateTime(receipt.timestamp)}</strong></div><div className="p-4 flex justify-between gap-4"><span className="text-slate-500">Saldo disponible posterior</span><strong>{formatCurrency(receipt.resultingAvailableBalance)}</strong></div><div className="p-4"><p className="text-slate-500 text-sm">Referencia de transacción</p><div className="flex items-center gap-2 mt-1"><code className="text-xs break-all flex-1">{receipt.transactionUuid}</code><button onClick={() => navigator.clipboard?.writeText(receipt.transactionUuid)} className="text-[#062A66]" title="Copiar referencia"><Copy className="w-4 h-4" /></button></div></div></div><div className="flex flex-wrap gap-3 justify-center"><button onClick={printReceipt} className="px-5 py-2.5 bg-[#062A66] text-white rounded-lg font-bold inline-flex items-center gap-2"><Printer className="w-4 h-4" />Imprimir / guardar PDF</button><button onClick={reset} className="px-5 py-2.5 border border-slate-300 rounded-lg font-semibold">Nueva operación</button><button onClick={() => navigate('cuenta-ficha', selectedAccount.accountNumber)} className="px-5 py-2.5 border border-slate-300 rounded-lg font-semibold">Ver cuenta</button></div></CardContent></Card>}
    </div>
  );
}
