// "Build" step of the PoC sample.
//
// It only (1) syntax-checks the app sources and (2) reports which version of every
// declared dependency is actually installed in node_modules. It never imports or
// executes the (intentionally vulnerable) dependencies.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = dirname(fileURLToPath(import.meta.url));
const variantDir = process.cwd();

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

for (const file of readdirSync(srcDir).filter((name) => name.endsWith('.mjs'))) {
  execFileSync(process.execPath, ['--check', join(srcDir, file)], { stdio: 'inherit' });
}

const manifest = readJson(join(variantDir, 'package.json'));
const declared = {
  ...Object.fromEntries(Object.entries(manifest.dependencies ?? {}).map(([n, v]) => [n, { v, kind: 'prod' }])),
  ...Object.fromEntries(Object.entries(manifest.devDependencies ?? {}).map(([n, v]) => [n, { v, kind: 'dev' }])),
};

console.log(`build: ${manifest.name}@${manifest.version} (${variantDir})`);
for (const [name, { v, kind }] of Object.entries(declared)) {
  const installed = readJson(join(variantDir, 'node_modules', name, 'package.json')).version;
  console.log(`  ${kind.padEnd(4)} ${name.padEnd(10)} declared=${v.padEnd(8)} installed=${installed}`);
}
