export function normalizePhone(from: string): string {
  return from.replace(/\D/g, "");
}

export function normalizeText(input: string | undefined): string {
  return (input ?? "").replace(/\s+/g, " ").trim();
}

const START_KEYWORDS = new Set(["RESPONSIVA", "INICIAR", "INICIO", "HOLA", "NUEVO"]);

export function isStartKeyword(text: string): boolean {
  return START_KEYWORDS.has(normalizeText(text).toUpperCase());
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}