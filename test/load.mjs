import fs from 'node:fs'; import vm from 'node:vm';
export function load() { globalThis.__ENGINE_TEST__ = {}; vm.runInThisContext(fs.readFileSync(new URL('../audio/engine-worklet.js', import.meta.url), 'utf8')); return globalThis.__ENGINE_TEST__; }
