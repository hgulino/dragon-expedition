// Takes one LEGO model apart, beside the game (see builds.js). It must not touch the settings, so it stands in a file of its own.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { workerData, parentPort } from 'node:worker_threads';
import { findLibrary, Library, readModel } from './ldraw.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  const dir = findLibrary(ROOT);
  if (!dir)
    throw new Error(
      'No LEGO parts library on this PC. Install Studio from bricklink.com, or unzip complete.zip from ldraw.org into C:\\LDraw.',
    );
  parentPort.postMessage(readModel(Buffer.from(workerData.model), new Library(dir, { mine: [path.join(ROOT, 'tools', 'my-parts')] })));
} catch (e) {
  parentPort.postMessage({ error: e.message });
}
