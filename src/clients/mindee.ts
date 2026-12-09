import { config } from "../config.js";

export interface IneData {
  nombre: string;
  folio: string;
  direccion: string;
  missing: string[];
}

export interface OcraData {
  marca: string;
  submarca: string;
  modelo: string;
  color: string;
  km: string;
  numero_serie: string;
  motor: string;
  placas: string;
  entidad: string;
  missing: string[];
}

type Json = Record<string, unknown>;

function clean(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function fieldValue(obj: Json, keys: string[]): string {
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === "string" && v.trim()) return v;
    if (v && typeof v === "object") {
      const rec = v as Json;
      if (typeof rec.value === "string" && rec.value.trim()) return rec.value;
      if (Array.isArray(rec.values)) {
        const first = rec.values[0] as Json | undefined;
        if (first && typeof first.value === "string" && first.value.trim()) {
          return first.value;
        }
      }
    }
  }
  return "";
}

function prediction(json: unknown): Json {
  const root = json as Json;
  const doc = root.document as Json | undefined;
  const inference = doc?.inference as Json | undefined;
  const pred = inference?.prediction ?? root.prediction ?? root;
  return (pred ?? {}) as Json;
}

export async function predict(
  endpoint: string,
  buffer: Buffer,
  filename: string,
  mime: string
): Promise<unknown> {
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mime }), filename);

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Token ${config.MINDEE_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(60_000)
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Mindee HTTP ${res.status}: ${body.slice(0, 500)}`);
  }
  return res.json();
}

export function mapIne(json: unknown): IneData {
  const p = prediction(json);
  const given = fieldValue(p, ["given_names", "names"]);
  const surnames = fieldValue(p, ["surnames", "surname", "last_names"]);
  const full =
    fieldValue(p, ["full_name", "name"]) ||
    [given, surnames].filter(Boolean).join(" ");
  const folio = fieldValue(p, ["elector_key", "document_number", "cic", "ocr"]);
  const address =
    fieldValue(p, ["address"]) ||
    [
      fieldValue(p, ["street"]),
      fieldValue(p, ["neighborhood"]),
      fieldValue(p, ["postal_code"]),
      fieldValue(p, ["city"]),
      fieldValue(p, ["state"])
    ]
      .filter(Boolean)
      .join(", ");

  const missing: string[] = [];
  if (!clean(full)) missing.push("nombre");
  if (!clean(folio)) missing.push("folio_ine");
  if (!clean(address)) missing.push("direccion");

  return {
    nombre: clean(full),
    folio: clean(folio),
    direccion: clean(address),
    missing
  };
}

export function mapOcra(json: unknown): OcraData {
  const p = prediction(json);
  const data: OcraData = {
    marca: clean(fieldValue(p, ["brand", "make"])),
    submarca: clean(fieldValue(p, ["model", "subbrand"])),
    modelo: clean(fieldValue(p, ["model_year", "year"])),
    color: clean(fieldValue(p, ["color"])),
    km: clean(fieldValue(p, ["mileage", "odometer"])),
    numero_serie: clean(fieldValue(p, ["vin", "serial_number"])),
    motor: clean(fieldValue(p, ["engine_number"])),
    placas: clean(fieldValue(p, ["license_plate", "plate_number"])),
    entidad: clean(fieldValue(p, ["state", "issuing_entity"])),
    missing: []
  };

  const required: Array<keyof OcraData> = [
    "marca",
    "submarca",
    "modelo",
    "numero_serie",
    "placas"
  ];
  for (const key of required) {
    if (!data[key]) data.missing.push(key);
  }
  return data;
}