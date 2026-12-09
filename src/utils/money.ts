const UNITS = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
const SPECIAL = [
  "DIEZ",
  "ONCE",
  "DOCE",
  "TRECE",
  "CATORCE",
  "QUINCE",
  "DIECISÉIS",
  "DIECISIETE",
  "DIECIOCHO",
  "DIECINUEVE"
];
const TWENTIES = [
  "VEINTE",
  "VEINTIÚN",
  "VEINTIDÓS",
  "VEINTITRÉS",
  "VEINTICUATRO",
  "VEINTICINCO",
  "VEINTISÉIS",
  "VEINTISIETE",
  "VEINTIOCHO",
  "VEINTINUEVE"
];
const TENS = ["", "", "VEINTE", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const HUNDREDS = [
  "",
  "CIENTO",
  "DOSCIENTOS",
  "TRESCIENTOS",
  "CUATROCIENTOS",
  "QUINIENTOS",
  "SEISCIENTOS",
  "SETECIENTOS",
  "OCHOCIENTOS",
  "NOVECIENTOS"
];

function under100(n: number): string {
  if (n < 10) return UNITS[n]!;
  if (n < 20) return SPECIAL[n - 10]!;
  if (n < 30) return TWENTIES[n - 20]!;
  const t = Math.floor(n / 10);
  const u = n % 10;
  return `${TENS[t]}${u ? ` Y ${UNITS[u]}` : ""}`;
}

function under1000(n: number): string {
  if (n === 100) return "CIEN";
  const h = Math.floor(n / 100);
  const r = n % 100;
  return `${HUNDREDS[h]}${r ? ` ${under100(r)}` : ""}`.trim();
}

function under1e6(n: number): string {
  if (n < 1000) return under1000(n);
  const thousands = Math.floor(n / 1000);
  const rem = n % 1000;
  const prefix =
    thousands === 1
      ? "MIL"
      : `${under1000(thousands).replace(/UNO$/, "UN")} MIL`;
  return `${prefix}${rem ? ` ${under1000(rem)}` : ""}`;
}

export function numberToWords(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("Monto inválido");
  if (n === 0) return "CERO";
  if (n < 1_000_000) return under1e6(n);

  const millions = Math.floor(n / 1_000_000);
  const rem = n % 1_000_000;
  const prefix =
    millions === 1
      ? "UN MILLÓN"
      : `${under1000(millions).replace(/UNO$/, "UN")} MILLONES`;
  return `${prefix}${rem ? ` ${under1e6(rem)}` : ""}`;
}

export function moneyToWords(amount: number): string {
  if (amount === 1) return "UN PESO";
  return `${numberToWords(amount)} DE PESOS`;
}

export function formatMx(amount: number): string {
  return new Intl.NumberFormat("es-MX").format(amount);
}