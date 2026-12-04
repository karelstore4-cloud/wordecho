// WORDECHO's entry program (Node 22, standard library only).
//
// The game is the static site in game/ - index.html, style.css and ES modules,
// no build step and no network. This program hands it in: it copies game/ and
// screenshots/ into the output directory and writes dossier.json there using
// buildDossier from the vendored make.fun library, which stays byte for byte
// the kit's copy so the gate's rebuild matches.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('WORDECHO handed in: game/, screenshots/ and dossier.json are in', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('Dossier refused:', err.message, err.limit ? `(cap: ${err.limit})` : '');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
