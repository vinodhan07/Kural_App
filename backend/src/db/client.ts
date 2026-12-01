import fs from "fs";
import path from "path";
import { createClient, type Client } from "@libsql/client";
import { env } from "../config/env.js";

let clientInstance: Client | null = null;

function ensureLocalDbDir(url: string): void {
  if (url.startsWith("file:") && url !== "file::memory:") {
    const filePath = url.replace(/^file:/, "");
    const dir = path.dirname(path.resolve(filePath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function getDb(): Client {
  if (!clientInstance) {
    ensureLocalDbDir(env.DATABASE_URL);
    clientInstance = createClient({
      url: env.DATABASE_URL,
      authToken: env.DATABASE_AUTH_TOKEN,
    });
  }
  return clientInstance;
}

export async function checkDbReady(): Promise<boolean> {
  try {
    const db = getDb();
    await db.execute("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
