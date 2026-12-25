import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDataDirectory = fileURLToPath(new URL('../../../.data/', import.meta.url));
export const dataDirectory = resolve(process.env.FRESHMEAT_DATA_DIR || defaultDataDirectory);
