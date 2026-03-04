import type { z } from 'zod';
import { searchOptionsSchema, searchResultSchema, matchInfoSchema } from './schemas.js';

/** Branded type for file paths */
export type FilePath = string & { readonly __brand: unique symbol };

/** Search options validated by Zod */
export type SearchOptions = z.infer<typeof searchOptionsSchema>;

/** A single match within a line */
export type MatchInfo = z.infer<typeof matchInfoSchema>;

/** A search result for a single file */
export type SearchResult = z.infer<typeof searchResultSchema>;

/** Output format mode */
export type OutputMode = 'default' | 'count' | 'files-with-matches' | 'files-without-match';

/** Aggregate stats for a search run */
export interface SearchStats {
	readonly filesSearched: number;
	readonly filesMatched: number;
	readonly totalMatches: number;
	readonly durationMs: number;
}

/** Walker options for directory traversal */
export interface WalkerOptions {
	readonly paths: readonly string[];
	readonly glob: string | undefined;
	readonly respectGitignore: boolean;
	readonly hidden: boolean;
	readonly maxDepth: number | undefined;
}

/** Benchmark result for a single run */
export interface BenchmarkResult {
	readonly tool: string;
	readonly pattern: string;
	readonly directory: string;
	readonly durationMs: number;
	readonly matchCount: number;
	readonly filesSearched: number;
}

/** Benchmark comparison between tools */
export interface BenchmarkComparison {
	readonly pattern: string;
	readonly directory: string;
	readonly results: readonly BenchmarkResult[];
}
