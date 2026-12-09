import type { DatosResponsiva, Session } from "../types.js";
import { formatMx } from "../utils/money.js";

export interface FieldDef {
  i: number;
  key: keyof DatosResponsiva;
  label: string;
}

export const FIELD_MAP: FieldDef[] = [
  { i: 1, key: "Ciudad_Estado", label: "Ciudad y Estado" },
  { i: 2, key: "Hora", label: "Hora" },
  { i: 3, key: "fecha", label: "Fecha" },
  { i: 4, key: "nombre_vendedor", label: "Nombre vendedor" },
  { i: 5, key: "INE_vendedor", label: "Identificación vendedor" },
  { i: 6, key: "vendedor_folio_ine", label: "Folio INE vendedor" },
  { i: 7, key: "direccion_vendedor", label: "Domicilio vendedor" },
  { i: 8, key: "nombre_comprador", label: "Nombre comprador" },
  { i: 9, key: "INE_comprador", label: "Identificación comprador" },
  { i: 10, key: "comprador_folio_ine", label: "Folio INE comprador" },
  { i: 11, key: "direccion_comprador", label: "Domicilio comprador" },
  { i: 12, key: "marca", label: "Marca" },
  { i: 13, key: "submarca", label: "Submarca" },
  { i: 14, key: "modelo", label: "Modelo (Año)" },
  { i: 15, key: "Color", label: "Color" },
  { i: 16, key: "Km", label: "Kilometraje" },
  { i: 17, key: "numero_serie", label: "Número de serie (NIV/VIN)" },
  { i: 18, key: "motor", label: "Número de motor" },
  { i: 19, key: "placas", label: "Placas" },
  { i: 20, key: "entidad", label: "Entidad placas" },
  { i: 21, key: "factura", label: "Factura / Origen" },
  { i: 22, key: "Monto", label: "Monto" },
  { i: 23, key: "pago", label: "Forma de pago" },
  { i: 24, key: "saldo", label: "Saldo" },
  { i: 25, key: "llaves", label: "Llaves" },
  { i: 26, key: "documentos", label: "Documentos / Factura endosada" },
  { i: 27, key: "tarjeta", label: "Tarjeta de circulación" },
  { i: 28, key: "tenencias", label: "Tenencias / Refrendo" },
  { i: 29, key: "verificacion", label: "Verificación" },
  { i: 30, key: "cambio_propietario", label: "Plazo cambio de propietario (días)" }
];

export function fieldLabel(key: string): string {
  return FIELD_MAP.find((f) => f.key === key)?.label ?? key;
}

function displayValue(s: Session, key: keyof DatosResponsiva): string {
  const d = s.datos_responsiva;
  if (key === "Monto") {
    return `$${formatMx(Number(d.Monto))} MXN (${d.Monto_letra} PESOS 00/100 M.N.)`;
  }
  return String(d[key] ?? "");
}

export function reviewPrompt(s: Session): string {
  const lines = FIELD_MAP.map(
    (f) => `${f.i}. ${f.label}: ${displayValue(s, f.key)}`
  );
  return [
    "Revisa que toda la información sea correcta antes de generar el PDF:",
    "",
    ...lines,
    "",
    "• Responde CONFIRMAR (o 0) si todos los datos son correctos para generar tu PDF.",
    "• O escribe el número del campo (1 a 30) que deseas modificar."
  ].join("\n");
}