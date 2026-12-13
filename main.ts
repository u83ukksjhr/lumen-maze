import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(name: string): void {
  cpSync(join(projectRoot, name), join(outputRoot, name), { recursive: true });
}

mkdirSync(outputRoot, { recursive: true });
copyEntry('game');
mkdirSync(join(outputRoot, 'screenshots'), { recursive: true });
copyEntry('screenshots');

try {
  writeFileSync(join(outputRoot, 'dossier.json'), buildDossier(outputRoot, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
