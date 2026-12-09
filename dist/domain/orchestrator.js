import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { logger } from "../logger.js";
import * as twilioClient from "../clients/twilio.js";
import * as mindee from "../clients/mindee.js";
import { formatMx, moneyToWords } from "../utils/money.js";
import { isStartKeyword, normalizePhone, normalizeText } from "../utils/text.js";
import { FIELD_MAP, fieldLabel, reviewPrompt } from "./fields.js";
import { messages } from "./messages.js";
export class Orchestrator {
    storage;
    idempotency;
    renderPdf;
    constructor(storage, idempotency, renderPdf) {
        this.storage = storage;
        this.idempotency = idempotency;
        this.renderPdf = renderPdf;
    }
    async handle(input) {
        const phone = normalizePhone(input.From);
        if (!phone || !input.MessageSid)
            return;
        if (!(await this.idempotency.tryAcquire(input.MessageSid)))
            return;
        const text = normalizeText(input.Body);
        const session = await this.storage.findActiveSessionByPhone(phone);
        if (!session) {
            if (isStartKeyword(text))
                await this.startSession(phone);
            else
                await twilioClient.sendText(phone, messages.welcomeNoSession);
            return;
        }
        if (isStartKeyword(text) && session.estado !== "AWAITING_INE_SELLER") {
            await twilioClient.sendText(phone, messages.concurrency(session.folio));
            return;
        }
        try {
            switch (session.estado) {
                case "AWAITING_INE_SELLER":
                    await this.handleIne(session, input, "seller");
                    break;
                case "AWAITING_INE_BUYER":
                    await this.handleIne(session, input, "buyer");
                    break;
                case "AWAITING_OCRA":
                    await this.handleOcra(session, input);
                    break;
                case "AWAITING_PRICE":
                    await this.handlePrice(session, text);
                    break;
                case "AWAITING_PAYMENT_METHOD":
                    await this.handlePayment(session, text);
                    break;
                case "AWAITING_BALANCE":
                    await this.handleBalance(session, text);
                    break;
                case "AWAITING_INVOICE_TYPE":
                    await this.handleInvoice(session, text);
                    break;
                case "AWAITING_DELIVERY_ITEMS":
                    await this.handleDelivery(session, text);
                    break;
                case "REVIEW_CONFIRMATION":
                    await this.handleReview(session, text);
                    break;
                case "EDITING_NEW_VALUE":
                    await this.handleEditing(session, text);
                    break;
                default:
                    await twilioClient.sendText(phone, messages.welcomeNoSession);
            }
        }
        catch (err) {
            logger.error({ err, folio: session.folio }, "Error en orquestador");
            await this.addError(session, "validation", err.message);
            await this.save(session);
            await twilioClient.sendText(phone, messages.temporaryError);
        }
    }
    async startSession(phone) {
        const now = new Date();
        const id = randomUUID().replace(/-/g, "").slice(0, 8);
        const folio = `${phone}_${id}`;
        const { fecha, hora } = this.mexicoDateParts(now);
        const expira = new Date(now.getTime() + config.SESSION_TTL_HOURS * 3600_000);
        const datos = {
            Ciudad_Estado: config.DEFAULT_CIUDAD_ESTADO,
            Hora: hora,
            fecha,
            nombre_vendedor: "",
            INE_vendedor: "INE",
            vendedor_folio_ine: "",
            direccion_vendedor: "",
            nombre_comprador: "",
            INE_comprador: "INE",
            comprador_folio_ine: "",
            direccion_comprador: "",
            marca: "",
            submarca: "",
            modelo: "",
            Color: "",
            Km: "",
            numero_serie: "",
            motor: "",
            placas: "",
            entidad: "",
            factura: "",
            Monto: 0,
            Monto_letra: "",
            pago: "",
            saldo: "SIN SALDO PENDITE",
            llaves: "NO",
            documentos: "NO",
            tarjeta: "NO",
            tenencias: "NO",
            verificacion: "NO",
            cambio_propietario: config.DEFAULT_CAMBIO_PROPIETARIO
        };
        const session = {
            folio,
            telefono_usuario: phone,
            id_unico: id,
            estado: "AWAITING_INE_SELLER",
            creado_en: now.toISOString(),
            expira_en: expira.toISOString(),
            edicion_pendiente: { campo_indice: null, campo_clave: null },
            datos_responsiva: datos,
            archivos: {
                storage_provider: this.storage.provider,
                json_file_id: "",
                pdf_file_id: ""
            },
            errores: [],
            ultimo_message_sid: undefined,
            mensajes_procesados: []
        };
        const saved = await this.storage.saveSession(session);
        session.archivos.json_file_id = saved.json_file_id;
        await this.storage.saveSession(session);
        await twilioClient.sendText(phone, messages.start(folio));
    }
    async handleIne(session, input, who) {
        const media = await this.requireMedia(input, ["image/jpeg", "image/png", "image/webp"], "una imagen JPG o PNG nítida de la credencial INE");
        if (!media)
            return;
        const json = await mindee.predict(config.MINDEE_INE_ENDPOINT, media.buffer, media.filename, media.mime);
        const data = mindee.mapIne(json);
        if (data.missing.length) {
            await this.addError(session, "mindee", `Campos faltantes INE: ${data.missing.join(",")}`, "INE_MISSING");
            await this.save(session);
            await twilioClient.sendText(session.telefono_usuario, messages.retryIne);
            return;
        }
        const d = session.datos_responsiva;
        if (who === "seller") {
            d.nombre_vendedor = data.nombre;
            d.vendedor_folio_ine = data.folio;
            d.direccion_vendedor = data.direccion;
            session.estado = "AWAITING_INE_BUYER";
            await this.save(session);
            await twilioClient.sendText(session.telefono_usuario, `Datos del vendedor registrados (${data.nombre}).\n\n${messages.askBuyer}`);
        }
        else {
            d.nombre_comprador = data.nombre;
            d.comprador_folio_ine = data.folio;
            d.direccion_comprador = data.direccion;
            session.estado = "AWAITING_OCRA";
            await this.save(session);
            await twilioClient.sendText(session.telefono_usuario, `Datos del comprador registrados (${data.nombre}).\n\n${messages.askOcra}`);
        }
    }
    async handleOcra(session, input) {
        const media = await this.requireMedia(input, ["application/pdf", "image/jpeg", "image/png"], "el reporte OCRA en PDF o imagen clara");
        if (!media)
            return;
        const json = await mindee.predict(config.MINDEE_OCRA_ENDPOINT, media.buffer, media.filename, media.mime);
        const data = mindee.mapOcra(json);
        if (data.missing.length) {
            await this.addError(session, "mindee", `Campos faltantes OCRA: ${data.missing.join(",")}`, "OCRA_MISSING");
            await this.save(session);
            await twilioClient.sendText(session.telefono_usuario, messages.retryOcra);
            return;
        }
        const d = session.datos_responsiva;
        d.marca = data.marca;
        d.submarca = data.submarca;
        d.modelo = data.modelo;
        d.Color = data.color;
        d.Km = data.km;
        d.numero_serie = data.numero_serie;
        d.motor = data.motor;
        d.placas = data.placas;
        d.entidad = data.entidad;
        session.estado = "AWAITING_PRICE";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, `Datos del vehículo extraídos (${data.marca} ${data.submarca} ${data.modelo} - Placas: ${data.placas}).\n\n${messages.askPrice(config.MIN_AMOUNT, config.MAX_AMOUNT)}`);
    }
    async handlePrice(session, text) {
        const raw = text.replace(/\s/g, "");
        if (!/^\d+$/.test(raw)) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidPrice(config.MIN_AMOUNT, config.MAX_AMOUNT));
            return;
        }
        const amount = Number(raw);
        if (!Number.isSafeInteger(amount) || amount < config.MIN_AMOUNT || amount > config.MAX_AMOUNT) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidPrice(config.MIN_AMOUNT, config.MAX_AMOUNT));
            return;
        }
        session.datos_responsiva.Monto = amount;
        session.datos_responsiva.Monto_letra = moneyToWords(amount);
        session.estado = "AWAITING_PAYMENT_METHOD";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, `Precio registrado: $${formatMx(amount)} MXN (${moneyToWords(amount)} 00/100 M.N.).\n\n${messages.askPayment}`);
    }
    async handlePayment(session, text) {
        const t = text.toUpperCase();
        const pago = t === "1" || t === "EFECTIVO"
            ? "EFECTIVO"
            : t === "2" || t === "TRANSFERENCIA"
                ? "TRANSFERENCIA"
                : t === "3" || t === "AUTO A CUENTA"
                    ? "AUTO A CUENTA"
                    : "";
        if (!pago) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidPayment);
            return;
        }
        session.datos_responsiva.pago = pago;
        session.estado = "AWAITING_BALANCE";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, `Forma de pago registrada: ${pago}.\n\n${messages.askBalance}`);
    }
    async handleBalance(session, text) {
        const t = text.toUpperCase().trim();
        if (["0", "NO", "SIN SALDO", "SIN SALDO PENDIENTE"].includes(t)) {
            session.datos_responsiva.saldo = "SIN SALDO PENDITE";
            session.estado = "AWAITING_INVOICE_TYPE";
            await this.save(session);
            await twilioClient.sendText(session.telefono_usuario, `Saldo registrado: SIN SALDO PENDITE.\n\n${messages.askInvoice}`);
            return;
        }
        const raw = text.replace(/\s/g, "");
        if (!/^\d+$/.test(raw)) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidBalance);
            return;
        }
        const amount = Number(raw);
        if (!Number.isSafeInteger(amount) ||
            amount <= 0 ||
            amount >= session.datos_responsiva.Monto) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidBalance);
            return;
        }
        session.datos_responsiva.saldo = `SALDO PENDIENTE DE $${formatMx(amount)} MXN (${moneyToWords(amount)} 00/100 M.N.)`;
        session.estado = "AWAITING_INVOICE_TYPE";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, `Saldo registrado: ${session.datos_responsiva.saldo}.\n\n${messages.askInvoice}`);
    }
    async handleInvoice(session, text) {
        const t = text.trim().toUpperCase();
        const map = {
            "1": "FACTURA ORIGINAL",
            "2": "FACTURA DE AGENCIA",
            "3": "RE-FACTURA",
            "4": "CARTA FACTURA"
        };
        const value = map[t] ?? t;
        if (value.length < 3 || value.length > 120) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidInvoice);
            return;
        }
        session.datos_responsiva.factura = value;
        session.estado = "AWAITING_DELIVERY_ITEMS";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, `Documento de origen registrado: ${value}.\n\n${messages.askDelivery}`);
    }
    async handleDelivery(session, text) {
        const t = text.replace(/\s/g, "");
        if (t === "0") {
            session.datos_responsiva.llaves = "NO";
            session.datos_responsiva.documentos = "NO";
            session.datos_responsiva.tarjeta = "NO";
            session.datos_responsiva.tenencias = "NO";
            session.datos_responsiva.verificacion = "NO";
        }
        else {
            if (!/^[1-5](,[1-5])*$/.test(t)) {
                await twilioClient.sendText(session.telefono_usuario, messages.invalidDelivery);
                return;
            }
            const set = new Set(t.split(","));
            session.datos_responsiva.llaves = set.has("1") ? "SÍ" : "NO";
            session.datos_responsiva.documentos = set.has("2") ? "SÍ" : "NO";
            session.datos_responsiva.tarjeta = set.has("3") ? "SÍ" : "NO";
            session.datos_responsiva.tenencias = set.has("4") ? "SÍ" : "NO";
            session.datos_responsiva.verificacion = set.has("5") ? "SÍ" : "NO";
        }
        session.estado = "REVIEW_CONFIRMATION";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, reviewPrompt(session));
    }
    async handleReview(session, text) {
        const t = text.toUpperCase().trim();
        if (["CONFIRMAR", "ACEPTAR", "OK", "0"].includes(t)) {
            session.estado = "COMPLETED";
            await this.save(session);
            const pdf = await this.renderPdf(session);
            const saved = await this.storage.savePdf(session.folio, pdf);
            session.archivos.pdf_file_id = saved.pdf_file_id;
            await this.save(session);
            await twilioClient.sendMedia(session.telefono_usuario, messages.completed(session.folio), saved.url);
            return;
        }
        const index = Number(t);
        const field = FIELD_MAP.find((f) => f.i === index);
        if (!field || !Number.isInteger(index)) {
            await twilioClient.sendText(session.telefono_usuario, messages.invalidReview);
            return;
        }
        session.edicion_pendiente = {
            campo_indice: field.i,
            campo_clave: field.key
        };
        session.estado = "EDITING_NEW_VALUE";
        await this.save(session);
        const current = String(session.datos_responsiva[field.key] ?? "");
        await twilioClient.sendText(session.telefono_usuario, messages.editing(field.i, field.label, current));
    }
    async handleEditing(session, text) {
        const index = session.edicion_pendiente.campo_indice;
        const key = session.edicion_pendiente.campo_clave;
        if (!index || !key) {
            session.estado = "REVIEW_CONFIRMATION";
            await this.save(session);
            await twilioClient.sendText(session.telefono_usuario, reviewPrompt(session));
            return;
        }
        const result = this.validateAndSetField(session, key, text);
        if (!result.ok) {
            await twilioClient.sendText(session.telefono_usuario, result.message);
            return;
        }
        session.edicion_pendiente = { campo_indice: null, campo_clave: null };
        session.estado = "REVIEW_CONFIRMATION";
        await this.save(session);
        await twilioClient.sendText(session.telefono_usuario, `${messages.edited(index, fieldLabel(key))}\n\n${reviewPrompt(session)}`);
    }
    validateAndSetField(session, key, text) {
        const d = session.datos_responsiva;
        const value = text.trim();
        if (key === "Monto") {
            const raw = value.replace(/\s/g, "");
            if (!/^\d+$/.test(raw)) {
                return { ok: false, message: messages.invalidPrice(config.MIN_AMOUNT, config.MAX_AMOUNT) };
            }
            const n = Number(raw);
            if (!Number.isSafeInteger(n) || n < config.MIN_AMOUNT || n > config.MAX_AMOUNT) {
                return { ok: false, message: messages.invalidPrice(config.MIN_AMOUNT, config.MAX_AMOUNT) };
            }
            d.Monto = n;
            d.Monto_letra = moneyToWords(n);
            return { ok: true };
        }
        if (key === "saldo") {
            const t = value.toUpperCase();
            if (["0", "NO", "SIN SALDO", "SIN SALDO PENDIENTE"].includes(t)) {
                d.saldo = "SIN SALDO PENDITE";
                return { ok: true };
            }
            const raw = value.replace(/\s/g, "");
            if (!/^\d+$/.test(raw))
                return { ok: false, message: messages.invalidBalance };
            const n = Number(raw);
            if (!Number.isSafeInteger(n) || n <= 0 || n >= d.Monto) {
                return { ok: false, message: messages.invalidBalance };
            }
            d.saldo = `SALDO PENDIENTE DE $${formatMx(n)} MXN (${moneyToWords(n)} 00/100 M.N.)`;
            return { ok: true };
        }
        if (key === "cambio_propietario") {
            if (!/^\d+$/.test(value))
                return { ok: false, message: messages.invalidEdit(fieldLabel(key)) };
            const n = Number(value);
            if (!Number.isInteger(n) || n < 1 || n > 365) {
                return { ok: false, message: messages.invalidEdit(fieldLabel(key)) };
            }
            d.cambio_propietario = n;
            return { ok: true };
        }
        if (key === "Hora") {
            if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
                return { ok: false, message: messages.invalidEdit(fieldLabel(key)) };
            }
            d.Hora = value;
            return { ok: true };
        }
        if (key === "fecha") {
            if (!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/[0-9]{4}$/.test(value)) {
                return { ok: false, message: messages.invalidEdit(fieldLabel(key)) };
            }
            d.fecha = value;
            return { ok: true };
        }
        if (key === "pago") {
            const t = value.toUpperCase();
            if (!["EFECTIVO", "TRANSFERENCIA", "AUTO A CUENTA"].includes(t)) {
                return { ok: false, message: messages.invalidPayment };
            }
            d.pago = t;
            return { ok: true };
        }
        if (value.length < 1) {
            return { ok: false, message: messages.invalidEdit(fieldLabel(key)) };
        }
        d[key] = value;
        return { ok: true };
    }
    async requireMedia(input, allowed, what) {
        if (!input.NumMedia || Number(input.NumMedia) < 1 || !input.MediaUrl0) {
            await twilioClient.sendText(normalizePhone(input.From), messages.invalidMedia(what));
            return null;
        }
        if (input.MediaContentType0 && !allowed.includes(input.MediaContentType0)) {
            await twilioClient.sendText(normalizePhone(input.From), messages.invalidMedia(what));
            return null;
        }
        return twilioClient.downloadMedia(input.MediaUrl0);
    }
    mexicoDateParts(date) {
        const fecha = new Intl.DateTimeFormat("es-MX", {
            timeZone: "America/Mexico_City",
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }).format(date);
        const hora = new Intl.DateTimeFormat("es-MX", {
            timeZone: "America/Mexico_City",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }).format(date);
        return { fecha, hora };
    }
    async save(session) {
        const saved = await this.storage.saveSession(session);
        session.archivos.json_file_id = saved.json_file_id;
        session.ultimo_message_sid = session.ultimo_message_sid;
    }
    async addError(session, provider, mensaje, codigo) {
        session.errores.push({
            timestamp: new Date().toISOString(),
            provider,
            codigo,
            mensaje: mensaje.slice(0, 500)
        });
    }
}
