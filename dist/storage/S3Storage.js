import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";
export class S3Storage {
    provider = "s3";
    client = new S3Client({ region: config.AWS_REGION });
    bucket = config.S3_BUCKET;
    keySession(folio) {
        return `sessions/${folio}.json`;
    }
    keyPhone(phone) {
        return `phones/${phone}.json`;
    }
    keyPdf(folio) {
        return `pdfs/${folio}.pdf`;
    }
    async saveSession(session) {
        const key = this.keySession(session.folio);
        await this.client.send(new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: JSON.stringify(session),
            ContentType: "application/json"
        }));
        await this.client.send(new PutObjectCommand({
            Bucket: this.bucket,
            Key: this.keyPhone(session.telefono_usuario),
            Body: JSON.stringify({ folio: session.folio }),
            ContentType: "application/json"
        }));
        return { json_file_id: key };
    }
    async getSession(folio) {
        try {
            const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.keySession(folio) }));
            const raw = await res.Body.transformToString();
            return JSON.parse(raw);
        }
        catch (err) {
            if (err.name === "NoSuchKey")
                return null;
            throw err;
        }
    }
    async findActiveSessionByPhone(phone) {
        try {
            const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.keyPhone(phone) }));
            const pointer = JSON.parse(await res.Body.transformToString());
            const session = await this.getSession(pointer.folio);
            if (!session)
                return null;
            if (session.estado === "COMPLETED" || session.estado === "EXPIRED")
                return null;
            return session;
        }
        catch (err) {
            if (err.name === "NoSuchKey")
                return null;
            throw err;
        }
    }
    async deleteSession(session) {
        await Promise.all([
            this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.keySession(session.folio) })),
            this.client.send(new DeleteObjectCommand({
                Bucket: this.bucket,
                Key: this.keyPhone(session.telefono_usuario)
            }))
        ]);
    }
    async savePdf(folio, buffer) {
        const key = this.keyPdf(folio);
        await this.client.send(new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: buffer,
            ContentType: "application/pdf"
        }));
        const url = await getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: 60 * 60 * 24 });
        return { pdf_file_id: key, url };
    }
    async deletePdf(session) {
        await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.keyPdf(session.folio) }));
    }
    async listExpired(now) {
        const list = await this.client.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: "sessions/" }));
        const expired = [];
        for (const obj of list.Contents ?? []) {
            if (!obj.Key?.endsWith(".json"))
                continue;
            try {
                const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: obj.Key }));
                const s = JSON.parse(await res.Body.transformToString());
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
