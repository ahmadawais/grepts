import { parentPort } from 'node:worker_threads';
import { readFileSync } from 'node:fs';

interface WorkerMessage {
	readonly files: readonly string[];
	readonly pattern: string;
	readonly flags: string;
	readonly isLiteral: boolean;
	readonly ignoreCase: boolean;
	readonly invertMatch: boolean;
	readonly maxCount: number | undefined;
	readonly filesWithoutMatch: boolean;
}

interface MatchInfo {
	readonly line: string;
	readonly lineNumber: number;
	readonly columnStart: number;
	readonly columnEnd: number;
}

interface SearchResult {
	readonly filePath: string;
	readonly matches: readonly MatchInfo[];
	readonly matchCount: number;
}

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

const searchContent = (
	content: string,
	regex: RegExp,
	isLiteral: boolean,
	ignoreCase: boolean,
	pattern: string,
	invertMatch: boolean,
	maxCount: number | undefined,
): readonly MatchInfo[] => {
	if (invertMatch) {
		const matches: MatchInfo[] = [];
		let pos = 0;
		let lineNum = 1;
		while (pos <= content.length) {
			const nextNl = content.indexOf('\n', pos);
			const lineEnd = nextNl === -1 ? content.length : nextNl;
			const line = content.substring(pos, lineEnd);
			regex.lastIndex = 0;
			if (!regex.test(line)) {
				matches.push({ line, lineNumber: lineNum, columnStart: 0, columnEnd: 0 });
				if (maxCount !== undefined && matches.length >= maxCount) break;
			}
			if (nextNl === -1) break;
			pos = lineEnd + 1;
			lineNum++;
		}
		return matches;
	}

	if (isLiteral) {
		return searchLiteral(content, pattern, ignoreCase, maxCount);
	}

	regex.lastIndex = 0;
	if (!regex.test(content)) return [];

	const matches: MatchInfo[] = [];
	let pos = 0;
	let lineNum = 1;

	while (pos <= content.length) {
		const nextNl = content.indexOf('\n', pos);
		const lineEnd = nextNl === -1 ? content.length : nextNl;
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

		if (nextNl === -1) break;
		pos = lineEnd + 1;
		lineNum++;
	}

	return matches;
};

parentPort?.on('message', (msg: WorkerMessage) => {
	const regex = new RegExp(msg.pattern, msg.flags);
	const results: SearchResult[] = [];

	for (let i = 0; i < msg.files.length; i++) {
		const filePath = msg.files[i]!;
		let content: string;
		try {
			content = readFileSync(filePath, 'utf-8');
		} catch {
			continue;
		}

		if (!content) {
			if (msg.filesWithoutMatch) {
				results.push({ filePath, matches: [], matchCount: 0 });
			}
			continue;
		}

		const matches = searchContent(
			content, regex, msg.isLiteral, msg.ignoreCase,
			msg.pattern, msg.invertMatch, msg.maxCount,
		);

		if (matches.length === 0) {
			if (msg.filesWithoutMatch) {
				results.push({ filePath, matches: [], matchCount: 0 });
			}
			continue;
		}

		if (msg.filesWithoutMatch) continue;

		results.push({ filePath, matches, matchCount: matches.length });
	}

	parentPort?.postMessage(results);
});
