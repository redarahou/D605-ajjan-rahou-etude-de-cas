// Génère src/app/version.genere.ts (non commité) : version du package, commit, branche et date de compilation.
// Lancé automatiquement avant « npm start » et « npm run build » (scripts prestart / prebuild).
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const git = (cmd) => { try { return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const info = {
  version: pkg.version,
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || git('rev-parse HEAD')).slice(0, 7),
  branche: process.env.VERCEL_GIT_COMMIT_REF || git('rev-parse --abbrev-ref HEAD'),
  date: new Date().toISOString(),
};
writeFileSync(new URL('../src/app/version.genere.ts', import.meta.url),
  `// Fichier généré par scripts/version.mjs : ne pas modifier.\nexport const VERSION_APP = ${JSON.stringify(info, null, 2)};\n`);
console.log(`Version ${info.version} (${info.commit || 'local'}, ${info.branche || '?'})`);
