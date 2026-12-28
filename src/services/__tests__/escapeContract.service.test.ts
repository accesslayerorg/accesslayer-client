import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	deriveEscapeEnabled,
	ESCAPE_AVAILABILITY_DELAY_MS,
	escapeContractService,
	getEscapeDelayMs,
	resolveEscapeAvailableAt,
	type EscapeStatus,
} from '../escapeContract.service';
import { TEST_CONTRACT_ADDRESS, TEST_STELLAR_ADDRESS } from '@/test/builders';

const NOW = new Date('2026-06-01T00:00:00.000Z').getTime();

function baseStatus(overrides: Partial<EscapeStatus> = {}): EscapeStatus {
	return {
		protocolPaused: false,
		pauseStartedAt: null,
		escapeEnabled: false,
		escapeAvailableAt: null,
		escapeDelayMs: ESCAPE_AVAILABILITY_DELAY_MS,
		...overrides,
	};
}

describe('escapeContract helpers', () => {
	it('uses the explicit delay or the default when it is invalid', () => {
		expect(getEscapeDelayMs(baseStatus())).toBe(ESCAPE_AVAILABILITY_DELAY_MS);
		expect(getEscapeDelayMs(baseStatus({ escapeDelayMs: 0 }))).toBe(0);
		expect(getEscapeDelayMs(baseStatus({ escapeDelayMs: 5000 }))).toBe(5000);
		expect(getEscapeDelayMs(baseStatus({ escapeDelayMs: -1 }))).toBe(
			ESCAPE_AVAILABILITY_DELAY_MS
		);
	});

	it('resolves an explicit availability timestamp', () => {
		expect(
			resolveEscapeAvailableAt(
				baseStatus({ escapeAvailableAt: NOW, pauseStartedAt: NOW - 1 })
			)
		).toBe(NOW);
		expect(
			resolveEscapeAvailableAt(
				baseStatus({ escapeAvailableAt: new Date(NOW).toISOString() })
			)
		).toBe(NOW);
		expect(
			resolveEscapeAvailableAt(baseStatus({ escapeAvailableAt: 'nope' }))
		).toBeNull();
	});

	it('derives availability from the pause start plus the delay', () => {
		expect(
			resolveEscapeAvailableAt(baseStatus({ pauseStartedAt: null }))
		).toBeNull();
		expect(
			resolveEscapeAvailableAt(baseStatus({ pauseStartedAt: 'nope' }))
		).toBeNull();
		expect(
			resolveEscapeAvailableAt(
				baseStatus({
					pauseStartedAt: NOW - 1000,
					escapeDelayMs: 500,
				})
			)
		).toBe(NOW - 500);
		expect(
			resolveEscapeAvailableAt(
				baseStatus({ pauseStartedAt: new Date(NOW).toISOString() })
			)
		).toBe(NOW + ESCAPE_AVAILABILITY_DELAY_MS);
	});

	it('enables escape when the flag is set or the delay has elapsed', () => {
		expect(deriveEscapeEnabled(baseStatus(), NOW)).toBe(false);
		expect(
			deriveEscapeEnabled(baseStatus({ escapeEnabled: true }), NOW)
		).toBe(true);
		expect(
			deriveEscapeEnabled(
				baseStatus({ pauseStartedAt: NOW - 1000, escapeDelayMs: 500 }),
				NOW
			)
		).toBe(true);
		expect(
			deriveEscapeEnabled(
				baseStatus({ pauseStartedAt: NOW - 1000, escapeDelayMs: 500 }),
				NOW - 2000
			)
		).toBe(false);
	});
});

