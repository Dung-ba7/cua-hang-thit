import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { dataDirectory } from './paths.js';

const storageKey = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export function createFileStorage(directory = join(dataDirectory, 'files')) {
  function pathFor(key) {
    if (typeof key !== 'string' || !storageKey.test(key)) {
      throw new TypeError('Invalid file storage key');
    }
    return join(directory, key);
  }

  return {
    async put(bytes) {
      await mkdir(directory, { recursive: true });
      const key = randomUUID();
      const temporaryPath = join(directory, `.${key}.tmp`);
      try {
        await writeFile(temporaryPath, bytes, { flag: 'wx' });
        await rename(temporaryPath, pathFor(key));
      } catch (error) {
        await rm(temporaryPath, { force: true });
        throw error;
      }
      return key;
    },
    async read(key) {
      return readFile(pathFor(key));
    },
    async remove(key) {
      await rm(pathFor(key), { force: true });
    },
  };
}
