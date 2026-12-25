import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import coverage from 'istanbul-lib-coverage';
import instrument from 'istanbul-lib-instrument';

export const coverageVariable = '__freshmeatProductCoverage';
export const sourceRoots = {
  backend: fileURLToPath(new URL('../backend/src/', import.meta.url)),
  frontend: fileURLToPath(new URL('../frontend/src/', import.meta.url)),
};

export function instrumentSource(source, filename) {
  const instrumenter = instrument.createInstrumenter({
    esModules: true, parserPlugins: ['jsx'], coverageVariable,
    coverageGlobalScope: 'globalThis', coverageGlobalScopeFunc: false,
  });
  const code = instrumenter.instrumentSync(source, filename);
  return { code, initial: instrumenter.lastFileCoverage() };
}

export async function sourceFiles(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && /\.(?:[cm]?js|jsx)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name)).sort();
}

export async function reportLayer(layer, directory, observed) {
  const map = coverage.createCoverageMap();
  // Include source files that never loaded in a test, not just files with recorded execution.
  for (const file of await sourceFiles(sourceRoots[layer])) {
    map.addFileCoverage(instrumentSource(await readFile(file, 'utf8'), file).initial);
  }
  map.merge(observed);
  const summary = map.getCoverageSummary().toJSON();
  await writeFile(join(directory, `${layer}.json`), `${JSON.stringify(map.toJSON())}\n`);
  await writeFile(join(directory, `${layer}-summary.json`), `${JSON.stringify(summary, null, 2)}\n`);
  return summary;
}
