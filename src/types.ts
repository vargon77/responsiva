export type Estado =
  | "AWAITING_INE_SELLER"
  | "AWAITING_INE_BUYER"
  | "AWAITING_OCRA"
  | "AWAITING_PRICE"
  | "AWAITING_PAYMENT_METHOD"
  | "AWAITING_BALANCE"
  | "AWAITING_INVOICE_TYPE"
  | "AWAITING_DELIVERY_ITEMS"
  | "REVIEW_CONFIRMATION"
  | "EDITING_NEW_VALUE"
  | "COMPLETED"
  | "EXPIRED";

export type Provider = "twilio" | "mindee" | "storage" | "pdf" | "validation";

export interface ErrorRecord {
  timestamp: string;
  provider: Provider;
  codigo?: string;
  mensaje: string;
}

export interface DatosResponsiva {
  Ciudad_Estado: string;
  Hora: string;
  fecha: string;
  nombre_vendedor: string;
  INE_vendedor: string;
  vendedor_folio_ine: string;
  direccion_vendedor: string;
  nombre_comprador: string;
  INE_comprador: string;
  comprador_folio_ine: string;
  direccion_comprador: string;
  marca: string;
  submarca: string;
  modelo: string;
  Color: string;
  Km: string;
  numero_serie: string;
  motor: string;
  placas: string;
  entidad: string;
  factura: string;
  Monto: number;
  Monto_letra: string;
  pago: string;
  saldo: string;
  llaves: string;
  documentos: string;
  tarjeta: string;
  tenencias: string;
  verificacion: string;
  cambio_propietario: number;
}

export interface Session {
  folio: string;
  telefono_usuario: string;
  id_unico: string;
  estado: Estado;
  creado_en: string;
  expira_en: string;
  edicion_pendiente: {
    campo_indice: number | null;
    campo_clave: string | null;
  };
  datos_responsiva: DatosResponsiva;
  archivos: {
    storage_provider: "local" | "s3" | "google_drive";
    json_file_id: string;
    pdf_file_id: string;
  };
  errores: ErrorRecord[];
  ultimo_message_sid?: string;
  mensajes_procesados?: string[];
}

export interface TwilioInbound {
  From: string;
  To?: string;
  Body?: string;
  NumMedia?: string;
  MediaUrl0?: string;
  MediaContentType0?: string;
  MessageSid: string;
  ProfileName?: string;
}