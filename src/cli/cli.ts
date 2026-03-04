import { Command, Option } from 'commander';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { searchOptionsSchema, search, buildRegex, formatResult, formatStats } from '../core/index.js';
import type { SearchStats } from '../core/index.js';

const getVersion = (): string => {
	try {
		const __filename = fileURLToPath(import.meta.url);
		const __dirname = dirname(__filename);
		// Try multiple paths since we might be in dist/ or src/
		const paths = [
			join(__dirname, '..', 'package.json'),
			join(__dirname, 'package.json'),
		];
		for (const p of paths) {
			try {
				const pkg = JSON.parse(readFileSync(p, 'utf-8')) as { version: string };
				return pkg.version;
			} catch {
				continue;
			}
		}
	} catch {
		// fallback
	}
	return '0.0.1';
};

const BANNER = `
  ██████  ██████  ███████ ██████  ████████ ███████
 ██       ██   ██ ██      ██   ██    ██    ██
 ██   ███ ██████  █████   ██████     ██    ███████
 ██    ██ ██   ██ ██      ██         ██         ██
  ██████  ██   ██ ███████ ██         ██    ███████
`;

export const createCli = (): Command => {
	const program = new Command();

	program
		.name('grepts')
		.description('A fast TypeScript grep tool — ripgrep reimagined')
		.version(getVersion(), '-v, --version')
		.argument('<pattern>', 'regex pattern to search for')
		.argument('[paths...]', 'files or directories to search', ['.'])
		.option('-i, --ignore-case', 'case insensitive search', false)
		.option('-n, --line-number', 'show line numbers', true)
		.option('-c, --count', 'only show count of matches per file', false)
		.option('-l, --files-with-matches', 'only show files with matches', false)
		.option('--files-without-match', 'only show files without matches', false)
		.option('-w, --word-regexp', 'match whole words only', false)
		.option('-F, --fixed-strings', 'treat pattern as literal string', false)
		.option('-g, --glob <pattern>', 'include files matching glob')
		.option('--hidden', 'search hidden files/dirs', false)
		.option('--max-depth <n>', 'max directory depth', parseInt)
		.option('-m, --max-count <n>', 'max matches per file', parseInt)
		.option('-C, --context <n>', 'lines of context', parseInt)
		.option('-B, --before-context <n>', 'lines before match', parseInt)
		.option('-A, --after-context <n>', 'lines after match', parseInt)
		.option('--invert-match', 'select non-matching lines', false)
		.option('-U, --multiline', 'multiline matching', false)
		.option('--no-ignore', 'do not respect .gitignore')
		.option('--color', 'force colors', true)
		.option('--no-color', 'disable colors')
		.option('-q, --quiet', 'suppress output', false)
		.option('--banner', 'show ASCII art banner', false)
		.addOption(new Option('--local').hideHelp())
		.action((pattern: string, paths: string[], opts) => {
			if (opts.banner) {
				process.stdout.write(`${BANNER}\n`);
			}

			const parsed = searchOptionsSchema.safeParse({
				pattern,
				paths: paths.length > 0 ? paths : ['.'],
				ignoreCase: opts.ignoreCase,
				lineNumber: opts.lineNumber,
				count: opts.count,
				filesWithMatches: opts.filesWithMatches,
				filesWithoutMatch: opts.filesWithoutMatch,
				wordRegexp: opts.wordRegexp,
				fixedStrings: opts.fixedStrings,
				glob: opts.glob,
				hidden: opts.hidden,
				maxDepth: opts.maxDepth,
				maxCount: opts.maxCount,
				context: opts.context ?? 0,
				beforeContext: opts.beforeContext ?? 0,
				afterContext: opts.afterContext ?? 0,
				invertMatch: opts.invertMatch,
				multiline: opts.multiline,
				respectGitignore: opts.ignore !== false,
				color: opts.color !== false,
				quiet: opts.quiet,
			});

			if (!parsed.success) {
				process.stderr.write(`Error: ${parsed.error.message}\n`);
				process.exit(2);
				return;
			}

			const options = parsed.data;
			const startTime = performance.now();
			const results = search(options);
			const endTime = performance.now();

			if (options.quiet) {
				process.exit(results.length > 0 ? 0 : 1);
				return;
			}

			const regex = buildRegex(options);
			const multipleFiles = results.length > 1 || options.paths.length > 1;

			for (const result of results) {
				const output = formatResult(result, options, regex, multipleFiles);
				if (output) {
					process.stdout.write(`${output}\n`);
				}
			}

			// Show stats on stderr
			const stats: SearchStats = {
				filesSearched: 0, // We don't track this in current impl
				filesMatched: results.length,
				totalMatches: results.reduce((sum, r) => sum + r.matchCount, 0),
				durationMs: endTime - startTime,
			};

			if (!options.count && !options.filesWithMatches && !options.filesWithoutMatch) {
				process.stderr.write(`${formatStats(stats, options.color)}\n`);
			}

			if (results.length === 0) {
				process.exit(1);
			}
		});

	return program;
};

// Only run if this is the main module
const isMainModule = (): boolean => {
	try {
		const mainUrl = fileURLToPath(import.meta.url);
		return process.argv[1] === mainUrl || process.argv[1]?.endsWith('/cli.js') === true;
	} catch {
		return true;
	}
};

if (isMainModule()) {
	const cli = createCli();
	cli.parse();
}
