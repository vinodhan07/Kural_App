import fs from "fs";
import path from "path";

const dbUrl = process.env.DATABASE_URL || "file:./backend/data/myvoice.db";
if (!dbUrl.startsWith("file:")) {
  console.log("Remote LibSQL/Turso URL detected — rely on provider automated PITR snapshots.");
  process.exit(0);
}

const sourcePath = path.resolve(dbUrl.replace(/^file:/, ""));
const backupDir = path.resolve("./backups");
fs.mkdirSync(backupDir, { recursive: true });

if (!fs.existsSync(sourcePath)) {
  console.log(`No local database file found at ${sourcePath}; skipping.`);
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const destPath = path.join(backupDir, `myvoice-${stamp}.db`);
fs.copyFileSync(sourcePath, destPath);
console.log(`Backup written to ${destPath}`);
