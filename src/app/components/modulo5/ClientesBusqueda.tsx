import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Building2, CreditCard, Eye, FileText, Search, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ClienteService, ClienteDetalleResponse, getNombreCompleto } from '../../services/clienteService';
import { CuentaService, CuentaResponse } from '../../services/cuentaService';
import { CatalogoService, SubtipoCuentaResponse, SucursalResponse } from '../../services/catalogoService';
import { formatCurrency, humanizeCode, maskAccount, statusClass } from '../../utils/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

interface Props { navigate: (screen: string, id?: string) => void; }

export default function ClientesBusqueda({ navigate }: Props) {
  const { hasRole } = useAuth();
  const [query, setQuery] = useState('');
  const [customer, setCustomer] = useState<ClienteDetalleResponse | null>(null);
  const [accounts, setAccounts] = useState<CuentaResponse[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [subtypes, setSubtypes] = useState<SubtipoCuentaResponse[]>([]);
  const [branches, setBranches] = useState<SucursalResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.allSettled([
      CatalogoService.obtenerSubtiposCuenta(undefined, ''),
      CatalogoService.obtenerSucursales(''),
    ]).then(([subtypeResult, branchResult]) => {
      if (subtypeResult.status === 'fulfilled') setSubtypes(subtypeResult.value);
      if (branchResult.status === 'fulfilled') setBranches(branchResult.value);
    });
  }, []);

  const subtypeMap = useMemo(() => new Map(subtypes.map((item) => [item.code, item.name])), [subtypes]);
  const branchMap = useMemo(() => new Map(branches.map((item) => [item.code, item.name])), [branches]);

  const search = async () => {
    const value = query.trim();
    if (!value) return;
    setLoading(true); setError(''); setCustomer(null); setAccounts([]); setSelectedAccount(null);
    try {
      const [accountPage, customerPage] = await Promise.all([
        CuentaService.listarPaginadas({ search: value, page: 0, size: 10 }),
        ClienteService.listarPaginado({ search: value, page: 0, size: 10 }),
      ]);

      const exactAccount = (accountPage.accounts || []).find(
        (account) => account.accountNumber === value,
      );
      const exactCustomer = (customerPage.customers || []).find(
        (item) => item.identification === value,
      );

      if (exactAccount && exactCustomer
        && exactAccount.customerUuid !== exactCustomer.customerUuid) {
        setError(
          'El dato ingresado coincide con una cuenta y una identificación distintas. '
          + 'Realice la consulta desde el listado correspondiente.',
        );
        return;
      }

      const customerUuid = exactAccount?.customerUuid || exactCustomer?.customerUuid;
      if (!customerUuid) {
        setError('No se encontró un cliente ni una cuenta con el dato ingresado.');
        return;
      }

      const [detail, customerAccounts] = await Promise.all([
        ClienteService.obtenerPorUuid(customerUuid),
        CuentaService.listarPorCliente(customerUuid),
      ]);
      setCustomer(detail);
      setAccounts(customerAccounts);
      setSelectedAccount(exactAccount?.accountNumber || null);
    } catch (err: any) { setError(err?.message || 'No fue posible completar la búsqueda.'); }
    finally { setLoading(false); }
  };

  const canOperate = hasRole(['CAJERO', 'SUPERVISOR_AGENCIA', 'ADMIN_CORE']);

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <div className="mb-6"><p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">Ventanilla</p><h1 className="text-3xl font-bold text-[#062A66]">Búsqueda universal</h1><p className="text-slate-600 mt-1">Ingrese cédula, RUC, pasaporte o número de cuenta.</p></div>
      <Card className="border-slate-200 shadow-sm mb-6"><CardContent className="p-5"><div className="flex flex-col md:flex-row gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-3 w-5 h-5 text-slate-400" /><Input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="Cédula, RUC, pasaporte o cuenta" className="pl-10 h-11" /></div><button onClick={search} disabled={!query.trim() || loading} className="px-6 py-2.5 bg-[#062A66] text-white rounded-lg font-bold disabled:opacity-50">{loading ? 'Consultando...' : 'Buscar'}</button></div>{error && <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 text-red-800 text-sm">{error}</div>}</CardContent></Card>

      {customer && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="border-slate-200 xl:col-span-1"><CardHeader><CardTitle className="text-[#062A66] flex items-center gap-2">{customer.customerType === 'JURIDICO' ? <Building2 className="w-5 h-5" /> : <UserRound className="w-5 h-5" />}Titular</CardTitle></CardHeader><CardContent className="space-y-3"><div><p className="text-xs text-slate-500">Nombre o razón social</p><p className="font-bold text-slate-900">{getNombreCompleto(customer)}</p></div><div><p className="text-xs text-slate-500">Identificación</p><p className="font-semibold">{humanizeCode(customer.identificationType)} · {customer.identification}</p></div><div><p className="text-xs text-slate-500">Estado</p><span className={`inline-block px-2 py-1 rounded-full border text-xs mt-1 ${statusClass(customer.status)}`}>{humanizeCode(customer.status)}</span></div><div><p className="text-xs text-slate-500">Contacto</p><p className="text-sm">{customer.email || 'Sin correo registrado'}</p><p className="text-sm">{customer.mobilePhone || 'Sin teléfono registrado'}</p></div><button onClick={() => navigate('cliente-ficha', customer.customerUuid)} className="w-full mt-2 px-4 py-2.5 rounded-lg border border-[#062A66] text-[#062A66] font-bold inline-flex items-center justify-center gap-2"><FileText className="w-4 h-4" />Ver ficha completa</button></CardContent></Card>

          <Card className="border-slate-200 xl:col-span-2"><CardHeader><CardTitle className="text-[#062A66] flex items-center gap-2"><CreditCard className="w-5 h-5" />Cuentas del titular</CardTitle></CardHeader><CardContent>{accounts.length === 0 ? <div className="text-center py-8"><p className="text-slate-500">El cliente no tiene cuentas registradas.</p>{hasRole(['SUPERVISOR_AGENCIA','ADMIN_CORE']) && <button onClick={() => navigate('cuenta-nueva', customer.customerUuid)} className="mt-3 px-4 py-2 bg-[#062A66] text-white rounded-lg font-semibold">Abrir cuenta</button>}</div> : <div className="space-y-3">{accounts.map((account) => <div key={account.accountUuid} className={`rounded-xl border p-4 transition-colors ${selectedAccount === account.accountNumber ? 'border-[#D4A62A] bg-amber-50/30' : 'border-slate-200 bg-white'}`}><div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"><button onClick={() => setSelectedAccount(account.accountNumber)} className="text-left flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-[#062A66]">{account.operationalAlias || subtypeMap.get(account.subtypeCode) || 'Cuenta bancaria'}</p><span className={`text-xs px-2 py-0.5 rounded-full border ${statusClass(account.status)}`}>{humanizeCode(account.status)}</span>{account.favoritePaymentAccount && <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">Favorita</span>}{account.massPaymentMainAccount && <span className="text-xs bg-violet-50 text-violet-700 px-2 py-0.5 rounded-full">Pagos masivos</span>}</div><p className="text-sm text-slate-500 mt-1">{maskAccount(account.accountNumber)} · {subtypeMap.get(account.subtypeCode) || humanizeCode(account.subtypeCode)} · {branchMap.get(account.branchCode) || `Sucursal ${account.branchCode}`}</p></button><div className="text-left lg:text-right"><p className="text-xs text-slate-500">Saldo disponible</p><p className="text-xl font-bold text-[#062A66]">{formatCurrency(account.availableBalance)}</p></div></div>{canOperate && selectedAccount === account.accountNumber && <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-200"><button onClick={() => navigate('deposito-cajero', customer.customerUuid)} className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold inline-flex items-center gap-2"><ArrowDownToLine className="w-4 h-4" />Depósito</button><button onClick={() => navigate('retiro-cajero', customer.customerUuid)} disabled={account.status !== 'ACTIVA'} className="px-4 py-2 bg-red-600 text-white rounded-lg font-semibold inline-flex items-center gap-2 disabled:opacity-40"><ArrowUpFromLine className="w-4 h-4" />Retiro</button><button onClick={() => navigate('cuenta-ficha', account.accountNumber)} className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold inline-flex items-center gap-2"><Eye className="w-4 h-4" />Detalle</button></div>}</div>)}</div>}</CardContent></Card>
        </div>
      )}
    </div>
  );
}
