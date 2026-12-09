import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import type { Session } from "../types.js";
import type { SavedPdf, StorageAdapter } from "./StorageAdapter.js";

export class LocalStorage implements StorageAdapter {
  provider = "local" as const;
  private base = path.resolve(config.LOCAL_STORAGE_DIR);
  private sessionsDir = path.join(this.base, "sessions");
  private pdfDir = path.join(this.base, "pdf");

  private async ensureDirs() {
    await fs.mkdir(this.sessionsDir, { recursive: true });
    await fs.mkdir(this.pdfDir, { recursive: true });
  }

  private sessionPath(folio: string) {
    return path.join(this.sessionsDir, `${folio}.json`);
  }

  async saveSession(session: Session): Promise<{ json_file_id: string }> {
    await this.ensureDirs();
    const file = this.sessionPath(session.folio);
    await fs.writeFile(file, JSON.stringify(session, null, 2), "utf8");
    return { json_file_id: file };
  }

  async getSession(folio: string): Promise<Session | null> {
    try {
      const raw = await fs.readFile(this.sessionPath(folio), "utf8");
      return JSON.parse(raw) as Session;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async findActiveSessionByPhone(phone: string): Promise<Session | null> {
    await this.ensureDirs();
    const files = await fs.readdir(this.sessionsDir);
    const sessions: Session[] = [];
    for (const file of files.filter((f) => f.endsWith(".json"))) {
      try {
        const raw = await fs.readFile(path.join(this.sessionsDir, file), "utf8");
        const s = JSON.parse(raw) as Session;
        if (s.telefono_usuario === phone && s.estado !== "COMPLETED" && s.estado !== "EXPIRED") {
          sessions.push(s);
        }
      } catch {
        // archivo corrupto: se ignora para no tumbar el flujo
      }
    }
    sessions.sort((a, b) => b.creado_en.localeCompare(a.creado_en));
    return sessions[0] ?? null;
  }

  async deleteSession(session: Session): Promise<void> {
    try {
      await fs.unlink(this.sessionPath(session.folio));
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }

  async savePdf(folio: string, buffer: Buffer): Promise<SavedPdf> {
    await this.ensureDirs();
    const file = path.join(this.pdfDir, `${folio}.pdf`);
    await fs.writeFile(file, buffer);
    return {
      pdf_file_id: file,
      url: `${config.PUBLIC_BASE_URL}/files/${encodeURIComponent(folio)}.pdf`
    };
  }

  async deletePdf(session: Session): Promise<void> {
    try {
      await fs.unlink(path.join(this.pdfDir, `${session.folio}.pdf`));
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }

  async listExpired(now: Date): Promise<Session[]> {
    await this.ensureDirs();
    const files = await fs.readdir(this.sessionsDir);
    const expired: Session[] = [];
    for (const file of files.filter((f) => f.endsWith(".json"))) {
      try {
        const raw = await fs.readFile(path.join(this.sessionsDir, file), "utf8");
        const s = JSON.parse(raw) as Session;
        if (new Date(s.expira_en).getTime() <= now.getTime()) expired.push(s);
      } catch {
        // ignorar corruptos
      }
    }
    return expired;
  }
}