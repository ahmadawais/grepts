import pc from 'picocolors';
import type { SearchOptions, SearchResult, SearchStats } from './types.js';

const formatMatchHighlight = (
	line: string,
	regex: RegExp,
	useColor: boolean,
): string => {
	if (!useColor) return line;

	regex.lastIndex = 0;
	return line.replace(regex, (match) => pc.red(pc.bold(match)));
};

const formatFilePath = (filePath: string, useColor: boolean): string => {
	if (!useColor) return filePath;
	return pc.magenta(filePath);
};

const formatLineNumber = (lineNumber: number, useColor: boolean): string => {
	if (!useColor) return String(lineNumber);
	return pc.green(String(lineNumber));
};

export const formatResult = (
	result: SearchResult,
	options: SearchOptions,
	regex: RegExp,
	multipleFiles: boolean,
): string => {
	const lines: string[] = [];
	const useColor = options.color;

	// --count mode
	if (options.count) {
		const prefix = multipleFiles
			? `${formatFilePath(result.filePath, useColor)}:`
			: '';
		lines.push(`${prefix}${result.matchCount}`);
		return lines.join('\n');
	}

	// --files-with-matches mode
	if (options.filesWithMatches) {
		lines.push(formatFilePath(result.filePath, useColor));
		return lines.join('\n');
	}

	// --files-without-match mode
	if (options.filesWithoutMatch) {
		lines.push(formatFilePath(result.filePath, useColor));
		return lines.join('\n');
	}

	// Default mode
	for (const match of result.matches) {
		const parts: string[] = [];

		if (multipleFiles) {
			parts.push(`${formatFilePath(result.filePath, useColor)}:`);
		}

		if (options.lineNumber) {
			parts.push(`${formatLineNumber(match.lineNumber, useColor)}:`);
		}

		const highlighted = formatMatchHighlight(match.line, regex, useColor);
		parts.push(highlighted);

		lines.push(parts.join(''));
	}

	return lines.join('\n');
};

export const formatStats = (stats: SearchStats, useColor: boolean): string => {
	const duration = stats.durationMs.toFixed(1);
	const line = `${stats.totalMatches} matches in ${stats.filesMatched} files (${stats.filesSearched} searched) in ${duration}ms`;

	if (!useColor) return line;
	return pc.dim(line);
};
