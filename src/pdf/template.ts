import type { Session } from "../types.js";
import { escapeHtml } from "../utils/text.js";
import { formatMx } from "../utils/money.js";

export function renderResponsivaHtml(s: Session): string {
  const d = s.datos_responsiva;
  const e = (v: unknown) => escapeHtml(String(v ?? ""));
  const monto = formatMx(Number(d.Monto));

  return `<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="UTF-8"/>
<title>Carta Responsiva de Compraventa de Vehículo</title>
<style>
@page{size:letter portrait;margin:20mm 20mm 22mm 20mm}
*{box-sizing:border-box}
body{margin:0;padding:0;font-family:"Liberation Sans","DejaVu Sans",Arial,Helvetica,sans-serif;font-size:10.5pt;line-height:1.5;color:#111827;background:#fff}
.header{text-align:center;border-bottom:2px solid #111827;padding-bottom:10px;margin-bottom:16px}
.header h1{margin:0;font-size:13.5pt;font-weight:700;letter-spacing:.4px;text-transform:uppercase}
.meta-bar{margin-top:6px;font-size:8.5pt;color:#4b5563}
p{margin:0 0 11px 0;text-align:justify}
.clause-title{font-weight:700;text-transform:uppercase}
.vehicle-box{border:1px solid #d1d5db;background:#f9fafb;border-radius:4px;padding:10px 14px;margin:8px 0 14px 0;page-break-inside:avoid}
.vehicle-list{list-style:none;margin:0;padding:0}
.vehicle-list li{margin-bottom:5px;font-size:10pt}
.field-label{font-weight:600;color:#1f2937}
.delivery-detail{font-weight:600}
.signatures{width:100%;margin-top:38px;page-break-inside:avoid}
.signature-row{width:100%;display:table;table-layout:fixed}
.signature-col{display:table-cell;width:50%;padding:0 14px;text-align:center;vertical-align:bottom}
.signature-line{border-top:1px solid #111827;padding-top:6px;margin-top:44px;font-weight:700;font-size:10pt}
.signature-sub{font-size:8.5pt;color:#4b5563;margin-top:2px}
</style>
</head>
<body>
<main class="document">
<header class="header">
<h1>Carta Responsiva de Compraventa de Vehículo</h1>
<div class="meta-bar">Folio: ${e(s.folio)}</div>
</header>

<p>En la ciudad de <span class="field-label">${e(d.Ciudad_Estado)}</span>, siendo las <span class="field-label">${e(d.Hora)}</span> horas del día <span class="field-label">${e(d.fecha)}</span>, comparecen por una parte <span class="field-label">${e(d.nombre_vendedor)}</span>, a quien en lo sucesivo se le denominará "EL VENDEDOR", identificándose con <span class="field-label">${e(d.INE_vendedor)}</span> número <span class="field-label">${e(d.vendedor_folio_ine)}</span> y con domicilio en <span class="field-label">${e(d.direccion_vendedor)}</span>; y por otra parte <span class="field-label">${e(d.nombre_comprador)}</span>, a quien en lo sucesivo se le denominará "EL COMPRADOR", identificándose con <span class="field-label">${e(d.INE_comprador)}</span> número <span class="field-label">${e(d.comprador_folio_ine)}</span> y con domicilio en <span class="field-label">${e(d.direccion_comprador)}</span>.</p>

<p><span class="clause-title">PRIMERA (VEHÍCULO).</span> "EL VENDEDOR" vende y entrega a "EL COMPRADOR" el vehículo con las siguientes características:</p>

<section class="vehicle-box">
<ul class="vehicle-list">
<li><span class="field-label">- Marca / Submarca / Modelo (Año):</span> ${e(d.marca)}/ ${e(d.submarca)}/ ${e(d.modelo)}</li>
<li><span class="field-label">- Color:</span> ${e(d.Color)} | <span class="field-label">Kilometraje:</span> ${e(d.Km)}</li>
<li><span class="field-label">- Número de serie (NIV / VIN):</span> ${e(d.numero_serie)}</li>
<li><span class="field-label">- Número de motor:</span> ${e(d.motor)}</li>
<li><span class="field-label">- Placas:</span> ${e(d.placas)} ${e(d.entidad)}</li>
<li><span class="field-label">- Factura / Documento de origen:</span> ${e(d.factura)}</li>
</ul>
</section>

<p><span class="clause-title">SEGUNDA (PRECIO Y PAGO).</span> El precio acordado es de <span class="field-label">$${e(monto)} MXN</span> (<span class="field-label">${e(d.Monto_letra)}</span> pesos 00/100 M.N.), pagados mediante <span class="field-label">${e(d.pago)}</span>, quedando <span class="field-label">${e(d.saldo)}</span>.</p>

<p><span class="clause-title">TERCERA (ENTREGA Y RESPONSABILIDADES).</span> A partir de la <span class="field-label">${e(d.fecha)}</span> y <span class="field-label">${e(d.Hora)}</span> señaladas en este documento, "EL COMPRADOR" recibe el vehículo en el estado físico y mecánico en que se encuentra, junto con llaves,<span class="delivery-detail">${e(d.llaves)}</span> factura endosada,<span class="delivery-detail">${e(d.documentos)}</span> tarjeta de circulación <span class="delivery-detail">${e(d.tarjeta)}</span>, pagos de tenencia/refrendo,<span class="delivery-detail">${e(d.tenencias)}</span> verificación,<span class="delivery-detail">${e(d.verificacion)}</span> y asume toda responsabilidad civil, penal, laboral, administrativa y de tránsito (multas, fotomultas, corralón o accidentes) que ocurra con posterioridad a la entrega. "EL VENDEDOR" responde por los hechos o adeudos anteriores a dicha hora.</p>

<p><span class="clause-title">CUARTA (CAMBIO DE PROPIETARIO).</span> "EL COMPRADOR" se compromete a realizar el trámite de cambio de propietario ante la autoridad correspondiente en un plazo máximo de <span class="field-label">${e(d.cambio_propietario)}</span> días naturales.</p>

<p>Leído que fue el presente documento, lo firman de conformidad las partes y testigos presentes.</p>

<section class="signatures">
<div class="signature-row">
<div class="signature-col">
<div class="signature-line">EL VENDEDOR: ${e(d.nombre_vendedor)}</div>
<div class="signature-sub">Nombre y firma</div>
</div>
<div class="signature-col">
<div class="signature-line">EL COMPRADOR: ${e(d.nombre_comprador)}</div>
<div class="signature-sub">Nombre y firma</div>
</div>
</div>
</section>
</main>
</body>
</html>`;
}