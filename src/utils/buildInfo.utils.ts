/**
 * Build identity injected at build time by Vite `define`
 * (see `vite.config.ts`). The values come from `package.json` and the
 * local git checkout or CI environment, so producing them needs no
 * network access. Anything missing falls back to a clear development
 * marker instead of a blank or made-up value.
 */

export interface BuildInfo {
	version: string;
	commit: string;
	shortCommit: string;
	isDevelopment: boolean;
	/** Human readable label, for example `v1.2.3 (abc1234)` or `v0.0.0 (dev)`. */
	label: string;
}

export const DEVELOPMENT_COMMIT = 'dev';

function clean(value: string | undefined): string {
	const trimmed = value?.trim() ?? '';
	return trimmed === 'undefined' || trimmed === 'null' ? '' : trimmed;
}

export function resolveBuildInfo(
	rawVersion: string | undefined,
	rawCommit: string | undefined,
	isDevMode: boolean
): BuildInfo {
	const version = clean(rawVersion) || '0.0.0';
	const commit = clean(rawCommit) || DEVELOPMENT_COMMIT;
	const shortCommit =
		commit === DEVELOPMENT_COMMIT ? DEVELOPMENT_COMMIT : commit.slice(0, 7);
	const isDevelopment = isDevMode || commit === DEVELOPMENT_COMMIT;
	const label = `v${version} (${shortCommit})${isDevelopment && shortCommit !== DEVELOPMENT_COMMIT ? ' dev' : ''}`;

	return { version, commit, shortCommit, isDevelopment, label };
}

export const buildInfo: BuildInfo = resolveBuildInfo(
	typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : undefined,
	typeof __APP_COMMIT__ !== 'undefined' ? __APP_COMMIT__ : undefined,
	import.meta.env?.DEV ?? false
);

export const BUILD_VERSION = buildInfo.version;
export const BUILD_COMMIT = buildInfo.commit;

export interface LatestBuildInfo {
	version?: unknown;
	commit?: unknown;
}

type WarnFn = (message: string) => void;

/**
 * Warns when the running build is not the latest deployed build.
 * Local and development builds never warn, and a missing or unreadable
 * latest value stays quiet so this can never break the app.
 */
export function warnIfBuildOutdated(
	latest: LatestBuildInfo | null | undefined,
	current: BuildInfo = buildInfo,
	warn: WarnFn = message => console.warn(message)
): boolean {
	if (!latest || current.isDevelopment) return false;

	const latestVersion =
		typeof latest.version === 'string' ? clean(latest.version) : '';
	const latestCommit =
		typeof latest.commit === 'string' ? clean(latest.commit) : '';

	if (!latestVersion && !latestCommit) return false;
	if (latestCommit === DEVELOPMENT_COMMIT) return false;

	const commitDiffers = latestCommit !== '' && latestCommit !== current.commit;
	const versionDiffers =
		latestVersion !== '' && latestVersion !== current.version;

	if (!commitDiffers && !versionDiffers) return false;

	const latestLabel = resolveBuildInfo(
		latestVersion || current.version,
		latestCommit || current.commit,
		false
	).label;
	warn(
		`[build] Running ${current.label}, but the latest deployed build is ${latestLabel}. Refresh to update.`
	);
	return true;
}

/**
 * Fetches the `version.json` emitted next to the deployed bundle and
 * warns if this tab is running an older build, for example from a
 * cached service worker. Failures are silent.
 */
export async function checkLatestDeployedBuild(
	fetchFn: typeof fetch = fetch,
	current: BuildInfo = buildInfo,
	warn?: WarnFn
): Promise<boolean> {
	if (current.isDevelopment) return false;
	try {
		const response = await fetchFn('/version.json', {
			cache: 'no-store',
		});
		if (!response.ok) return false;
		const latest = (await response.json()) as LatestBuildInfo;
		return warnIfBuildOutdated(latest, current, warn);
	} catch {
		return false;
	}
}