describe('escapeContractService', () => {
	beforeEach(() => {
		escapeContractService.resetEscapeStatus();
	});

	afterEach(() => {
		vi.useRealTimers();
		escapeContractService.resetEscapeStatus();
	});

	describe('getEscapeStatus', () => {
		it('returns the inactive default state', async () => {
			await expect(escapeContractService.getEscapeStatus()).resolves.toEqual(
				baseStatus()
			);
		});

		it('returns a copy of the stored state', async () => {
			const first = await escapeContractService.getEscapeStatus();
			first.protocolPaused = true;

			const second = await escapeContractService.getEscapeStatus();
			expect(second.protocolPaused).toBe(false);
		});

		it('derives escapeEnabled after the availability delay', async () => {
			escapeContractService.setEscapeStatus({
				protocolPaused: true,
				pauseStartedAt: NOW - ESCAPE_AVAILABILITY_DELAY_MS - 1,
				escapeEnabled: false,
			});

			const status = await escapeContractService.getEscapeStatus();
			expect(status.escapeEnabled).toBe(true);
			expect(status.pauseStartedAt).toBe(
				NOW - ESCAPE_AVAILABILITY_DELAY_MS - 1
			);
		});

		it('keeps escape disabled before the availability delay passes', async () => {
			vi.useFakeTimers();
			vi.setSystemTime(NOW);
			escapeContractService.setEscapeStatus({
				protocolPaused: true,
				pauseStartedAt: NOW - 1000,
				escapeDelayMs: ESCAPE_AVAILABILITY_DELAY_MS,
				escapeEnabled: false,
			});

			const status = await escapeContractService.getEscapeStatus();
			expect(status.escapeEnabled).toBe(false);
		});
	});

	describe('escape_redeem', () => {
		it('requires a key id', async () => {
			await expect(
				escapeContractService.escape_redeem({
					keyId: '',
					quantity: 1,
					address: TEST_STELLAR_ADDRESS,
				})
			).rejects.toThrow('A key id is required to redeem.');
		});

		it('requires a connected wallet address', async () => {
			await expect(
				escapeContractService.escape_redeem({
					keyId: TEST_CONTRACT_ADDRESS,
					quantity: 1,
					address: '',
				})
			).rejects.toThrow('Connect a wallet to redeem.');
		});

		it('requires a positive finite quantity', async () => {
			for (const quantity of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
				await expect(
					escapeContractService.escape_redeem({
						keyId: TEST_CONTRACT_ADDRESS,
						quantity,
						address: TEST_STELLAR_ADDRESS,
					})
				).rejects.toThrow('A positive quantity is required to redeem.');
			}
		});

		it('rejects when escape mode is not active', async () => {
			await expect(
				escapeContractService.escape_redeem({
					keyId: TEST_CONTRACT_ADDRESS,
					quantity: 1,
					address: TEST_STELLAR_ADDRESS,
				})
			).rejects.toThrow('Escape mode is not active.');
		});

		it('simulates signing latency and returns a transaction hash', async () => {
			vi.useFakeTimers();
			vi.setSystemTime(NOW);
			escapeContractService.setEscapeStatus({ escapeEnabled: true });

			let settled = false;
			const pending = escapeContractService
				.escape_redeem({
					keyId: TEST_CONTRACT_ADDRESS,
					quantity: 2,
					address: TEST_STELLAR_ADDRESS,
				})
				.then(result => {
					settled = true;
					return result;
				});

			await vi.advanceTimersByTimeAsync(799);
			expect(settled).toBe(false);

			await vi.advanceTimersByTimeAsync(1);
			const result = await pending;

			expect(result.success).toBe(true);
			expect(result.txHash).toMatch(/^0x[0-9a-f]{64}$/);
		});
	});

	describe('resetEscapeStatus', () => {
		it('restores the default inactive state after seeding', async () => {
			escapeContractService.setEscapeStatus({
				protocolPaused: true,
				pauseStartedAt: NOW - 1000,
				escapeEnabled: true,
				escapeAvailableAt: NOW,
				escapeDelayMs: 100,
			});
			const seeded = await escapeContractService.getEscapeStatus();
			expect(seeded.protocolPaused).toBe(true);
			expect(seeded.escapeEnabled).toBe(true);

			escapeContractService.resetEscapeStatus();

			await expect(escapeContractService.getEscapeStatus()).resolves.toEqual(
				baseStatus()
			);
		});
	});
});
