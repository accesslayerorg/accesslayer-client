import { describe, expect, it, vi } from 'vitest';
import {
	BUILD_COMMIT,
	BUILD_VERSION,
	buildInfo,
	checkLatestDeployedBuild,
	resolveBuildInfo,
	warnIfBuildOutdated,
} from '../buildInfo.utils';

describe('buildInfo (#1569)', () => {
	it('has version and commit defined in the build', () => {
		expect(__APP_VERSION__).toBeDefined();
		expect(__APP_COMMIT__).toBeDefined();
		expect(BUILD_VERSION).toBe(__APP_VERSION__);
		expect(BUILD_COMMIT).toBe(__APP_COMMIT__);
		expect(buildInfo.label).toContain(BUILD_VERSION);
	});

	it('labels a production build with the short commit', () => {
		const info = resolveBuildInfo('1.2.3', 'abc1234def5678', false);
		expect(info).toEqual({
			version: '1.2.3',
			commit: 'abc1234def5678',
			shortCommit: 'abc1234',
			isDevelopment: false,
			label: 'v1.2.3 (abc1234)',
		});
	});

	it('shows a clear development marker for local builds', () => {
		expect(resolveBuildInfo('0.0.0', undefined, true).label).toBe(
			'v0.0.0 (dev)'
		);
		expect(resolveBuildInfo(undefined, '', false).label).toBe('v0.0.0 (dev)');
		expect(resolveBuildInfo('0.0.0', 'abc1234def5678', true).label).toBe(
			'v0.0.0 (abc1234) dev'
		);
	});

	it('warns when the running build differs from the latest deployed build', () => {
		const warn = vi.fn();
		const current = resolveBuildInfo('1.2.3', 'abc1234def5678', false);
		expect(
			warnIfBuildOutdated(
				{ version: '1.2.4', commit: 'fff0000aaa1111' },
				current,
				warn
			)
		).toBe(true);
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0][0]).toContain('v1.2.3 (abc1234)');
		expect(warn.mock.calls[0][0]).toContain('v1.2.4 (fff0000)');
	});

	it('stays quiet when the build matches, is local, or latest is unknown', () => {
		const warn = vi.fn();
		const current = resolveBuildInfo('1.2.3', 'abc1234def5678', false);
		expect(
			warnIfBuildOutdated(
				{ version: '1.2.3', commit: 'abc1234def5678' },
				current,
				warn
			)
		).toBe(false);
		expect(
			warnIfBuildOutdated(
				{ version: '9.9.9', commit: 'fff0000aaa1111' },
				resolveBuildInfo('0.0.0', undefined, true),
				warn
			)
		).toBe(false);
		expect(warnIfBuildOutdated(null, current, warn)).toBe(false);
		expect(warnIfBuildOutdated({}, current, warn)).toBe(false);
		expect(warn).not.toHaveBeenCalled();
	});

	it('checks version.json and stays silent on fetch failure', async () => {
		const warn = vi.fn();
		const current = resolveBuildInfo('1.2.3', 'abc1234def5678', false);
		const fetchOk = vi.fn().mockResolvedValue({
			ok: true,
			json: () =>
				Promise.resolve({ version: '1.2.4', commit: 'fff0000aaa1111' }),
		});
		await expect(
			checkLatestDeployedBuild(
				fetchOk as unknown as typeof fetch,
				current,
				warn
			)
		).resolves.toBe(true);
		expect(fetchOk).toHaveBeenCalledWith('/version.json', {
			cache: 'no-store',
		});

		const fetchDown = vi.fn().mockRejectedValue(new Error('offline'));
		await expect(
			checkLatestDeployedBuild(
				fetchDown as unknown as typeof fetch,
				current,
				warn
			)
		).resolves.toBe(false);
		expect(warn).toHaveBeenCalledTimes(1);
	});
});
