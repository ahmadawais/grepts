// grepts core — public API
export { search, searchFile, buildRegex, searchFileContent } from './search.js';
export { searchAsync } from './search-async.js';
export { walkFiles } from './walker.js';
export { formatResult, formatStats } from './output.js';
export { searchOptionsSchema, matchInfoSchema, searchResultSchema } from './schemas.js';
export type {
	SearchOptions,
	SearchResult,
	MatchInfo,
	SearchStats,
	WalkerOptions,
	OutputMode,
	FilePath,
	BenchmarkResult,
	BenchmarkComparison,
} from './types.js';
