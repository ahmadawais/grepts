import { describe, it, expect } from 'vitest';
import { formatResult } from '../core/output.js';
import { buildRegex } from '../core/search.js';
import { searchOptionsSchema } from '../core/schemas.js';
import type { SearchResult, SearchOptions } from '../core/types.js';

const makeOptions = (overrides: Partial<SearchOptions> & { pattern: string }): SearchOptions => {
	return searchOptionsSchema.parse({
		paths: ['.'],
		...overrides,
	});
};

describe('formatResult', () => {
	const sampleResult: SearchResult = {
		filePath: 'src/test.ts',
		matches: [
			{
				line: 'const hello = "world";',
				lineNumber: 5,
				columnStart: 6,
				columnEnd: 11,
			},
			{
				line: '// hello again',
				lineNumber: 10,
				columnStart: 3,
				columnEnd: 8,
			},
		],
		matchCount: 2,
	};

	it('formats default output with file path and line numbers', () => {
		const options = makeOptions({ pattern: 'hello', color: false });
		const regex = buildRegex(options);
		const output = formatResult(sampleResult, options, regex, true);

		expect(output).toContain('src/test.ts');
		expect(output).toContain('5:');
		expect(output).toContain('10:');
		expect(output).toContain('hello');
	});

	it('formats count mode', () => {
		const options = makeOptions({ pattern: 'hello', count: true, color: false });
		const regex = buildRegex(options);
		const output = formatResult(sampleResult, options, regex, true);

		expect(output).toBe('src/test.ts:2');
	});

	it('formats files-with-matches mode', () => {
		const options = makeOptions({
			pattern: 'hello',
			filesWithMatches: true,
			color: false,
		});
		const regex = buildRegex(options);
		const output = formatResult(sampleResult, options, regex, true);

		expect(output).toBe('src/test.ts');
	});

	it('shows only line content without file prefix for single file', () => {
		const options = makeOptions({ pattern: 'hello', color: false });
		const regex = buildRegex(options);
		const output = formatResult(sampleResult, options, regex, false);

		expect(output).not.toContain('src/test.ts:');
		expect(output).toContain('5:');
	});

	it('includes color highlighting when enabled', () => {
		const options = makeOptions({ pattern: 'hello', color: true });
		const regex = buildRegex(options);
		const output = formatResult(sampleResult, options, regex, true);

		// Color codes should be present (ANSI escape sequences)
		expect(output.length).toBeGreaterThan(
			formatResult(sampleResult, { ...options, color: false }, regex, true).length,
		);
	});
});
