import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { walkFiles } from '../core/walker.js';
import type { WalkerOptions } from '../core/types.js';

const TEST_DIR = join(process.cwd(), '.test-walker-fixtures');

beforeAll(() => {
	rmSync(TEST_DIR, { recursive: true, force: true });
	mkdirSync(TEST_DIR, { recursive: true });

	// Create regular files
	writeFileSync(join(TEST_DIR, 'file1.txt'), 'content 1');
	writeFileSync(join(TEST_DIR, 'file2.ts'), 'content 2');
	writeFileSync(join(TEST_DIR, 'file3.js'), 'content 3');

	// Create nested directory
	mkdirSync(join(TEST_DIR, 'sub'), { recursive: true });
	writeFileSync(join(TEST_DIR, 'sub', 'nested.txt'), 'nested content');

	// Create deep nested
	mkdirSync(join(TEST_DIR, 'sub', 'deep'), { recursive: true });
	writeFileSync(join(TEST_DIR, 'sub', 'deep', 'deep.txt'), 'deep content');

	// Create hidden file
	writeFileSync(join(TEST_DIR, '.hidden'), 'hidden content');

	// Create hidden directory
	mkdirSync(join(TEST_DIR, '.hiddendir'), { recursive: true });
	writeFileSync(join(TEST_DIR, '.hiddendir', 'secret.txt'), 'secret');

	// Create binary-like file
	writeFileSync(join(TEST_DIR, 'image.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));

	// Create .gitignore
	writeFileSync(join(TEST_DIR, '.gitignore'), 'file3.js\n');
});

afterAll(() => {
	rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('walkFiles', () => {
	it('finds all non-hidden text files', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: undefined,
			respectGitignore: false,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.length).toBeGreaterThanOrEqual(4);
		expect(files.some((f) => f.endsWith('file1.txt'))).toBe(true);
		expect(files.some((f) => f.endsWith('nested.txt'))).toBe(true);
	});

	it('excludes hidden files by default', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: undefined,
			respectGitignore: false,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.some((f) => f.includes('.hidden'))).toBe(false);
		expect(files.some((f) => f.includes('.hiddendir'))).toBe(false);
	});

	it('includes hidden files when --hidden is set', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: undefined,
			respectGitignore: false,
			hidden: true,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.some((f) => f.endsWith('.hidden'))).toBe(true);
	});

	it('respects .gitignore', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: undefined,
			respectGitignore: true,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.some((f) => f.endsWith('file3.js'))).toBe(false);
	});

	it('excludes binary files', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: undefined,
			respectGitignore: false,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.some((f) => f.endsWith('.png'))).toBe(false);
	});

	it('filters by glob pattern', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: '*.ts',
			respectGitignore: false,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.every((f) => f.endsWith('.ts'))).toBe(true);
		expect(files.length).toBeGreaterThanOrEqual(1);
	});

	it('respects max depth', () => {
		const options: WalkerOptions = {
			paths: [TEST_DIR],
			glob: undefined,
			respectGitignore: false,
			hidden: false,
			maxDepth: 0,
		};

		const files = walkFiles(options);
		expect(files.every((f) => !f.includes('/sub/'))).toBe(true);
	});

	it('handles single file as path', () => {
		const options: WalkerOptions = {
			paths: [join(TEST_DIR, 'file1.txt')],
			glob: undefined,
			respectGitignore: false,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.length).toBe(1);
		expect(files[0]).toContain('file1.txt');
	});

	it('handles non-existent path gracefully', () => {
		const options: WalkerOptions = {
			paths: ['/nonexistent/path'],
			glob: undefined,
			respectGitignore: false,
			hidden: false,
			maxDepth: undefined,
		};

		const files = walkFiles(options);
		expect(files.length).toBe(0);
	});
});
