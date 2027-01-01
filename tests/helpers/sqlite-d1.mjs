// Real SQLite with the real migrations, wrapped in the D1 calls the cloud's store (src/state-store.js) uses.
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function sqliteD1() {
  const raw = new DatabaseSync(":memory:");
  const dir = new URL("../../migrations/", import.meta.url);
  for (const name of fs.readdirSync(dir).filter(n => n.endsWith(".sql")).sort()) raw.exec(fs.readFileSync(new URL(name, dir), "utf8"));
  return {
    raw,
    prepare(sql) {
      const statement = raw.prepare(sql);
      return { bind: (...args) => ({
        first: async () => statement.get(...args) ?? null,
        run: async () => ({ success: true, meta: { changes: statement.run(...args).changes } }),
      }) };
    },
  };
}
