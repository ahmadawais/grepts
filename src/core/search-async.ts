import { readFile } from 'node:fs/promises';
import { Worker } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { SearchOptions, SearchResult } from './types.js';
import { walkFiles } from './walker.js';
import { buildRegex, searchFileContent } from './search.js';

const isSimpleLiteral = (pattern: string): boolean =>
	!/[.*+?^${}()|[\]\\]/.test(pattern);

const getWorkerPath = (): string => {
	const __filename = fileURLToPath(import.meta.url);
	const __dirname = dirname(__filename);
	return join(__dirname, 'search-worker.js');
};

let workerPool: Worker[] | null = null;
let workerPath: string | null = null;

const NUM_WORKERS = Math.min(cpus().length, 10);

const getPool = (): Worker[] => {
	if (workerPool) return workerPool;
	if (!workerPath) workerPath = getWorkerPath();

	workerPool = [];
	for (let i = 0; i < NUM_WORKERS; i++) {
		const w = new Worker(workerPath);
		w.unref();
		workerPool.push(w);
	}
	return workerPool;
};

const searchWithWorkers = async (
	files: readonly string[],
	options: SearchOptions,
): Promise<readonly SearchResult[]> => {
	const pool = getPool();
	const numWorkers = pool.length;

	if (files.length === 0) return [];

	const regex = buildRegex(options);
	const flags = regex.flags;
	const isLiteral = isSimpleLiteral(options.pattern) && !options.wordRegexp;

	let pattern = options.pattern;
	if (options.fixedStrings) {
		pattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}
	if (options.wordRegexp) {
		pattern = `\\b${pattern}\\b`;
	}

	const chunkSize = Math.ceil(files.length / numWorkers);
	const promises: Promise<SearchResult[]>[] = [];

	for (let i = 0; i < numWorkers; i++) {
		const start = i * chunkSize;
		if (start >= files.length) break;
		const chunk = files.slice(start, start + chunkSize);

		promises.push(
			new Promise<SearchResult[]>((resolve, reject) => {
				const worker = pool[i]!;

				const onMessage = (results: SearchResult[]) => {
					worker.removeListener('error', onError);
					resolve(results);
				};

				const onError = (err: Error) => {
					worker.removeListener('message', onMessage);
					reject(err);
				};

				worker.once('message', onMessage);
				worker.once('error', onError);

				worker.postMessage({
					files: chunk,
					pattern,
					flags,
					isLiteral,
					ignoreCase: options.ignoreCase,
					invertMatch: options.invertMatch,
					maxCount: options.maxCount,
					filesWithoutMatch: options.filesWithoutMatch,
				});
			}),
		);
	}

	const chunks = await Promise.all(promises);
	const results: SearchResult[] = [];
	for (const chunk of chunks) {
		for (let i = 0; i < chunk.length; i++) {
			results.push(chunk[i]!);
		}
		if (options.quiet && results.length > 0) break;
	}

	return results;
};

const CONCURRENCY = 64;

const searchFileAsync = async (
	filePath: string,
	regex: RegExp,
	options: SearchOptions,
): Promise<SearchResult | undefined> => {
	let content: string;
	try {
		content = await readFile(filePath, 'utf-8');
	} catch {
		return undefined;
	}

	if (!content) {
		if (options.filesWithoutMatch) {
			return { filePath, matches: [], matchCount: 0 };
		}
		return undefined;
	}

	const matches = searchFileContent(content, regex, options);

	if (matches.length === 0) {
		if (options.filesWithoutMatch) {
			return { filePath, matches: [], matchCount: 0 };
		}
		return undefined;
	}

	if (options.filesWithoutMatch) return undefined;

	return {
		filePath,
		matches: [...matches],
		matchCount: matches.length,
	};
};

export const searchAsync = async (options: SearchOptions): Promise<readonly SearchResult[]> => {
	const files = walkFiles({
		paths: options.paths,
		glob: options.glob,
		respectGitignore: options.respectGitignore,
		hidden: options.hidden,
		maxDepth: options.maxDepth,
	});

	if (files.length === 0) return [];

	try {
		return await searchWithWorkers(files, options);
	} catch {
		return searchAsyncFallback(files, options);
	}
};

const searchAsyncFallback = async (
	files: readonly string[],
	options: SearchOptions,
): Promise<readonly SearchResult[]> => {
	const regex = buildRegex(options);
	const results: SearchResult[] = [];
	let active = 0;
	let fileIdx = 0;

	return new Promise((resolve) => {
		const processNext = (): void => {
			while (active < CONCURRENCY && fileIdx < files.length) {
				const idx = fileIdx++;
				active++;
				searchFileAsync(files[idx]!, regex, options).then((result) => {
					if (result) results.push(result);
					active--;
					if (options.quiet && results.length > 0) {
						resolve(results);
						return;
					}
					if (active === 0 && fileIdx >= files.length) {
						resolve(results);
						return;
					}
					processNext();
				});
			}
			if (active === 0 && fileIdx >= files.length) {
				resolve(results);
			}
		};
		processNext();
	});
};
