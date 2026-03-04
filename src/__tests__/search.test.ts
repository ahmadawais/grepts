import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { search, buildRegex, searchFile } from '../core/search.js';
import type { SearchOptions } from '../core/types.js';
import { searchOptionsSchema } from '../core/schemas.js';

const TEST_DIR = join(process.cwd(), '.test-fixtures');

const makeOptions = (overrides: Partial<SearchOptions> & { pattern: string }): SearchOptions => {
	return searchOptionsSchema.parse({
		paths: [TEST_DIR],
		...overrides,
	});
};

beforeAll(() => {
	rmSync(TEST_DIR, { recursive: true, force: true });
	mkdirSync(TEST_DIR, { recursive: true });

	writeFileSync(
		join(TEST_DIR, 'hello.txt'),
		'Hello World\nhello world\nHELLO WORLD\ngoodbye world\n',
	);

	writeFileSync(
		join(TEST_DIR, 'code.ts'),
		[
			'import { something } from "module";',
			'export const greet = (name: string): string => {',
			'  return `Hello ${name}`;',
			'};',
			'// TODO: add tests',
			'// FIXME: handle edge cases',
		].join('\n'),
	);

	writeFileSync(
		join(TEST_DIR, 'data.json'),
		JSON.stringify({ name: 'test', value: 42, tags: ['hello', 'world'] }, null, 2),
	);

	mkdirSync(join(TEST_DIR, 'sub'), { recursive: true });
	writeFileSync(
		join(TEST_DIR, 'sub', 'nested.txt'),
		'nested file content\nSearching for patterns\nAnother line\n',
	);

	writeFileSync(join(TEST_DIR, 'empty.txt'), '');
});

afterAll(() => {
	rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('search', () => {
	it('finds literal string matches', () => {
		const options = makeOptions({ pattern: 'Hello' });
		const results = search(options);

		expect(results.length).toBeGreaterThan(0);
		const helloResult = results.find((r) => r.filePath.endsWith('hello.txt'));
		expect(helloResult).toBeDefined();
		expect(helloResult?.matchCount).toBe(1);
	});

	it('supports case insensitive search', () => {
		const options = makeOptions({ pattern: 'hello', ignoreCase: true });
		const results = search(options);

		const helloResult = results.find((r) => r.filePath.endsWith('hello.txt'));
		expect(helloResult).toBeDefined();
		expect(helloResult?.matchCount).toBe(3);
	});

	it('supports regex patterns', () => {
		const options = makeOptions({ pattern: '(import|export)' });
		const results = search(options);

		const codeResult = results.find((r) => r.filePath.endsWith('code.ts'));
		expect(codeResult).toBeDefined();
		expect(codeResult?.matchCount).toBe(2);
	});

	it('supports word boundary matching', () => {
		const options = makeOptions({ pattern: 'Hello', wordRegexp: true });
		const results = search(options);

		const helloResult = results.find((r) => r.filePath.endsWith('hello.txt'));
		expect(helloResult).toBeDefined();
		expect(helloResult?.matchCount).toBe(1);
	});

	it('supports fixed string mode', () => {
		const options = makeOptions({ pattern: '${name}', fixedStrings: true });
		const results = search(options);

		const codeResult = results.find((r) => r.filePath.endsWith('code.ts'));
		expect(codeResult).toBeDefined();
		expect(codeResult?.matchCount).toBeGreaterThanOrEqual(1);
	});

	it('supports invert match', () => {
		const options = makeOptions({
			pattern: 'Hello',
			invertMatch: true,
			paths: [join(TEST_DIR, 'hello.txt')],
		});
		const results = search(options);

		expect(results.length).toBe(1);
		const result = results[0];
		expect(result?.matchCount).toBe(4); // lines not matching "Hello" (includes trailing empty line)
	});

	it('supports max count', () => {
		const options = makeOptions({
			pattern: 'hello',
			ignoreCase: true,
			maxCount: 2,
		});
		const results = search(options);

		const helloResult = results.find((r) => r.filePath.endsWith('hello.txt'));
		expect(helloResult).toBeDefined();
		expect(helloResult?.matchCount).toBeLessThanOrEqual(2);
	});

	it('searches nested directories', () => {
		const options = makeOptions({ pattern: 'nested' });
		const results = search(options);

		const nestedResult = results.find((r) => r.filePath.includes('nested.txt'));
		expect(nestedResult).toBeDefined();
	});

	it('returns empty results for no matches', () => {
		const options = makeOptions({ pattern: 'xyzzy_nonexistent' });
		const results = search(options);
		expect(results.length).toBe(0);
	});

	it('supports files without match mode', () => {
		const options = makeOptions({
			pattern: 'Hello',
			filesWithoutMatch: true,
		});
		const results = search(options);

		// Files without "Hello" should be returned
		const hasHello = results.some((r) => r.filePath.endsWith('hello.txt'));
		expect(hasHello).toBe(false);
		expect(results.length).toBeGreaterThan(0);
	});

	it('handles empty files gracefully', () => {
		const options = makeOptions({
			pattern: 'anything',
			paths: [join(TEST_DIR, 'empty.txt')],
		});
		const results = search(options);
		expect(results.length).toBe(0);
	});
});

describe('buildRegex', () => {
	it('creates basic regex', () => {
		const options = makeOptions({ pattern: 'hello' });
		const regex = buildRegex(options);
		expect(regex.test('hello world')).toBe(true);
		expect(regex.test('goodbye world')).toBe(false);
	});

	it('creates case insensitive regex', () => {
		const options = makeOptions({ pattern: 'hello', ignoreCase: true });
		const regex = buildRegex(options);
		expect(regex.test('HELLO')).toBe(true);
	});

	it('creates word boundary regex', () => {
		const options = makeOptions({ pattern: 'hell', wordRegexp: true });
		const regex = buildRegex(options);
		expect(regex.test('hell world')).toBe(true);
		expect(regex.test('hello world')).toBe(false);
	});

	it('escapes fixed strings', () => {
		const options = makeOptions({ pattern: 'a.b', fixedStrings: true });
		const regex = buildRegex(options);
		expect(regex.test('a.b')).toBe(true);
		expect(regex.test('axb')).toBe(false);
	});
});

describe('searchFile', () => {
	it('returns undefined for non-existent files', () => {
		const options = makeOptions({ pattern: 'test' });
		const regex = buildRegex(options);
		const result = searchFile('/nonexistent/path.txt', regex, options);
		expect(result).toBeUndefined();
	});

	it('returns match info with line numbers', () => {
		const options = makeOptions({ pattern: 'Hello' });
		const regex = buildRegex(options);
		const result = searchFile(join(TEST_DIR, 'hello.txt'), regex, options);

		expect(result).toBeDefined();
		expect(result?.matches[0]?.lineNumber).toBe(1);
		expect(result?.matches[0]?.columnStart).toBe(0);
	});
});
