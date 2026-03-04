Introducing `grepts` 🔍 A fast TypeScript grep, ripgrep reimagined for the Node.js ecosystem.

I kept spawning ripgrep from Node.js and watching 5ms vanish per call. Fork, exec, pipe, serialize, parse stdout. Every single time. So I built a grep that runs as a function call. 17μs.

Built with Command Code.

Core pipeline:

```
CLI (Commander.js) -> Zod validation -> Search engine -> Walker -> Results
```

Two search paths, picked at runtime.

**Literal fast path**: `isSimpleLiteral()` checks if the pattern has zero regex metacharacters. If clean, it drops straight to `indexOf` scanning. No RegExp allocated, no backtracking engine touched. Line numbers tracked incrementally in a single forward pass.

**Regex path**: `searchForwardScan()` walks content by `\n` boundaries, runs `regex.exec()` per line, pulls `columnStart`/`columnEnd` from `match.index`. One pass. No intermediate line array.

```typescript
const searchLiteral = (content, pattern, ignoreCase, maxCount) => {
  const haystack = ignoreCase ? content.toLowerCase() : content;
  // indexOf loop, track lineNum incrementally
  // zero regex overhead
};
```

The walker is synchronous on the sync path. `readdirSync` with `withFileTypes: true` gives us `Dirent` objects, so there's no extra `stat` call per entry. Binary detection is extension-based (Set lookup, O(1)), not content-sniffing.

`.gitignore` handling uses hierarchical `ignore` instances. Each directory creates a `GitignoreManager` that inherits from its parent. If no local `.gitignore` exists, it reuses the parent instance. Zero allocation on the common path.

Glob matching got a fast path bolted on:

```typescript
// charCodeAt checks: 42 = '*', 46 = '.'
if (globPattern.charCodeAt(0) === 42 && globPattern.charCodeAt(1) === 46) {
  return fileName.endsWith(ext); // skip full glob parse
}
```

For `*.ts` patterns (which is like 90% of real usage), it never touches the glob engine.

Async mode spins up a worker pool: `Math.min(cpus().length, 10)` workers, files distributed in chunks, each worker gets `{files, pattern, flags}`. The fallback path runs 64-way concurrent `readFile` with manual backpressure. No `Promise.all` on the full file list (that's how you OOM on large repos).

```
$ pnpm add grepts
$ npx grepts "TODO" ./src
```

Per-invocation cost:

| Mode | Latency |
|------|---------|
| grepts (in-process) | **17μs** |
| ripgrep (subprocess) | 7.6ms |
| grep (subprocess) | 5.9ms |

435x less overhead per call vs ripgrep. For 1 search, who cares. For 1000 searches in a build tool or IDE, that's 16ms vs 7.6 seconds.

Full directory search holds up too. `grepts-async` beats ripgrep 1.34x on common word patterns and 3.33x on large files, because the worker pool saturates I/O without paying subprocess setup per query.

Every ripgrep flag is here: `-i`, `-w`, `-F`, `-g`, `-l`, `-c`, `-m`, `-C/-A/-B`, `--invert-match`, `-U` multiline, `--hidden`, `--max-depth`, `.gitignore`, binary detection, color output, quiet mode. Full parity.

The part ripgrep can't do: run inside your Node.js process with zero overhead.

```typescript
import { search, searchAsync, searchOptionsSchema } from 'grepts';

const results = search(searchOptionsSchema.parse({
  pattern: 'TODO',
  paths: ['./src'],
  ignoreCase: true,
}));
// 17μs. No subprocess. No IPC. No stdout parsing.
```

Zod validates all options at the boundary. Types are inferred from schemas (`z.infer<typeof searchOptionsSchema>`), so runtime validation and static types stay in sync. Zero duplication.

The module API returns `readonly SearchResult[]`. Frozen arrays, no mutation after search completes.

Stack: TypeScript, tsup (ESM, node20 target), vitest, biome, Commander.js, Zod, picocolors.

If you're building Node.js tools that search files (IDEs, linters, build systems, watch mode runners), stop spawning subprocesses. Call a function.

```
$ pnpm add grepts
```

Build something and share with me. :)
