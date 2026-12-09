import "dotenv/config";
import { z } from "zod";

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().default(3000),
    PUBLIC_BASE_URL: z.string().url(),

    TWILIO_ACCOUNT_SID: z.string().min(1),
    TWILIO_AUTH_TOKEN: z.string().min(1),
    TWILIO_WHATSAPP_FROM: z.string().startsWith("whatsapp:"),
    SKIP_TWILIO_SIGNATURE: z
      .string()
      .default("false")
      .transform((v) => v === "true"),

    MINDEE_API_KEY: z.string().min(1),
    MINDEE_INE_ENDPOINT: z.string().url(),
    MINDEE_OCRA_ENDPOINT: z.string().url(),

    STORAGE_PROVIDER: z.enum(["local", "s3", "google_drive"]).default("local"),
    LOCAL_STORAGE_DIR: z.string().default("./data"),

    AWS_REGION: z.string().default("us-east-1"),
    S3_BUCKET: z.string().optional(),
    DYNAMO_TABLE: z.string().optional(),

    GOOGLE_DRIVE_FOLDER_ID: z.string().optional(),
    GOOGLE_SERVICE_ACCOUNT_JSON: z.string().optional(),

    MIN_AMOUNT: z.coerce.number().int().default(1000),
    MAX_AMOUNT: z.coerce.number().int().default(100000000),
    SESSION_TTL_HOURS: z.coerce.number().int().default(24),
    DEFAULT_CIUDAD_ESTADO: z.string().default("Toluca, Estado de México"),
    DEFAULT_CAMBIO_PROPIETARIO: z.coerce.number().int().default(30)
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_PROVIDER === "s3" && !env.S3_BUCKET) {
      ctx.addIssue({ code: "custom", message: "S3_BUCKET requerido para STORAGE_PROVIDER=s3" });
    }
    if (env.STORAGE_PROVIDER === "google_drive") {
      if (!env.GOOGLE_DRIVE_FOLDER_ID) {
        ctx.addIssue({ code: "custom", message: "GOOGLE_DRIVE_FOLDER_ID requerido" });
      }
      if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) {
        ctx.addIssue({ code: "custom", message: "GOOGLE_SERVICE_ACCOUNT_JSON requerido" });
      }
    }
  });

export const config = EnvSchema.parse(process.env);
export type Config = typeof config;