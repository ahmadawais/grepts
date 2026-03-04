import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    cli: 'src/cli/cli.ts',
    bench: 'src/bench/bench.ts',
    index: 'src/core/index.ts',
    'search-worker': 'src/core/search-worker.ts',
  },
  format: ['esm'],
  target: 'node20',
  clean: true,
  splitting: true,
  sourcemap: true,
  dts: true,
  banner: ({ entryPoint }) => {
    if (entryPoint === 'src/cli/cli.ts' || entryPoint === 'src/bench/bench.ts') {
      return { js: '#!/usr/bin/env node' };
    }
    return {};
  },
});
