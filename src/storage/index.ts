import { config } from "../config.js";
import type { StorageAdapter } from "./StorageAdapter.js";
import { LocalStorage } from "./LocalStorage.js";
import { S3Storage } from "./S3Storage.js";
import { DriveStorage } from "./DriveStorage.js";

export function createStorage(): StorageAdapter {
  switch (config.STORAGE_PROVIDER) {
    case "s3":
      return new S3Storage();
    case "google_drive":
      return new DriveStorage();
    default:
      return new LocalStorage();
  }
}