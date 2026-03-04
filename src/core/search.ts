import { readFileSync } from 'node:fs';
import type { SearchOptions, SearchResult, MatchInfo } from './types.js';
import { walkFiles } from './walker.js';

const buildRegex = (options: SearchOptions): RegExp => {
	let pattern = options.pattern;

	if (options.fixedStrings) {
		pattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}

	if (options.wordRegexp) {
		pattern = `\\b${pattern}\\b`;
	}

	const flags = [
		'g',
		options.ignoreCase ? 'i' : '',
		options.multiline ? 'm' : '',
	].join('');

	return new RegExp(pattern, flags);
};

const isSimpleLiteral = (pattern: string): boolean =>
	!/[.*+?^${}()|[\]\\]/.test(pattern);

const searchLiteral = (
	content: string,
	pattern: string,
	ignoreCase: boolean,
	maxCount: number | undefined,
): readonly MatchInfo[] => {
	const haystack = ignoreCase ? content.toLowerCase() : content;
	const needle = ignoreCase ? pattern.toLowerCase() : pattern;
	const needleLen = needle.length;

	if (haystack.indexOf(needle) === -1) return [];

	const matches: MatchInfo[] = [];
	let searchFrom = 0;
	let lineNum = 1;
	let lineStart = 0;

	while (true) {
		const idx = haystack.indexOf(needle, searchFrom);
		if (idx === -1) break;

		while (true) {
			const nl = content.indexOf('\n', lineStart);
			if (nl === -1 || nl >= idx) break;
			lineStart = nl + 1;
			lineNum++;
		}

		const nlAfter = content.indexOf('\n', idx);
		const lineEnd = nlAfter === -1 ? content.length : nlAfter;

		matches.push({
			line: content.substring(lineStart, lineEnd),
			lineNumber: lineNum,
			columnStart: idx - lineStart,
			columnEnd: idx - lineStart + needleLen,
		});

		if (maxCount !== undefined && matches.length >= maxCount) break;

		searchFrom = lineEnd + 1;
		lineStart = searchFrom;
		lineNum++;
	}

	return matches;
};

const searchFileContent = (
	content: string,
	regex: RegExp,
	options: SearchOptions,
): readonly MatchInfo[] => {
	if (options.invertMatch) {
		return searchInvertMatch(content, regex, options);
	}

	if (isSimpleLiteral(options.pattern) && !options.wordRegexp && !options.fixedStrings) {
		return searchLiteral(content, options.pattern, !!options.ignoreCase, options.maxCount);
	}

	regex.lastIndex = 0;
	if (!regex.test(content)) return [];

	return searchForwardScan(content, regex, options);
};

const searchForwardScan = (
	content: string,
	regex: RegExp,
	options: SearchOptions,
): readonly MatchInfo[] => {
	const matches: MatchInfo[] = [];
	const maxCount = options.maxCount;
	let pos = 0;
	let lineNum = 1;

	while (pos <= content.length) {
		const nextNewline = content.indexOf('\n', pos);
		const lineEnd = nextNewline === -1 ? content.length : nextNewline;
		const line = content.substring(pos, lineEnd);

		regex.lastIndex = 0;
		const m = regex.exec(line);

		if (m) {
			matches.push({
				line,
				lineNumber: lineNum,
				columnStart: m.index,
				columnEnd: m.index + m[0].length,
			});
			if (maxCount !== undefined && matches.length >= maxCount) break;
		}

		if (nextNewline === -1) break;
		pos = lineEnd + 1;
		lineNum++;
	}

	return matches;
};

const searchInvertMatch = (
	content: string,
	regex: RegExp,
	options: SearchOptions,
): readonly MatchInfo[] => {
	const matches: MatchInfo[] = [];
	const maxCount = options.maxCount;
	let pos = 0;
	let lineNum = 1;

	while (pos <= content.length) {
		const nextNewline = content.indexOf('\n', pos);
		const lineEnd = nextNewline === -1 ? content.length : nextNewline;
		const line = content.substring(pos, lineEnd);

		regex.lastIndex = 0;
		if (!regex.test(line)) {
			matches.push({
				line,
				lineNumber: lineNum,
				columnStart: 0,
				columnEnd: 0,
			});
			if (maxCount !== undefined && matches.length >= maxCount) break;
		}

		if (nextNewline === -1) break;
		pos = lineEnd + 1;
		lineNum++;
	}

	return matches;
};

export const searchFile = (
	filePath: string,
	regex: RegExp,
	options: SearchOptions,
): SearchResult | undefined => {
	let content: string;
	try {
		content = readFileSync(filePath, 'utf-8');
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

export const search = (options: SearchOptions): readonly SearchResult[] => {
	const regex = buildRegex(options);

	const files = walkFiles({
		paths: options.paths,
		glob: options.glob,
		respectGitignore: options.respectGitignore,
		hidden: options.hidden,
		maxDepth: options.maxDepth,
	});

	const results: SearchResult[] = [];

	for (let i = 0; i < files.length; i++) {
		const result = searchFile(files[i]!, regex, options);
		if (!result) continue;

		results.push(result);

		if (options.quiet && results.length > 0) break;
	}

	return results;
};

export { buildRegex, searchFileContent };
