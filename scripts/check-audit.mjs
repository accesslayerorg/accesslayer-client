#!/usr/bin/env node
/**
 * Dependency audit gate (#1609).
 *
 * Runs `pnpm audit` and fails when a high or critical advisory is found that
 * is not covered by a valid exception in `.github/audit-exceptions.json`.
 *
 * Every exception must name the advisory (GHSA id), the package, a reason,
 * the date it was added and an expiry date. Expired exceptions fail the
 * check, so each one is revisited. See docs/dependency-management.md.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const EXCEPTIONS_FILE = '.github/audit-exceptions.json';
const BLOCKING = new Set(['high', 'critical']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function runAudit() {
	try {
		return execFileSync('pnpm', ['audit', '--json'], {
			encoding: 'utf8',
			maxBuffer: 64 * 1024 * 1024,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
	} catch (error) {
		// pnpm audit exits non-zero when it finds advisories; the JSON report
		// is still on stdout.
		if (error.stdout) return error.stdout;
		throw error;
	}
}

function loadExceptions() {
	if (!existsSync(EXCEPTIONS_FILE)) return { exceptions: [], problems: [] };
	const raw = JSON.parse(readFileSync(EXCEPTIONS_FILE, 'utf8'));
	const list = Array.isArray(raw.exceptions) ? raw.exceptions : [];
	const problems = [];
	const today = new Date().toISOString().slice(0, 10);

	for (const entry of list) {
		const label = entry.id ?? '(missing id)';
		if (!entry.id) problems.push(`${label}: missing "id" (GHSA id)`);
		if (!entry.package) problems.push(`${label}: missing "package"`);
		if (!entry.reason || entry.reason.trim().length < 10) {
			problems.push(`${label}: "reason" must explain why the advisory is accepted`);
		}
		if (!DATE.test(entry.addedOn ?? '')) {
			problems.push(`${label}: "addedOn" must be YYYY-MM-DD`);
		}
		if (!DATE.test(entry.expiresOn ?? '')) {
			problems.push(`${label}: "expiresOn" must be YYYY-MM-DD`);
		} else if (entry.expiresOn < today) {
			problems.push(`${label}: exception expired on ${entry.expiresOn}; upgrade or renew it`);
		}
	}
	return { exceptions: list, problems };
}

let report;
try {
	report = JSON.parse(runAudit());
} catch (error) {
	console.error('check-audit: could not read the pnpm audit report.');
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}

const { exceptions, problems } = loadExceptions();
const excepted = new Set(
	exceptions
		.filter(entry => entry.expiresOn >= new Date().toISOString().slice(0, 10))
		.map(entry => entry.id)
);

const advisories = Object.values(report.advisories ?? {});
const blocking = advisories.filter(
	advisory =>
		BLOCKING.has(advisory.severity) &&
		!excepted.has(advisory.github_advisory_id)
);

const foundIds = new Set(advisories.map(advisory => advisory.github_advisory_id));
const stale = exceptions.filter(entry => entry.id && !foundIds.has(entry.id));

if (stale.length > 0) {
	console.warn('check-audit: these exceptions no longer match any advisory and can be removed:');
	for (const entry of stale) console.warn(`  ${entry.id} (${entry.package})`);
}

if (problems.length > 0) {
	console.error(`check-audit: invalid entries in ${EXCEPTIONS_FILE}:`);
	for (const problem of problems) console.error(`  ${problem}`);
}

if (blocking.length > 0) {
	console.error('check-audit: high or critical advisories without an exception:');
	for (const advisory of blocking) {
		console.error(
			`  [${advisory.severity}] ${advisory.module_name} ${advisory.github_advisory_id} – ${advisory.title} (fixed in ${advisory.patched_versions})`
		);
	}
}

if (problems.length > 0 || blocking.length > 0) process.exit(1);

const counts = report.metadata?.vulnerabilities ?? {};
console.log(
	`check-audit: no unexcepted high/critical advisories (high: ${counts.high ?? 0}, critical: ${counts.critical ?? 0}, excepted: ${excepted.size}).`
);
