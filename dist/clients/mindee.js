import { config } from "../config.js";
function clean(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
}
function fieldValue(obj, keys) {
    for (const key of keys) {
        const v = obj[key];
        if (typeof v === "string" && v.trim())
            return v;
        if (v && typeof v === "object") {
            const rec = v;
            if (typeof rec.value === "string" && rec.value.trim())
                return rec.value;
            if (Array.isArray(rec.values)) {
                const first = rec.values[0];
                if (first && typeof first.value === "string" && first.value.trim()) {
                    return first.value;
                }
            }
        }
    }
    return "";
}
function prediction(json) {
    const root = json;
    const doc = root.document;
    const inference = doc?.inference;
    const pred = inference?.prediction ?? root.prediction ?? root;
    return (pred ?? {});
}
export async function predict(endpoint, buffer, filename, mime) {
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
export function mapIne(json) {
    const p = prediction(json);
    const given = fieldValue(p, ["given_names", "names"]);
    const surnames = fieldValue(p, ["surnames", "surname", "last_names"]);
    const full = fieldValue(p, ["full_name", "name"]) ||
        [given, surnames].filter(Boolean).join(" ");
    const folio = fieldValue(p, ["elector_key", "document_number", "cic", "ocr"]);
    const address = fieldValue(p, ["address"]) ||
        [
            fieldValue(p, ["street"]),
            fieldValue(p, ["neighborhood"]),
            fieldValue(p, ["postal_code"]),
            fieldValue(p, ["city"]),
            fieldValue(p, ["state"])
        ]
            .filter(Boolean)
            .join(", ");
    const missing = [];
    if (!clean(full))
        missing.push("nombre");
    if (!clean(folio))
        missing.push("folio_ine");
    if (!clean(address))
        missing.push("direccion");
    return {
        nombre: clean(full),
        folio: clean(folio),
        direccion: clean(address),
        missing
    };
}
export function mapOcra(json) {
    const p = prediction(json);
    const data = {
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
    const required = [
        "marca",
        "submarca",
        "modelo",
        "numero_serie",
        "placas"
    ];
    for (const key of required) {
        if (!data[key])
            data.missing.push(key);
    }
    return data;
}
