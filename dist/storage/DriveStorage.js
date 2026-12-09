import { Readable } from "node:stream";
import { google } from "googleapis";
import { config } from "../config.js";
export class DriveStorage {
    provider = "google_drive";
    folderId = config.GOOGLE_DRIVE_FOLDER_ID;
    drive;
    constructor() {
        const credentials = JSON.parse(config.GOOGLE_SERVICE_ACCOUNT_JSON);
        const auth = new google.auth.GoogleAuth({
            credentials,
            scopes: ["https://www.googleapis.com/auth/drive"]
        });
        this.drive = google.drive({ version: "v3", auth });
    }
    async findFileByName(name) {
        const safe = name.replace(/'/g, "\\'");
        const res = await this.drive.files.list({
            q: `name = '${safe}' and '${this.folderId}' in parents and trashed = false`,
            fields: "files(id,name,webContentLink)",
            pageSize: 1
        });
        return res.data.files?.[0]?.id ?? null;
    }
    async downloadFile(fileId) {
        const res = await this.drive.files.get({ fileId, alt: "media" }, { responseType: "stream" });
        const stream = res.data;
        const chunks = [];
        for await (const chunk of stream)
            chunks.push(Buffer.from(chunk));
        return Buffer.concat(chunks);
    }
    async saveSession(session) {
        const name = `${session.folio}.json`;
        const existing = await this.findFileByName(name);
        const media = { mimeType: "application/json", body: JSON.stringify(session) };
        if (existing) {
            await this.drive.files.update({ fileId: existing, media });
            return { json_file_id: existing };
        }
        const created = await this.drive.files.create({
            requestBody: { name, parents: [this.folderId] },
            media,
            fields: "id"
        });
        return { json_file_id: created.data.id };
    }
    async getSession(folio) {
        const id = await this.findFileByName(`${folio}.json`);
        if (!id)
            return null;
        return JSON.parse((await this.downloadFile(id)).toString("utf8"));
    }
    async findActiveSessionByPhone(phone) {
        const res = await this.drive.files.list({
            q: `name contains '${phone}_' and '${this.folderId}' in parents and trashed = false`,
            fields: "files(id,name)",
            pageSize: 50
        });
        const sessions = [];
        for (const f of res.data.files ?? []) {
            if (!f.id)
                continue;
            try {
                const s = JSON.parse((await this.downloadFile(f.id)).toString("utf8"));
                if (s.telefono_usuario === phone && s.estado !== "COMPLETED" && s.estado !== "EXPIRED") {
                    sessions.push(s);
                }
            }
            catch {
                // ignorar
            }
        }
        sessions.sort((a, b) => b.creado_en.localeCompare(a.creado_en));
        return sessions[0] ?? null;
    }
    async deleteSession(session) {
        const id = await this.findFileByName(`${session.folio}.json`);
        if (id)
            await this.drive.files.delete({ fileId: id });
    }
    async savePdf(folio, buffer) {
        const name = `${folio}.pdf`;
        const existing = await this.findFileByName(name);
        const media = { mimeType: "application/pdf", body: Readable.from(buffer) };
        let id = existing;
        if (id) {
            await this.drive.files.update({ fileId: id, media });
        }
        else {
            const created = await this.drive.files.create({
                requestBody: { name, parents: [this.folderId] },
                media,
                fields: "id"
            });
            id = created.data.id;
        }
        await this.drive.permissions.create({
            fileId: id,
            requestBody: { role: "reader", type: "anyone" }
        });
        const meta = await this.drive.files.get({
            fileId: id,
            fields: "id,webContentLink"
        });
        return {
            pdf_file_id: id,
            url: meta.data.webContentLink ??
                `https://drive.google.com/uc?id=${id}&export=download`
        };
    }
    async deletePdf(session) {
        const id = await this.findFileByName(`${session.folio}.pdf`);
        if (id)
            await this.drive.files.delete({ fileId: id });
    }
    async listExpired(now) {
        const res = await this.drive.files.list({
            q: `mimeType = 'application/json' and '${this.folderId}' in parents and trashed = false`,
            fields: "files(id,name)",
            pageSize: 1000
        });
        const expired = [];
        for (const f of res.data.files ?? []) {
            if (!f.id)
                continue;
            try {
                const s = JSON.parse((await this.downloadFile(f.id)).toString("utf8"));
                if (new Date(s.expira_en).getTime() <= now.getTime())
                    expired.push(s);
            }
            catch {
                // ignorar
            }
        }
        return expired;
    }
}
