import { describe, it, expect } from 'vitest';
import { searchOptionsSchema } from '../core/schemas.js';

describe('searchOptionsSchema', () => {
	it('validates a minimal valid input', () => {
		const result = searchOptionsSchema.safeParse({ pattern: 'hello' });
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.pattern).toBe('hello');
			expect(result.data.ignoreCase).toBe(false);
			expect(result.data.lineNumber).toBe(true);
		}
	});

	it('rejects empty pattern', () => {
		const result = searchOptionsSchema.safeParse({ pattern: '' });
		expect(result.success).toBe(false);
	});

	it('applies default values', () => {
		const result = searchOptionsSchema.parse({ pattern: 'test' });
		expect(result.paths).toEqual(['./']);
		expect(result.ignoreCase).toBe(false);
		expect(result.lineNumber).toBe(true);
		expect(result.count).toBe(false);
		expect(result.filesWithMatches).toBe(false);
		expect(result.filesWithoutMatch).toBe(false);
		expect(result.wordRegexp).toBe(false);
		expect(result.fixedStrings).toBe(false);
		expect(result.hidden).toBe(false);
		expect(result.context).toBe(0);
		expect(result.beforeContext).toBe(0);
		expect(result.afterContext).toBe(0);
		expect(result.invertMatch).toBe(false);
		expect(result.multiline).toBe(false);
		expect(result.respectGitignore).toBe(true);
		expect(result.color).toBe(true);
		expect(result.quiet).toBe(false);
	});

	it('accepts all valid options', () => {
		const result = searchOptionsSchema.safeParse({
			pattern: 'test',
			paths: ['/some/path'],
			ignoreCase: true,
			lineNumber: false,
			count: true,
			maxCount: 10,
			maxDepth: 5,
			glob: '*.ts',
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.ignoreCase).toBe(true);
			expect(result.data.maxCount).toBe(10);
			expect(result.data.maxDepth).toBe(5);
		}
	});

	it('rejects invalid maxDepth', () => {
		const result = searchOptionsSchema.safeParse({
			pattern: 'test',
			maxDepth: -1,
		});
		expect(result.success).toBe(false);
	});
});
