import { describe, it, expect, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { normalizeContentGateConfig } from '@/services/contentGate.service';
import {
	CreatorKeysContractService,
	normalizeContentAccessResult,
} from '@/services/creatorKeysContract.service';

vi.mock('@/utils/env.utils', () => ({
	env: {
		VITE_STELLAR_RPC_URL: 'https://soroban-testnet.stellar.org',
		VITE_CREATOR_KEYS_CONTRACT_ID:
			'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
		VITE_STELLAR_NETWORK: 'testnet',
	},
}));

const VALID_ADDRESS = Keypair.random().publicKey();

describe('content gate configuration (#1207)', () => {
	it('normalises a holder gate', () => {
		expect(normalizeContentGateConfig({ gateType: 'holder' })).toEqual({
			gateType: 'holder',
			thresholdAmount: null,
		});
	});

	it('normalises a subscriber gate from snake_case payloads', () => {
		expect(
			normalizeContentGateConfig({ gate_type: 'subscriber_required' })
		).toEqual({
			gateType: 'subscriber',
			thresholdAmount: null,
		});
	});

	it('reads the threshold amount from aliases', () => {
		expect(
			normalizeContentGateConfig({
				gate_type: 'threshold',
				threshold_amount: '7',
			})
		).toEqual({
			gateType: 'threshold',
			thresholdAmount: 7,
		});
	});

	it('treats a missing or unknown gate payload as no gate', () => {
		expect(normalizeContentGateConfig(null)).toEqual({
			gateType: 'none',
			thresholdAmount: null,
		});
		expect(normalizeContentGateConfig({ gateType: 'mystery' })).toEqual({
			gateType: 'none',
			thresholdAmount: null,
		});
	});
});

describe('check_access result normalisation (#1207)', () => {
	it('accepts a boolean contract result', () => {
		expect(normalizeContentAccessResult(true)).toEqual({ allowed: true });
		expect(normalizeContentAccessResult(false)).toEqual({ allowed: false });
	});

	it('accepts a struct contract result', () => {
		expect(
			normalizeContentAccessResult({
				has_access: true,
				reason: null,
				gate_type: 'holder',
			})
		).toEqual({
			allowed: true,
			reason: null,
			gateType: 'holder',
			thresholdAmount: null,
		});
	});

	it('fails closed for an empty contract result', () => {
		expect(normalizeContentAccessResult(null)).toEqual({
			allowed: false,
			reason: 'unavailable',
		});
	});

	it('runs the check_access contract read for the wallet', async () => {
		const checkAccess = vi
			.fn()
			.mockResolvedValue({ result: { allowed: true } });
		const factory = vi.fn().mockReturnValue({ check_access: checkAccess });
		const service = new CreatorKeysContractService(factory);

		const result = await service.check_access({
			creatorId: VALID_ADDRESS,
			walletAddress: VALID_ADDRESS,
		});

		expect(result.allowed).toBe(true);
		expect(factory).toHaveBeenCalled();
		expect(checkAccess).toHaveBeenCalledTimes(1);
	});

	it('fails closed when the contract has no check_access method', async () => {
		const factory = vi.fn().mockReturnValue({});
		const service = new CreatorKeysContractService(factory);

		await expect(
			service.check_access({
				creatorId: VALID_ADDRESS,
				walletAddress: VALID_ADDRESS,
			})
		).resolves.toEqual({ allowed: false, reason: 'unavailable' });
	});

	it('rejects an invalid wallet address', async () => {
		const service = new CreatorKeysContractService(
			vi.fn().mockReturnValue({ check_access: vi.fn() })
		);

		await expect(
			service.check_access({
				creatorId: VALID_ADDRESS,
				walletAddress: 'not-an-address',
			})
		).rejects.toThrow('Invalid wallet address.');
	});
});
