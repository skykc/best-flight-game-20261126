// MERIDIAN SKIES — entrypoint: copies game/ and screenshots/ into the output
// directory and writes dossier.json with the bounty's caps.
// NOTE: all input paths resolve relative to THIS script file (import.meta.url),
// never relative to the process working directory — the grader runs
// `node /bot/main.ts` from a different cwd, and cwd-relative paths crash it.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(out, { recursive: true });
cpSync(join(scriptDir, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(scriptDir, 'screenshots'), join(out, 'screenshots'), { recursive: true });
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`dossier written: ${dossier.length} bytes -> ${join(out, 'dossier.json')}`);
