import puppeteer from "puppeteer";
import { renderResponsivaHtml } from "./template.js";
export async function renderPdf(session) {
    validateBeforePdf(session);
    const html = renderResponsivaHtml(session);
    if (html.includes("{{") || html.includes("}}")) {
        throw new Error("PDF bloqueado: marcadores residuales");
    }
    const browser = await puppeteer.launch({
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
        args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });
    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0" });
        const pdf = await page.pdf({
            format: "Letter",
            printBackground: true,
            margin: { top: "20mm", right: "20mm", bottom: "22mm", left: "20mm" }
        });
        return Buffer.from(pdf);
    }
    finally {
        await browser.close();
    }
}
function validateBeforePdf(s) {
    const d = s.datos_responsiva;
    const required = [
        "Ciudad_Estado",
        "Hora",
        "fecha",
        "nombre_vendedor",
        "vendedor_folio_ine",
        "direccion_vendedor",
        "nombre_comprador",
        "comprador_folio_ine",
        "direccion_comprador",
        "marca",
        "submarca",
        "modelo",
        "numero_serie",
        "placas",
        "factura",
        "pago",
        "saldo",
        "Monto_letra"
    ];
    for (const key of required) {
        if (!String(d[key] ?? "").trim()) {
            throw new Error(`PDF bloqueado: campo vacío ${String(key)}`);
        }
    }
    if (!Number.isInteger(d.Monto) || d.Monto < 1000 || d.Monto > 100000000) {
        throw new Error("PDF bloqueado: Monto inválido");
    }
    if (!Number.isInteger(d.cambio_propietario) || d.cambio_propietario < 1 || d.cambio_propietario > 365) {
        throw new Error("PDF bloqueado: cambio_propietario inválido");
    }
}
