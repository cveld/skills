import path from "node:path";
import { fileURLToPath } from "node:url";

export const BASE_URL = "https://feedback.azure.com";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Persistent Chromium profile so a Microsoft sign-in survives between runs.
export const PROFILE_DIR = path.join(projectRoot, ".auth", "chromium-profile");

// The on-disk profile does NOT persist session cookies (the Entra ESTSAUTH token
// and the Power Pages portal auth cookie are session-scoped). `login` exports the
// live cookies here and `launchContext` re-injects them so sign-in survives runs.
export const STATE_FILE = path.join(projectRoot, ".auth", "storage-state.json");

export const forumUrl = (forumId: string) => `${BASE_URL}/d365community/forum/${forumId}`;
export const searchUrl = (forumId: string, query: string) =>
  `${BASE_URL}/d365community/search/${forumId}?q=${encodeURIComponent(query)}`;
export const ideaUrl = (ideaId: string) =>
  ideaId.startsWith("http") ? ideaId : `${BASE_URL}/d365community/idea/${ideaId}`;
