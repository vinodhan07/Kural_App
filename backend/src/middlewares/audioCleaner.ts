import fs from "fs/promises";
import path from "path";

/**
 * Safely deletes a file from disk without throwing uncaught exceptions.
 * Ensures audio files uploaded by mobile are never leaked or left on disk.
 */
export async function safeDeleteFile(filePath?: string): Promise<void> {
  if (!filePath) return;
  try {
    const resolved = path.resolve(filePath);
    await fs.unlink(resolved);
  } catch (err: unknown) {
    // If the file already doesn't exist, ignore. Otherwise log warning.
    const nodeErr = err as { code?: string };
    if (nodeErr.code !== "ENOENT") {
      console.warn(`⚠️ [AudioCleaner] Failed to clean up file at ${filePath}:`, err);
    }
  }
}
