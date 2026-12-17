// Session store shared by the CLI and the page, so a run started in one can be
// inspected and verified with the other. One JSON file per session.
import fs from "node:fs";
import path from "node:path";

export const STORE_DIR = process.env.SETTLEMENT_DIR ?? new URL("../data/settlement/", import.meta.url).pathname;

export function sessionPath(id) {
  // Ids are generated locally, but they are also typed in URLs and on the
  // command line, so reject anything that could leave the store directory.
  if (!/^[a-z0-9-]{6,64}$/i.test(String(id ?? ""))) throw new Error(`bad session id: ${id}`);
  return path.join(STORE_DIR, `${id}.json`);
}

export function loadSession(id) {
  const file = sessionPath(id);
  if (!fs.existsSync(file)) throw new Error(`no settlement session ${id}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function saveSession(session) {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  fs.writeFileSync(sessionPath(session.id), `${JSON.stringify(session, null, 2)}\n`);
  return session;
}

export function newId() {
  return `st${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function listSessions() {
  if (!fs.existsSync(STORE_DIR)) return [];
  return fs
    .readdirSync(STORE_DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(STORE_DIR, name), "utf8"));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
