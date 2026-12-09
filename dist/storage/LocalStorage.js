import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
export class LocalStorage {
    provider = "local";
    base = path.resolve(config.LOCAL_STORAGE_DIR);
    sessionsDir = path.join(this.base, "sessions");
    pdfDir = path.join(this.base, "pdf");
    async ensureDirs() {
        await fs.mkdir(this.sessionsDir, { recursive: true });
        await fs.mkdir(this.pdfDir, { recursive: true });
    }
    sessionPath(folio) {
        return path.join(this.sessionsDir, `${folio}.json`);
    }
    async saveSession(session) {
        await this.ensureDirs();
        const file = this.sessionPath(session.folio);
        await fs.writeFile(file, JSON.stringify(session, null, 2), "utf8");
        return { json_file_id: file };
    }
    async getSession(folio) {
        try {
            const raw = await fs.readFile(this.sessionPath(folio), "utf8");
            return JSON.parse(raw);
        }
        catch (err) {
            if (err.code === "ENOENT")
                return null;
            throw err;
        }
    }
    async findActiveSessionByPhone(phone) {
        await this.ensureDirs();
        const files = await fs.readdir(this.sessionsDir);
        const sessions = [];
        for (const file of files.filter((f) => f.endsWith(".json"))) {
            try {
                const raw = await fs.readFile(path.join(this.sessionsDir, file), "utf8");
                const s = JSON.parse(raw);
                if (s.telefono_usuario === phone && s.estado !== "COMPLETED" && s.estado !== "EXPIRED") {
                    sessions.push(s);
                }
            }
            catch {
                // archivo corrupto: se ignora para no tumbar el flujo
            }
        }
        sessions.sort((a, b) => b.creado_en.localeCompare(a.creado_en));
        return sessions[0] ?? null;
    }
    async deleteSession(session) {
        try {
            await fs.unlink(this.sessionPath(session.folio));
        }
        catch (err) {
            if (err.code !== "ENOENT")
                throw err;
        }
    }
    async savePdf(folio, buffer) {
        await this.ensureDirs();
        const file = path.join(this.pdfDir, `${folio}.pdf`);
        await fs.writeFile(file, buffer);
        return {
            pdf_file_id: file,
            url: `${config.PUBLIC_BASE_URL}/files/${encodeURIComponent(folio)}.pdf`
        };
    }
    async deletePdf(session) {
        try {
            await fs.unlink(path.join(this.pdfDir, `${session.folio}.pdf`));
        }
        catch (err) {
            if (err.code !== "ENOENT")
                throw err;
        }
    }
    async listExpired(now) {
        await this.ensureDirs();
        const files = await fs.readdir(this.sessionsDir);
        const expired = [];
        for (const file of files.filter((f) => f.endsWith(".json"))) {
            try {
                const raw = await fs.readFile(path.join(this.sessionsDir, file), "utf8");
                const s = JSON.parse(raw);
                if (new Date(s.expira_en).getTime() <= now.getTime())
                    expired.push(s);
            }
            catch {
                // ignorar corruptos
            }
        }
        return expired;
    }
}
