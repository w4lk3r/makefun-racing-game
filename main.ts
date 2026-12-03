import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

// Gate budgets: source summary bytes, image count and bytes per image,
// then game tree entries, total file bytes and UTF-8 bytes per relative path.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000,
};

function handIn(out: string) {
  const source = fileURLToPath(new URL(".", import.meta.url));
  const shots = join(source, "screenshots");
  const count = existsSync(shots) ? readdirSync(shots, { withFileTypes: true })
    .filter(entry => entry.isFile() && !entry.name.startsWith(".")).length : 0;
  if (count < 3) throw new DossierError(`screenshots/ contains ${count} images; capture at least three race views before hand-in.`);

  mkdirSync(out, { recursive: true });
  for (const folder of ["game", "screenshots"]) {
    cpSync(join(source, folder), join(out, folder), { recursive: true, verbatimSymlinks: true });
  }
  const bytes = buildDossier(out, caps);
  const pending = join(out, ".dossier.pending");
  writeFileSync(pending, bytes);
  renameSync(pending, join(out, "dossier.json"));
  console.log("Wrote dossier.json");
}

try {
  handIn(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const cap = error.limit ? ` (${error.limit})` : "";
  console.error(`Golden Apex hand-in refused${cap}: ${error.message}`);
  process.exitCode = 1;
}
