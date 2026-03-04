Introducing `grepts` 🔍 A fast TypeScript grep — ripgrep reimagined for the Node.js ecosystem.

I wanted a grep that runs in-process inside Node.js. No `child_process.execSync`, no fork+exec+pipe overhead, no IPC serialization. Just a function call that returns matches.

Built with Command Code.

Core architecture:

```
CLI (Commander.js) -> Zod schema validation -> Search engine -> Walker -> Results
```

Two search paths, chosen at runtime:

1. **Literal fast path**: `isSimpleLiteral()` detects patterns with no regex metacharacters. Drops to `indexOf` scanning — no RegExp object allocated, no backtracking. Tracks line numbers incrementally with a single forward pass.

2. **Regex path**: `searchForwardScan()` — splits content by `\n`, runs `regex.exec()` per line, captures `columnStart`/`columnEnd` from `match.index`. One pass, no line array allocation.

```typescript
const searchLiteral = (content, pattern, ignoreCase, maxCount) => {
  const haystack = ignoreCase ? content.toLowerCase() : content;
  // indexOf loop, track lineNum incrementally
  // zero regex overhead
};
```

The walker is intentionally synchronous for the sync path. `readdirSync` with `withFileTypes: true` so we get `Dirent` objects — no extra `stat` calls. Binary detection is extension-based (Set lookup, O(1)), not content-sniffing.

`.gitignore` handling uses hierarchical `ignore` instances. Each directory level creates a `GitignoreManager` that inherits from its parent. If no local `.gitignore` exists, it reuses the parent instance — zero allocation on the common path.

Glob matching has a fast path too:
```typescript
// charCodeAt checks: 42 = '*', 46 = '.'
if (globPattern.charCodeAt(0) === 42 && globPattern.charCodeAt(1) === 46) {
  return fileName.endsWith(ext); // skip full glob parse
}
```

Async mode: `searchAsync()` spawns a worker pool (`Math.min(cpus().length, 10)` workers), distributes files in chunks, each worker gets `{files, pattern, flags}`. Fallback path uses 64-way concurrent `readFile` with manual backpressure — no `Promise.all` on the full file list.

$ pnpm add grepts
$ npx grepts "TODO" ./src

Per-invocation cost is where this matters:

| Mode | Latency |
|------|---------|
| grepts (in-process) | **17μs** |
| ripgrep (subprocess) | 7.6ms |
| grep (subprocess) | 5.9ms |

That's 435x less overhead per call vs ripgrep. For a single search, irrelevant. For an IDE or build tool searching hundreds of times per second, it's the difference between 16ms and 7.6 seconds for 1000 searches.

Full directory search is competitive too — `grepts-async` beats ripgrep on common patterns (1.34x on common words, 3.33x on large files) because the worker pool saturates I/O without subprocess setup per query.

Feature parity with ripgrep is complete: `-i`, `-w`, `-F`, `-g`, `-l`, `-c`, `-m`, `-C/-A/-B`, `--invert-match`, `-U` multiline, `--hidden`, `--max-depth`, `.gitignore` support, binary detection, color output, quiet mode.

What ripgrep can't do: run as a Node.js module with zero overhead.

```typescript
import { search, searchAsync, searchOptionsSchema } from 'grepts';

const results = search(searchOptionsSchema.parse({
  pattern: 'TODO',
  paths: ['./src'],
  ignoreCase: true,
}));
// 17μs. No subprocess. No IPC. No stdout parsing.
```

Zod validates all options at the boundary. Types are inferred from schemas (`z.infer<typeof searchOptionsSchema>`), so runtime validation and static types stay in sync with zero duplication.

The module API returns `readonly SearchResult[]` — frozen arrays, no mutation after search completes.

Stack: TypeScript, tsup (ESM, node20 target), vitest, biome, Commander.js, Zod, picocolors.

If you're building Node.js tools that need search — IDEs, linters, build systems, watch mode runners — stop spawning ripgrep. Call grepts.

$ pnpm add grepts

Build something and share with me. :)
