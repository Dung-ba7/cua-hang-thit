import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { coverageVariable, instrumentSource, sourceRoots } from './product-coverage.js';

const output = process.env.PRODUCT_COVERAGE_RAW_DIR;
if (!output) throw new Error('PRODUCT_COVERAGE_RAW_DIR is required for application instrumentation.');
const roots = Object.entries(sourceRoots).map(([layer, path]) => [layer, path, pathToFileURL(path).href]);

registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    if (!roots.some(([, , root]) => url.startsWith(root)) || !/\.[cm]?js$/.test(url)) return loaded;
    const source = typeof loaded.source === 'string' ? loaded.source : Buffer.from(loaded.source).toString('utf8');
    return { ...loaded, source: instrumentSource(source, fileURLToPath(url)).code };
  },
});

process.on('exit', () => {
  const entries = Object.entries(globalThis[coverageVariable] ?? {});
  const runId = randomUUID(); // Windows can reuse a PID between sequential test workers.
  for (const [layer, path] of roots) {
    const executed = entries.filter(([file]) => file.startsWith(path));
    if (executed.length) {
      writeFileSync(join(output, `${layer}-node-${runId}.json`), JSON.stringify(Object.fromEntries(executed)), { flag: 'wx' });
    }
  }
});
