import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";
import type { Session } from "../types.js";
import type { SavedPdf, StorageAdapter } from "./StorageAdapter.js";

export class S3Storage implements StorageAdapter {
  provider = "s3" as const;
  private client = new S3Client({ region: config.AWS_REGION });
  private bucket = config.S3_BUCKET!;

  private keySession(folio: string) {
    return `sessions/${folio}.json`;
  }

  private keyPhone(phone: string) {
    return `phones/${phone}.json`;
  }

  private keyPdf(folio: string) {
    return `pdfs/${folio}.pdf`;
  }

  async saveSession(session: Session): Promise<{ json_file_id: string }> {
    const key = this.keySession(session.folio);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: JSON.stringify(session),
        ContentType: "application/json"
      })
    );
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.keyPhone(session.telefono_usuario),
        Body: JSON.stringify({ folio: session.folio }),
        ContentType: "application/json"
      })
    );
    return { json_file_id: key };
  }

  async getSession(folio: string): Promise<Session | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: this.keySession(folio) })
      );
      const raw = await res.Body!.transformToString();
      return JSON.parse(raw) as Session;
    } catch (err: unknown) {
      if ((err as { name?: string }).name === "NoSuchKey") return null;
      throw err;
    }
  }

  async findActiveSessionByPhone(phone: string): Promise<Session | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: this.keyPhone(phone) })
      );
      const pointer = JSON.parse(await res.Body!.transformToString()) as { folio: string };
      const session = await this.getSession(pointer.folio);
      if (!session) return null;
      if (session.estado === "COMPLETED" || session.estado === "EXPIRED") return null;
      return session;
    } catch (err: unknown) {
      if ((err as { name?: string }).name === "NoSuchKey") return null;
      throw err;
    }
  }

  async deleteSession(session: Session): Promise<void> {
    await Promise.all([
      this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: this.keySession(session.folio) })
      ),
      this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: this.keyPhone(session.telefono_usuario)
        })
      )
    ]);
  }

  async savePdf(folio: string, buffer: Buffer): Promise<SavedPdf> {
    const key = this.keyPdf(folio);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: "application/pdf"
      })
    );
    const url = await getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: 60 * 60 * 24 }
    );
    return { pdf_file_id: key, url };
  }

  async deletePdf(session: Session): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: this.keyPdf(session.folio) })
    );
  }

  async listExpired(now: Date): Promise<Session[]> {
    const list = await this.client.send(
      new ListObjectsV2Command({ Bucket: this.bucket, Prefix: "sessions/" })
    );
    const expired: Session[] = [];
    for (const obj of list.Contents ?? []) {
      if (!obj.Key?.endsWith(".json")) continue;
      try {
        const res = await this.client.send(
          new GetObjectCommand({ Bucket: this.bucket, Key: obj.Key })
        );
        const s = JSON.parse(await res.Body!.transformToString()) as Session;
        if (new Date(s.expira_en).getTime() <= now.getTime()) expired.push(s);
      } catch {
        // ignorar
      }
    }
    return expired;
  }
}