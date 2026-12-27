import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import { getAppSettings } from "./settingsStorage";

const RECORDINGS_DIRECTORY_NAME = "recordings";

let recordingsDir: Directory | null = null;

function getRecordingsDirectory(): Directory {
  if (!recordingsDir) {
    recordingsDir = new Directory(Paths.document, RECORDINGS_DIRECTORY_NAME);
    if (!recordingsDir.exists) {
      recordingsDir.create({ idempotent: true });
    }
  }
  return recordingsDir;
}

/**
 * Persists an audio recording from temporary cache to permanent app storage.
 * @param temporaryUri The temporary URI produced by the audio recorder.
 * @returns The permanent file URI, or null if persistence fails.
 */
export async function persistAudioFile(temporaryUri: string): Promise<string | null> {
  if (!temporaryUri) {
    return null;
  }
  if (Platform.OS === "web") {
    return temporaryUri;
  }

  // "Never store" covers the recording as well as the text
  if ((await getAppSettings()).localStoragePolicy === "never") {
    return null;
  }

  try {
    const sourceFile = new File(temporaryUri);
    if (!sourceFile.exists) {
      console.warn("Source audio file does not exist at:", temporaryUri);
      return null;
    }

    const dir = getRecordingsDirectory();
    const timestamp = Date.now();
    const uniqueSuffix = Math.random().toString(36).substring(2, 8);
    const destinationFilename = `rec_${timestamp}_${uniqueSuffix}.m4a`;
    const destinationFile = new File(dir, destinationFilename);

    await sourceFile.copy(destinationFile);
    return destinationFile.uri;
  } catch (error) {
    console.error("Failed to persist audio file:", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Safely removes a persisted audio recording file from device storage.
 * @param audioUri URI of the file to delete.
 */
export async function deleteAudioFile(audioUri: string | null | undefined): Promise<void> {
  if (!audioUri || Platform.OS === "web") {
    return;
  }

  try {
    const file = new File(audioUri);
    if (file.exists) {
      file.delete();
    }
  } catch (error) {
    console.warn("Failed to delete audio file:", error instanceof Error ? error.message : error);
  }
}
