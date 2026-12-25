import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import coverage from 'istanbul-lib-coverage';

import { reportLayer, sourceFiles, sourceRoots } from './product-coverage.js';

function run(args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('close', (code) => resolve(code === 0));
  });
}

async function loadLayer(rawDirectory, layer) {
  const files = (await readdir(rawDirectory)).filter((file) => file.startsWith(`${layer}-`) && file.endsWith('.json'));
  const merged = coverage.createCoverageMap();
  for (const file of files) merged.merge(JSON.parse(await readFile(join(rawDirectory, file), 'utf8')));
  return { observed: merged.toJSON(), present: files.length > 0 && merged.files().length > 0 };
}

async function main() {
  if (!process.env.SQLSERVER_TEST_CONNECTION_STRING?.trim()) {
    throw new Error('Set SQLSERVER_TEST_CONNECTION_STRING to a separate empty test database to run Product quality checks.');
  }

  const reportDir = join('coverage', 'product');
  await mkdir(reportDir, { recursive: true });
  const rawDir = await mkdtemp(join(tmpdir(), 'freshmeat-product-coverage-'));

  try {
    const syntax = [];
    for (const file of await sourceFiles(sourceRoots.backend)) syntax.push(await run(['--check', file]));
    const built = await run(['node_modules/vite/bin/vite.js', 'build', '--config', 'frontend/vite.config.js']);
    const tested = await run([
      '--import', './tools/product-node-coverage.js', '--test', '--test-concurrency=1',
    ], { ...process.env, PRODUCT_COVERAGE_RAW_DIR: rawDir, PRODUCT_BROWSER_TEST: '1', PRODUCT_PERFORMANCE_TEST: '1' });

    const metrics = ['statements', 'branches', 'functions', 'lines'];
    let coveragePass = true;
    for (const layer of ['backend', 'frontend']) {
      const { observed, present } = await loadLayer(rawDir, layer);
      const summary = await reportLayer(layer, reportDir, observed);
      console.log(`${layer}: ${metrics.map((metric) => `${metric} ${summary[metric].pct}%`).join(', ')}`);
      if (!present || metrics.some((metric) => summary[metric].covered !== summary[metric].total)) coveragePass = false;
    }
    if (!coveragePass) console.error('TEST-003: backend and frontend must each reach 100% in all four coverage metrics.');
    if (!syntax.every(Boolean) || !built || !tested || !coveragePass) process.exitCode = 1;
  } finally {
    await rm(rawDir, { recursive: true, force: true });
  }
}

await main();
