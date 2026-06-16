import { humanizeCode } from './formatters';

const ACTION_LABELS: Record<string, string> = {
  CREATE_BRANCH: 'Crear sucursal',
  UPDATE_BRANCH: 'Actualizar sucursal',
  CHANGE_BRANCH_STATUS: 'Cambiar estado de sucursal',
  LIST_BRANCHES: 'Consultar sucursales',
  CREATE_HOLIDAY: 'Crear feriado',
  CHANGE_HOLIDAY_STATUS: 'Cambiar estado de feriado',
  NEXT_BUSINESS_DAY: 'Consultar siguiente día hábil',
  CREATE_PARAMETER: 'Crear parámetro',
  UPDATE_PARAMETER: 'Actualizar parámetro',
  UPDATE_PARAMETER_DENIED: 'Actualización de parámetro denegada',
  LIST_PARAMETERS: 'Consultar parámetros',
  CREATE_OPERATIONAL_WINDOW: 'Crear ventana operativa',
  UPDATE_OPERATIONAL_WINDOW: 'Actualizar ventana operativa',
  CREATE_FINANCIAL_INSTITUTION: 'Crear institución financiera',
  UPDATE_FINANCIAL_INSTITUTION: 'Actualizar institución financiera',
  CREATE_ACCOUNT_SUBTYPE: 'Crear producto de cuenta',
  UPDATE_ACCOUNT_SUBTYPE: 'Actualizar producto de cuenta',
  CREATE_TRANSACTION_SUBTYPE: 'Crear subtipo de transacción',
  UPDATE_TRANSACTION_SUBTYPE: 'Actualizar subtipo de transacción',
  CREATE_CORE_USER: 'Crear usuario interno',
  CHANGE_CORE_USER_STATUS: 'Cambiar estado de usuario interno',
  CREATE_NATURAL_CUSTOMER: 'Crear cliente persona natural',
  CREATE_LEGAL_CUSTOMER: 'Crear empresa',
  UPDATE_CUSTOMER_CONTACT: 'Actualizar datos de contacto',
  CHANGE_CUSTOMER_STATUS: 'Cambiar estado del cliente',
  CHANGE_MASS_PAYMENTS_STATUS: 'Cambiar habilitación de pagos masivos',
  CREATE_CUSTOMER_RELATIONSHIP: 'Crear relación del cliente',
  CREATE_ACCOUNT: 'Abrir cuenta bancaria',
  DEPOSIT: 'Registrar depósito',
  WITHDRAWAL: 'Registrar retiro',
  TRANSFER_P2P: 'Registrar transferencia entre cuentas',
  REVERSE_TRANSACTION: 'Reversar transacción',
  LOGIN: 'Iniciar sesión',
  LOGOUT: 'Cerrar sesión',
  REFRESH_TOKEN: 'Renovar sesión',
};

const ENTITY_LABELS: Record<string, string> = {
  SUCURSAL: 'Sucursal',
  FERIADO: 'Feriado',
  PARAMETRO: 'Parámetro del Core',
  PARAMETRO_CORE: 'Parámetro del Core',
  VENTANA_OPERATIVA: 'Ventana operativa',
  INSTITUCION_FINANCIERA: 'Institución financiera',
  SUBTIPO_CUENTA: 'Producto de cuenta',
  SUBTIPO_TRANSACCION: 'Subtipo de transacción',
  USUARIO_CORE: 'Usuario interno',
  CLIENTE: 'Cliente',
  CLIENTE_RELACION: 'Relación del cliente',
  CUENTA: 'Cuenta bancaria',
  TRANSACCION_CUENTA: 'Transacción de cuenta',
  USUARIO_IDENTIDAD: 'Usuario de identidad',
  ROL: 'Rol de seguridad',
  PERMISO: 'Permiso de seguridad',
};

const CHANNEL_LABELS: Record<string, string> = {
  ADMIN: 'Backoffice administrativo',
  BACKOFFICE: 'Backoffice administrativo',
  VENTANILLA: 'Ventanilla',
  TELLER: 'Ventanilla',
  CUSTOMER: 'Gestión de clientes',
  CUSTOMER_SERVICE: 'Gestión de clientes',
  ACCOUNT: 'Gestión de cuentas',
  ACCOUNT_SERVICE: 'Gestión de cuentas',
  IDENTITY: 'Seguridad e identidad',
  IAM: 'Seguridad e identidad',
  SYSTEM: 'Proceso interno',
};

const RESULT_LABELS: Record<string, string> = {
  OK: 'Exitoso',
  EXITOSO: 'Exitoso',
  ERROR: 'Fallido',
  FALLIDO: 'Fallido',
  DENEGADO: 'Rechazado',
  RECHAZADO: 'Rechazado',
};

export const auditActionLabel = (value?: string | null): string => {
  const key = String(value || '').trim().toUpperCase();
  return ACTION_LABELS[key] || humanizeCode(value);
};

export const auditEntityLabel = (value?: string | null): string => {
  const key = String(value || '').trim().toUpperCase();
  return ENTITY_LABELS[key] || humanizeCode(value);
};

export const auditChannelLabel = (value?: string | null): string => {
  const key = String(value || '').trim().toUpperCase();
  return CHANNEL_LABELS[key] || humanizeCode(value);
};

export const auditResultLabel = (value?: string | null): string => {
  const key = String(value || '').trim().toUpperCase();
  return RESULT_LABELS[key] || humanizeCode(value);
};
