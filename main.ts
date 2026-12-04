// Starlight Surveyor — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library, no network request).
// This program copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files in all, or a path under game/ over
// 1000 bytes: game/ counts beside /output's own 1000-entry cap, its screenshots/ and
// dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every file under `dir`, as paths relative to it, with sizes — for the refusal report. */
function walkTree(dir: string): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const abs = rel === '' ? dir : join(dir, rel);
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) found.push({ path, bytes: lstatSync(join(dir, path)).size });
      else found.push({ path, bytes: -1 });
    }
  }
  return found;
}

/** Plain-language reasons buildDossier would refuse this entry, one line each. */
function refusalLines(): string[] {
  const lines: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(out, 'game');
  const game = walkTree(gameDir);
  if (game.length > caps.game_max_files) lines.push(`dossier cap: game/ has ${n(game.length)} files (max ${n(caps.game_max_files)})`);
  const gameBytes = game.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
  if (gameBytes > caps.game_max_bytes) lines.push(`dossier cap: game/'s files come to ${n(gameBytes)} bytes (max ${n(caps.game_max_bytes)})`);
  for (const f of game) {
    if (f.bytes === -1) lines.push(`dossier: game/${f.path} is a symbolic link or special file`);
    if (Buffer.byteLength(f.path) > caps.game_path_max_bytes) lines.push(`dossier cap: game/${f.path} is a path over ${n(caps.game_path_max_bytes)} bytes`);
  }
  const index = game.find((f) => f.path === 'index.html');
  if (!index) lines.push('dossier: game/index.html is missing');
  else if (index.bytes > 1048576) lines.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max 1,048,576)`);
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) lines.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) lines.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max 262,144)`);
    }
  }
  return lines;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // A one-line receipt on stdout, so a local run shows the hand-in landed.
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  const gameFiles = walkTree(join(out, 'game')).length;
  const shotCount = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`main.ts: wrote dossier.json (${dossierBytes.toLocaleString('en-US')} bytes) for ${gameFiles} game files and ${shotCount} screenshots.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = refusalLines();
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}
