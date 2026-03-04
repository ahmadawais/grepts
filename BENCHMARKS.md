# grepts Benchmark Results

> Generated: 2026-03-04T16:50:45.518Z
> Node.js: v24.13.1 | Platform: darwin arm64
> ripgrep: 14.1.1

## Methodology

- 10 iterations per scenario, median taken
- 3 warmup iterations discarded
- ~2000 fixture files across nested directories
- Large file tests: 5 files × 10,000 lines each
- **grepts** runs in-process (zero spawn overhead)
- **grep** and **ripgrep** run via `child_process.execSync` (subprocess spawn each run)

## Part 1: Full Directory Search

| Scenario | grepts | grepts-async | grep | ripgrep | vs ripgrep | Matches |
|----------|--------|--------------|------|---------|------------|---------|
| Simple literal | 49.6ms | 32.4ms | 104.5ms | 37.4ms | 1.15x | 30450 |
| Common word | 43.0ms | 28.0ms | 141.2ms | 37.6ms | 1.34x | 23300 |
| Regex class | 48.9ms | 29.5ms | 144.5ms | 37.5ms | 1.27x | 35800 |
| Alternation | 44.3ms | 29.4ms | 102.9ms | 39.5ms | 1.34x | 400 |
| Rare pattern | 44.3ms | 30.2ms | 126.3ms | 32.9ms | 1.09x | 24750 |
| Large files | 3.0ms | 3.2ms | 23.2ms | 9.8ms | 3.33x | 7500 |
| No match | 38.9ms | 22.7ms | 102.8ms | 31.1ms | 1.37x | 0 |

## Part 2: Per-Invocation Cost (Single File)

| Tool | Median per call | Speedup vs grepts |
|------|-----------------|-------------------|
| **grepts** (in-process) | **17μs** | baseline |
| ripgrep (subprocess) | 7.6ms | 435x slower |
| grep (subprocess) | 5.9ms | 339x slower |

> **Key insight**: grepts eliminates subprocess spawn overhead. For tools that
> search repeatedly (IDEs, build systems, watch modes), this advantage compounds.

## Part 3: Repeated Search (100 searches)

| Tool | Total time | vs grepts |
|------|-----------|-----------|
| **grepts** | **4.36s** | baseline |
| ripgrep | 3.95s | 0.9x slower |
| grep | 10.51s | 2.4x slower |

## Feature Parity with ripgrep

| Feature | grepts | ripgrep |
|---------|--------|---------|
| Regex search | ✅ | ✅ |
| Recursive directory walk | ✅ | ✅ |
| .gitignore support | ✅ | ✅ |
| Case insensitive (-i) | ✅ | ✅ |
| Line numbers (-n) | ✅ | ✅ |
| Match count (-c) | ✅ | ✅ |
| Files with matches (-l) | ✅ | ✅ |
| Files without match | ✅ | ✅ |
| Word boundary (-w) | ✅ | ✅ |
| Fixed strings (-F) | ✅ | ✅ |
| Glob filtering (-g) | ✅ | ✅ |
| Hidden files (--hidden) | ✅ | ✅ |
| Max depth (--max-depth) | ✅ | ✅ |
| Max count (-m) | ✅ | ✅ |
| Invert match (--invert-match) | ✅ | ✅ |
| Multiline (-U) | ✅ | ✅ |
| Color output | ✅ | ✅ |
| Quiet mode (-q) | ✅ | ✅ |
| Context lines (-C/-A/-B) | ✅ | ✅ |
| Binary file detection | ✅ | ✅ |
| In-process Node.js API | ✅ | ❌ |
| Async concurrent I/O | ✅ | ❌ |
| Zero-overhead integration | ✅ | ❌ |

## How to Run

```bash
pnpm build && pnpm bench
```