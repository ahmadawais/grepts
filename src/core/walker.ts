import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ignore from 'ignore';
import type { Dirent } from 'node:fs';
import type { WalkerOptions } from './types.js';

type Ignore = ReturnType<typeof ignore>;

interface GitignoreManager {
	readonly ig: Ignore;
	readonly hasPatterns: boolean;
}

const createGitignoreManager = (basePath: string, parent?: GitignoreManager): GitignoreManager => {
	const gitignorePath = join(basePath, '.gitignore');
	let hasLocalPatterns = false;

	let content = '';
	try {
		content = readFileSync(gitignorePath, 'utf-8');
		hasLocalPatterns = content.trim().length > 0;
	} catch {
		// no .gitignore
	}

	if (!hasLocalPatterns && parent) {
		return parent;
	}

	const ig = ignore();
	if (parent?.hasPatterns) {
		ig.add(parent.ig);
	}
	if (hasLocalPatterns) {
		ig.add(content);
	}
	ig.add('.git');

	return { ig, hasPatterns: true };
};

const matchesGlob = (fileName: string, globPattern: string | undefined): boolean => {
	if (!globPattern) return true;

	if (globPattern.charCodeAt(0) === 42 && globPattern.charCodeAt(1) === 46) {
		const ext = globPattern.substring(1);
		return fileName.endsWith(ext);
	}

	if (globPattern.charCodeAt(0) === 33 && globPattern.charCodeAt(1) === 42 && globPattern.charCodeAt(2) === 46) {
		const ext = globPattern.substring(2);
		return !fileName.endsWith(ext);
	}

	return fileName.includes(globPattern.replace(/\*/g, ''));
};

const BINARY_EXTS = new Set([
	'.png', '.jpg', '.jpeg', '.gif', '.bmp', '.ico', '.webp', '.avif',
	'.pdf', '.zip', '.tar', '.gz', '.bz2', '.xz', '.7z', '.rar',
	'.exe', '.dll', '.so', '.dylib', '.o', '.a', '.lib',
	'.woff', '.woff2', '.ttf', '.otf', '.eot',
	'.mp3', '.mp4', '.avi', '.mkv', '.mov', '.wav', '.flac',
	'.sqlite', '.db', '.rlib', '.rmeta',
]);

const isBinaryExt = (name: string): boolean => {
	const dotIdx = name.lastIndexOf('.');
	if (dotIdx === -1) return false;
	return BINARY_EXTS.has(name.substring(dotIdx).toLowerCase());
};

export const walkFiles = (options: WalkerOptions): readonly string[] => {
	const files: string[] = [];
	const checkGitignore = options.respectGitignore;
	const showHidden = options.hidden;
	const maxDepth = options.maxDepth;
	const glob = options.glob;

	const walkDir = (
		dirPath: string,
		relPath: string,
		depth: number,
		gitignoreMgr: GitignoreManager,
	): void => {
		if (maxDepth !== undefined && depth > maxDepth) return;

		let entries: Dirent[];
		try {
			entries = readdirSync(dirPath, { withFileTypes: true });
		} catch {
			return;
		}

		let mgr = gitignoreMgr;
		if (checkGitignore) {
			mgr = createGitignoreManager(dirPath, gitignoreMgr);
		}

		for (let i = 0; i < entries.length; i++) {
			const entry = entries[i]!;
			const name = entry.name;

			if (!showHidden && name.charCodeAt(0) === 46) continue;

			const entryRelPath = relPath ? relPath + '/' + name : name;

			if (checkGitignore && mgr.hasPatterns && mgr.ig.ignores(entryRelPath)) continue;

			if (entry.isDirectory()) {
				walkDir(dirPath + '/' + name, entryRelPath, depth + 1, mgr);
				continue;
			}

			if (!entry.isFile()) continue;
			if (isBinaryExt(name)) continue;
			if (glob && !matchesGlob(name, glob)) continue;

			files.push(dirPath + '/' + name);
		}
	};

	for (const p of options.paths) {
		const resolved = resolve(p);

		let stat;
		try {
			stat = statSync(resolved);
		} catch {
			continue;
		}

		if (stat.isFile()) {
			if (!isBinaryExt(resolved)) {
				files.push(resolved);
			}
			continue;
		}

		if (stat.isDirectory()) {
			const mgr: GitignoreManager = { ig: ignore(), hasPatterns: false };
			walkDir(resolved, '', 0, mgr);
		}
	}

	return files;
};
