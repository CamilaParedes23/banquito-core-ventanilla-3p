import { ApiError } from '../services/apiClient';

export interface ParsedApiError {
  message: string;
  code?: string;
  details: string[];
  correlationId?: string;
  fieldErrors: Record<string, string>;
}

const fieldAliases: Record<string, string> = {
  identification: 'numeroId',
  businessName: 'razonSocial',
  tradeName: 'nombreComercial',
  incorporationDate: 'fechaConstitucion',
  birthDate: 'fechaNacimiento',
  mobilePhone: 'telefono',
  email: 'correo',
  address: 'direccion',
  lastNames: 'apellidos',
  names: 'nombres',
  subtypeCode: 'segmento',
  password: 'temporaryPassword',
  telefonoMovil: 'telefonoMovil',
};

export function parseApiError(error: unknown, fallback: string): ParsedApiError {
  const api = error as ApiError & { body?: any };
  const body = api?.body || {};
  const detailsRaw = Array.isArray(body?.details) ? body.details : Array.isArray(body) ? body : [];
  const details = detailsRaw.map((value: unknown) => String(value));
  const fieldErrors: Record<string, string> = {};
  for (const detail of details) {
    const separator = detail.indexOf(':');
    if (separator > 0) {
      const backendField = detail.slice(0, separator).trim();
      const message = detail.slice(separator + 1).trim();
      fieldErrors[fieldAliases[backendField] || backendField] = message;
    }
  }

  let message = body?.message || api?.message || api?.statusText || fallback;
  const code = String(body?.code || '');

  if (code === 'CUSTOMER_IDENTIFICATION_ALREADY_EXISTS') {
    message = 'Ya existe un cliente con esa identificación. Consulte su ficha antes de intentar registrarlo nuevamente.';
  } else if (code === 'DATA_INTEGRITY_VIOLATION') {
    message = 'El Core rechazó el registro por una restricción interna de datos. Esto no confirma que la identificación o el correo estén duplicados. El equipo backend debe revisar la referencia de la solicitud.';
  } else if (api?.status === 409 && code.includes('DUPLICATED')) {
    message = body?.message || 'Ya existe un registro con el mismo dato funcional.';
  }

  if (api?.status === 404) message = body?.message || 'No se encontró el recurso solicitado.';
  if (api?.status === 400 && details.length) message = 'Revise los campos marcados antes de continuar.';

  return { message, code, details, correlationId: api?.correlationId || body?.correlationId, fieldErrors };
}
