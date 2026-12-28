#!/usr/bin/env node
/**
 * Fails when a workflow uses an action by a movable tag or branch instead of
 * a full 40-character commit SHA, when a pin has no version comment, or when
 * a workflow does not declare `permissions` (#1608).
 * See docs/github-actions-security.md.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = '.github/workflows';
const USES = /^\s*-?\s*uses:\s*([^\s#]+)\s*(#\s*(\S+))?/;
const problems = [];

for (const file of readdirSync(DIR).filter(name => /\.ya?ml$/.test(name))) {
	const path = join(DIR, file);
	const text = readFileSync(path, 'utf8');

	if (!/^permissions:/m.test(text)) {
		problems.push(`${path}: missing top-level "permissions:" block`);
	}

	text.split('\n').forEach((line, index) => {
		const match = USES.exec(line);
		if (!match) return;
		const [, ref, , version] = match;
		// Local actions and Docker images pinned by digest are allowed.
		if (ref.startsWith('./') || /^docker:\/\/.+@sha256:[0-9a-f]{64}$/.test(ref)) return;

		const at = ref.lastIndexOf('@');
		const sha = at === -1 ? '' : ref.slice(at + 1);
		if (!/^[0-9a-f]{40}$/.test(sha)) {
			problems.push(`${path}:${index + 1}: "${ref}" is not pinned to a full commit SHA`);
		} else if (!version) {
			problems.push(`${path}:${index + 1}: "${ref}" needs a "# vX.Y.Z" version comment`);
		}
	});
}

if (problems.length > 0) {
	console.error('check-pinned-actions:');
	for (const problem of problems) console.error(`  ${problem}`);
	process.exit(1);
}
console.log('check-pinned-actions: all actions are pinned and every workflow declares permissions.');
