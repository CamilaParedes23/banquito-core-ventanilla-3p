import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Search, UserRound } from 'lucide-react';
import {
  ClienteDetalleResponse,
  ClienteService,
  getNombreCompleto,
} from '../../services/clienteService';
import { CuentaService } from '../../services/cuentaService';
import {
  CatalogoService,
  SubtipoCuentaResponse,
  SucursalResponse,
} from '../../services/catalogoService';
import { generateUuid, humanizeCode } from '../../utils/formatters';
import { parseApiError } from '../../utils/apiErrors';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface Props {
  navigate: (screen: string, id?: string) => void;
  clienteId?: string;
}

export default function CuentaAperturaForm({ navigate, clienteId }: Props) {
  const [identification, setIdentification] = useState('');
  const [customer, setCustomer] = useState<ClienteDetalleResponse | null>(null);
  const [branches, setBranches] = useState<SucursalResponse[]>([]);
  const [subtypes, setSubtypes] = useState<SubtipoCuentaResponse[]>([]);
  const [branchCode, setBranchCode] = useState('');
  const [subtypeCode, setSubtypeCode] = useState('');
  const [initialBalance, setInitialBalance] = useState('0.00');
  const [alias, setAlias] = useState('');
  const [purpose, setPurpose] = useState('GENERAL');
  const [favorite, setFavorite] = useState(false);
  const [mainMassPayment, setMainMassPayment] = useState(false);
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const openingAttemptRef = useRef<{ payload: string; key: string } | null>(null);

  const isCompany = customer?.customerType === 'JURIDICO';
  const selectedSubtype = useMemo(
    () => subtypes.find((item) => item.code === subtypeCode),
    [subtypes, subtypeCode],
  );

  const purposeOptions = useMemo(() => {
    const allowed = selectedSubtype?.allowedPurposes?.filter(Boolean) || [];
    return allowed.length > 0 ? allowed : ['GENERAL'];
  }, [selectedSubtype]);

  const supportsFavorite = Boolean(selectedSubtype?.supportsFavoritePaymentAccount);
  const supportsMassPayments = Boolean(selectedSubtype?.supportsMassPayments);
  const canSelectMassPaymentMain = Boolean(
    isCompany && customer?.massPaymentsEnabled && supportsMassPayments,
  );

  useEffect(() => {
    setLoadingCatalogs(true);
    CatalogoService.obtenerSucursales('ACTIVA')
      .then(setBranches)
      .catch((requestError) => {
        setError(requestError?.message || 'No se pudieron cargar las sucursales.');
      })
      .finally(() => setLoadingCatalogs(false));
  }, []);

  useEffect(() => {
    if (!clienteId) return;
    setSearching(true);
    ClienteService.obtenerPorUuid(clienteId)
      .then((data) => {
        setCustomer(data);
        setIdentification(data.identification);
      })
      .catch((requestError) => {
        setError(requestError?.message || 'No se pudo cargar el cliente.');
      })
      .finally(() => setSearching(false));
  }, [clienteId]);

  useEffect(() => {
    if (!customer?.customerType) {
      setSubtypes([]);
      setSubtypeCode('');
      return;
    }

    setLoadingCatalogs(true);
    setSubtypeCode('');
    setSubtypes([]);
    CatalogoService.obtenerSubtiposCuenta(undefined, 'ACTIVO', customer.customerType)
      .then(setSubtypes)
      .catch((requestError) => {
        setError(requestError?.message || 'No se pudieron cargar los productos elegibles.');
      })
      .finally(() => setLoadingCatalogs(false));
  }, [customer?.customerType]);

  useEffect(() => {
    if (!selectedSubtype) {
      setPurpose('GENERAL');
      setFavorite(false);
      setMainMassPayment(false);
      return;
    }

    const nextPurpose = selectedSubtype.allowedPurposes?.includes(purpose)
      ? purpose
      : (selectedSubtype.allowedPurposes?.[0] || 'GENERAL');
    setPurpose(nextPurpose);

    if (!selectedSubtype.supportsFavoritePaymentAccount) setFavorite(false);
    if (!canSelectMassPaymentMain) setMainMassPayment(false);
  }, [selectedSubtype, canSelectMassPaymentMain, purpose]);

  const searchCustomer = async () => {
    if (!identification.trim()) return;
    setSearching(true);
    setError('');
    setCustomer(null);
    try {
      const basic = await ClienteService.obtenerPorIdentificacion(identification.trim());
      setCustomer(await ClienteService.obtenerPorUuid(basic.customerUuid));
    } catch (requestError: any) {
      setError(
        requestError?.status === 404
          ? 'No existe un cliente con esa identificación.'
          : requestError?.message || 'No se pudo buscar el cliente.',
      );
    } finally {
      setSearching(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!customer || !branchCode || !subtypeCode || !selectedSubtype) {
      setError('Seleccione cliente, sucursal y producto de cuenta.');
      return;
    }

    const amount = Number(initialBalance || 0);
    if (!Number.isFinite(amount) || amount < 0) {
      setError('El saldo inicial no es válido.');
      return;
    }

    const minimumOpeningBalance = Number(selectedSubtype.minimumOpeningBalance || 0);
    if (amount < minimumOpeningBalance) {
      setError(`El producto requiere un saldo mínimo de apertura de $${minimumOpeningBalance.toFixed(2)}.`);
      return;
    }

    if (mainMassPayment && !canSelectMassPaymentMain) {
      setError('La cuenta no cumple las condiciones para habilitar pagos masivos.');
      return;
    }

    const openingRequest = {
      customerUuid: customer.customerUuid,
      identification: customer.identification,
      holderName: getNombreCompleto(customer),
      branchCode,
      subtypeCode,
      initialBalance: amount,
      favoritePaymentAccount: supportsFavorite ? favorite : false,
      massPaymentMainAccount: canSelectMassPaymentMain ? mainMassPayment : false,
      accountPurpose: purpose,
      operationalAlias: alias.trim() || undefined,
    };
    const canonicalPayload = JSON.stringify(openingRequest);
    if (!openingAttemptRef.current || openingAttemptRef.current.payload !== canonicalPayload) {
      openingAttemptRef.current = { payload: canonicalPayload, key: generateUuid() };
    }

    setSubmitting(true);
    try {
      const account = await CuentaService.abrir(
        openingRequest,
        openingAttemptRef.current.key,
      );
      openingAttemptRef.current = null;
      navigate('cuenta-ficha', account.accountNumber);
    } catch (requestError: any) {
      const parsed = parseApiError(requestError, 'No fue posible abrir la cuenta.');
      setError(
        parsed.message + (parsed.correlationId ? ` Referencia: ${parsed.correlationId}` : ''),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const legalRepresentativeName =
    customer?.legalPerson?.legalRepresentativeName || 'Representante registrado';

  return (
    <div className="p-4 md:p-8 bg-[#F5F7FA] min-h-full">
      <button
        onClick={() => navigate('cuentas')}
        className="inline-flex items-center gap-2 text-[#062A66] font-semibold mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a cuentas
      </button>

      <div className="mb-6">
        <p className="text-xs font-bold tracking-[0.18em] text-[#D4A62A] uppercase">
          Clientes y cuentas
        </p>
        <h1 className="text-3xl font-bold text-[#062A66]">Apertura de cuenta</h1>
        <p className="text-slate-600 mt-1">
          La cuenta se vincula al cliente titular. En empresas, el representante legal valida la
          relación, pero no es titular de la cuenta.
        </p>
      </div>

      <Card className="max-w-5xl border-slate-200">
        <CardHeader>
          <CardTitle className="text-[#062A66]">Datos de la nueva cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-5 bg-red-50 border border-red-200 rounded-xl p-4 text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="space-y-6">
            <section className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <h2 className="font-bold text-[#062A66] mb-3">1. Titular</h2>
              {!clienteId && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={identification}
                    onChange={(event) => {
                      setIdentification(event.target.value);
                      setCustomer(null);
                    }}
                    placeholder="Cédula, RUC o pasaporte"
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void searchCustomer();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void searchCustomer()}
                    disabled={searching || !identification.trim()}
                    className="px-5 py-2.5 bg-[#062A66] text-white rounded-lg font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Search className="w-4 h-4" />
                    {searching ? 'Buscando...' : 'Buscar'}
                  </button>
                </div>
              )}

              {customer && (
                <div className="mt-3 bg-white border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      isCompany ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {isCompany ? (
                      <Building2 className="w-5 h-5" />
                    ) : (
                      <UserRound className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-slate-800">{getNombreCompleto(customer)}</p>
                    <p className="text-sm text-slate-600">
                      {humanizeCode(customer.identificationType)}: {customer.identification} ·{' '}
                      {isCompany ? 'Empresa' : 'Persona natural'} · {humanizeCode(customer.status)}
                    </p>
                    {isCompany && (
                      <p className="text-xs text-slate-500 mt-1">
                        Representante: {legalRepresentativeName} ·{' '}
                        {customer.legalPerson?.legalRepresentativeIdentification || 'Identificación no disponible'} ·{' '}
                        Pagos masivos: {customer.massPaymentsEnabled ? 'Habilitados' : 'No habilitados'}
                      </p>
                    )}
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                </div>
              )}
            </section>

            {customer && (
              <>
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Sucursal de apertura *</Label>
                    <select
                      value={branchCode}
                      onChange={(event) => setBranchCode(event.target.value)}
                      className="w-full mt-2 px-3 py-2.5 border rounded-lg"
                      disabled={loadingCatalogs}
                    >
                      <option value="">Seleccione una sucursal</option>
                      {branches.map((branch) => (
                        <option key={branch.code} value={branch.code}>
                          {branch.name}
                          {branch.city ? ` · ${branch.city}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label>Producto de cuenta *</Label>
                    <select
                      value={subtypeCode}
                      onChange={(event) => setSubtypeCode(event.target.value)}
                      className="w-full mt-2 px-3 py-2.5 border rounded-lg"
                      disabled={loadingCatalogs}
                    >
                      <option value="">Seleccione un producto</option>
                      {subtypes.map((subtype) => (
                        <option key={subtype.code} value={subtype.code}>
                          {subtype.name} · {humanizeCode(subtype.baseType)}
                        </option>
                      ))}
                    </select>
                    {selectedSubtype?.description && (
                      <p className="text-xs text-slate-500 mt-1">{selectedSubtype.description}</p>
                    )}
                  </div>
                </section>

                <section className={`grid grid-cols-1 ${isCompany ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                  <div>
                    <Label>Saldo inicial</Label>
                    <div className="relative mt-2">
                      <span className="absolute left-3 top-2.5 text-slate-500">$</span>
                      <Input
                        className="pl-7"
                        type="number"
                        min={selectedSubtype?.minimumOpeningBalance || 0}
                        step="0.01"
                        value={initialBalance}
                        onChange={(event) => setInitialBalance(event.target.value)}
                      />
                    </div>
                    {Number(selectedSubtype?.minimumOpeningBalance || 0) > 0 && (
                      <p className="text-xs text-slate-500 mt-1">
                        Mínimo requerido: ${Number(selectedSubtype?.minimumOpeningBalance).toFixed(2)}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 mt-1">
                      Un valor mayor a $0,00 genera un depósito inicial de apertura, con movimiento,
                      asiento contable y comprobante. Una apertura en $0,00 no genera movimiento financiero.
                    </p>
                  </div>

                  <div>
                    <Label>Alias de la cuenta (opcional)</Label>
                    <Input
                      className="mt-2"
                      value={alias}
                      onChange={(event) => setAlias(event.target.value)}
                      placeholder={isCompany ? 'Ej. Cuenta operativa' : 'Ej. Cuenta principal'}
                      maxLength={120}
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      Si se deja vacío, se mostrará el nombre del producto y los últimos dígitos.
                    </p>
                  </div>

                  {isCompany && (
                    <div>
                      <Label>Propósito empresarial</Label>
                      <select
                        value={purpose}
                        onChange={(event) => setPurpose(event.target.value)}
                        className="w-full mt-2 px-3 py-2.5 border rounded-lg"
                      >
                        {purposeOptions.map((allowedPurpose) => (
                          <option key={allowedPurpose} value={allowedPurpose}>
                            {humanizeCode(allowedPurpose)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </section>

                {(supportsFavorite || isCompany) && (
                  <section className="rounded-xl border border-slate-200 p-4">
                    <h2 className="font-bold text-[#062A66] mb-3">Configuración operativa</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {supportsFavorite && (
                        <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-50">
                          <input
                            type="checkbox"
                            checked={favorite}
                            onChange={(event) => setFavorite(event.target.checked)}
                            className="mt-1"
                          />
                          <span>
                            <span className="font-semibold block">Cuenta favorita para pagos</span>
                            <span className="text-xs text-slate-500">
                              Preferencia operativa del titular para identificar esta cuenta.
                            </span>
                          </span>
                        </label>
                      )}

                      {isCompany && supportsMassPayments && (
                        <label
                          className={`flex items-start gap-3 p-3 rounded-lg ${
                            customer.massPaymentsEnabled ? 'bg-slate-50' : 'bg-slate-100 opacity-60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={!customer.massPaymentsEnabled}
                            checked={mainMassPayment}
                            onChange={(event) => setMainMassPayment(event.target.checked)}
                            className="mt-1"
                          />
                          <span>
                            <span className="font-semibold block">Cuenta habilitada para pagos masivos</span>
                            <span className="text-xs text-slate-500">
                              Puede seleccionarse como cuenta de cargo en lotes del Switch. Requiere el servicio habilitado en la empresa.
                            </span>
                          </span>
                        </label>
                      )}
                    </div>
                  </section>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('cuentas')}
                    className="px-5 py-2.5 border rounded-lg font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || loadingCatalogs || !selectedSubtype}
                    className="px-6 py-2.5 bg-[#062A66] text-white rounded-lg font-bold disabled:opacity-50"
                  >
                    {submitting ? 'Abriendo cuenta...' : 'Confirmar apertura'}
                  </button>
                </div>
              </>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
