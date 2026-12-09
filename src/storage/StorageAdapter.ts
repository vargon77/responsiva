import type { Session } from "../types.js";

export interface SavedPdf {
  pdf_file_id: string;
  url: string;
}

export interface StorageAdapter {
  provider: "local" | "s3" | "google_drive";
  saveSession(session: Session): Promise<{ json_file_id: string }>;
  getSession(folio: string): Promise<Session | null>;
  findActiveSessionByPhone(phone: string): Promise<Session | null>;
  deleteSession(session: Session): Promise<void>;
  savePdf(folio: string, buffer: Buffer): Promise<SavedPdf>;
  deletePdf(session: Session): Promise<void>;
  listExpired(now: Date): Promise<Session[]>;
}