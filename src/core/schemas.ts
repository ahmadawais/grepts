import { z } from 'zod';

export const searchOptionsSchema = z.object({
	pattern: z.string().min(1),
	paths: z.array(z.string()).default(['./']),
	ignoreCase: z.boolean().default(false),
	lineNumber: z.boolean().default(true),
	count: z.boolean().default(false),
	filesWithMatches: z.boolean().default(false),
	filesWithoutMatch: z.boolean().default(false),
	wordRegexp: z.boolean().default(false),
	fixedStrings: z.boolean().default(false),
	glob: z.string().optional(),
	hidden: z.boolean().default(false),
	maxDepth: z.number().positive().optional(),
	maxCount: z.number().positive().optional(),
	context: z.number().nonnegative().default(0),
	beforeContext: z.number().nonnegative().default(0),
	afterContext: z.number().nonnegative().default(0),
	invertMatch: z.boolean().default(false),
	multiline: z.boolean().default(false),
	respectGitignore: z.boolean().default(true),
	color: z.boolean().default(true),
	quiet: z.boolean().default(false),
});

export const matchInfoSchema = z.object({
	line: z.string(),
	lineNumber: z.number().positive(),
	columnStart: z.number().nonnegative(),
	columnEnd: z.number().nonnegative(),
});

export const searchResultSchema = z.object({
	filePath: z.string(),
	matches: z.array(matchInfoSchema),
	matchCount: z.number().nonnegative(),
});
