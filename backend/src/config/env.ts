import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { z } from "zod";

// Check root workspace .env first, then local .env
const rootEnvPath = path.resolve(process.cwd(), "../.env");
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

const EnvSchema = z.object({
  PORT: z
    .string()
    .default("5000")
    .transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().default("file:./data/myvoice.db"),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_TRANSCRIPTION_MODEL: z.string().default("whisper-large-v3"),
  LLM_FAKE: z
    .string()
    .default("0")
    .transform((v) => v === "1" || v.toLowerCase() === "true"),
  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters")
    .default("dev-only-jwt-secret-change-in-production"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  CORS_ORIGIN: z.string().default("http://localhost:8081,http://localhost:19006,http://localhost:3000"),
  RATE_LIMIT_PER_MIN: z
    .string()
    .default("30")
    .transform((v) => parseInt(v, 10)),
  AUTH_RATE_LIMIT_PER_MIN: z
    .string()
    .default("30")
    .transform((v) => parseInt(v, 10)),
  GUEST_DAILY_LIMIT: z
    .string()
    .default("5")
    .transform((v) => parseInt(v, 10)),
  GUEST_IP_DAILY_LIMIT: z
    .string()
    .default("100")
    .transform((v) => parseInt(v, 10)),
  DAILY_FREE_QUOTA: z
    .string()
    .default("25")
    .transform((v) => parseInt(v, 10)),
  DAILY_PRO_QUOTA: z
    .string()
    .default("500")
    .transform((v) => parseInt(v, 10)),
  CACHE_TTL_SECONDS: z
    .string()
    .default("3600")
    .transform((v) => parseInt(v, 10)),
  MAINTENANCE_MODE: z.enum(["off", "read_only", "down"]).default("off"),
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z
    .string()
    .default("465")
    .transform((val) => parseInt(val, 10)),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:", parsed.error.format());
  process.exit(1);
}

if (parsed.data.NODE_ENV === "production") {
  if (!parsed.data.LLM_FAKE && !parsed.data.GROQ_API_KEY) {
    console.error("❌ GROQ_API_KEY is required in production when LLM_FAKE=0");
    process.exit(1);
  }
  if (parsed.data.JWT_SECRET === "dev-only-jwt-secret-change-in-production") {
    console.error("❌ JWT_SECRET must be explicitly set in production");
    process.exit(1);
  }
}

export const env = parsed.data;
