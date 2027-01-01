import { z } from 'zod';

const envSchema = z.object({
	VITE_BACKEND_URL: z.string().default('/api'),
	VITE_DEFAULT_CHAIN_ID: z.coerce.number().default(84532),
	VITE_ANVIL_RPC_URL: z.string().default('http://127.0.0.1:8545'),
	VITE_BASE_SEPOLIA_RPC_URL: z.string().default('https://sepolia.base.org'),
	VITE_SEPOLIA_RPC_URL: z.string().optional(),
	VITE_MAINNET_RPC_URL: z.string().optional(),
	VITE_STELLAR_RPC_URL: z.string().optional(),
	// Horizon (not Soroban RPC) base URL, used to poll transaction status
	// after submission (#1082). Public endpoints are stable per network, so
	// unlike VITE_STELLAR_RPC_URL this has a safe default rather than failing
	// closed.
	VITE_HORIZON_URL: z.string().optional(),
	VITE_STELLAR_NETWORK: z.enum(['mainnet', 'testnet']).default('testnet'),
	VITE_CREATOR_KEYS_CONTRACT_ID: z.string().optional(),
	// Key rental contract (#1360). Leave unset to show rentals as not yet live
	// and keep every rental action disabled.
	VITE_KEY_RENTAL_CONTRACT_ID: z.string().optional(),
	// WebSocket endpoint broadcasting real-time key-price updates (#1115).
	// Leave unset to disable the live feed — charts fall back to polled data.
	VITE_WEBSOCKET_URL: z.string().optional(),
	// Comma-separated wallet addresses that may access the admin safety panel.
	// Leaving this unset fails closed and hides the panel.
	VITE_ADMIN_WALLETS: z.string().optional(),
	// Comma-separated wallet addresses allowed to deploy new creator keys
	// through the key factory (#959). Leaving this unset fails closed and hides
	// the deployment wizard.
	VITE_KEY_FACTORY_WHITELIST: z.string().optional(),
	// Embedded (passkey/email) wallets (#1477): transactions moving more than
	// this many XLM, or an amount the client cannot read, need a fresh passkey
	// confirmation. The server must enforce its own limit as well.
	VITE_EMBEDDED_REAUTH_THRESHOLD_XLM: z.coerce.number().nonnegative().default(100),
	// Demo mode (#1559) for development and preview builds. Features listed in
	// `src/constants/demoData.ts` still run on stub or simulated data; outside
	// demo mode their actions that move funds stay disabled. Leave unset (off)
	// in production. Ignored when VITE_STELLAR_NETWORK is `mainnet`.
	VITE_DEMO_MODE: z.preprocess(
		value => (value === '' ? undefined : value),
		z.stringbool().default(false)
	),
	// Maximum value-parity deviation, in basis points, tolerated between the two
	// legs of an atomic swap proposal (#1650). Proposals above this are blocked
	// client-side. Leave unset to use the built-in 500 bps (5%) default.
	VITE_MAX_PARITY_DEVIATION_BPS: z.preprocess(
		value => (value === '' ? undefined : value),
		z.coerce.number().nonnegative().max(10_000).optional()
	),
	// UTM configuration for share links. Optional — when not provided, share URLs remain unchanged.
	VITE_UTM_SOURCE: z.string().optional(),
	VITE_UTM_MEDIUM: z.string().optional(),
	VITE_UTM_CAMPAIGN: z.string().optional(),
	VITE_UTM_TERM: z.string().optional(),
	VITE_UTM_CONTENT: z.string().optional(),
});

export const env = envSchema.parse({
	VITE_BACKEND_URL: import.meta.env.VITE_BACKEND_URL,
	VITE_DEFAULT_CHAIN_ID: import.meta.env.VITE_DEFAULT_CHAIN_ID,
	VITE_ANVIL_RPC_URL: import.meta.env.VITE_ANVIL_RPC_URL,
	VITE_BASE_SEPOLIA_RPC_URL: import.meta.env.VITE_BASE_SEPOLIA_RPC_URL,
	VITE_SEPOLIA_RPC_URL: import.meta.env.VITE_SEPOLIA_RPC_URL,
	VITE_MAINNET_RPC_URL: import.meta.env.VITE_MAINNET_RPC_URL,
	VITE_STELLAR_RPC_URL: import.meta.env.VITE_STELLAR_RPC_URL,
	VITE_HORIZON_URL: import.meta.env.VITE_HORIZON_URL,
	VITE_STELLAR_NETWORK: import.meta.env.VITE_STELLAR_NETWORK,
	VITE_CREATOR_KEYS_CONTRACT_ID: import.meta.env.VITE_CREATOR_KEYS_CONTRACT_ID,
	VITE_KEY_RENTAL_CONTRACT_ID: import.meta.env.VITE_KEY_RENTAL_CONTRACT_ID,
	VITE_WEBSOCKET_URL: import.meta.env.VITE_WEBSOCKET_URL,
	VITE_ADMIN_WALLETS: import.meta.env.VITE_ADMIN_WALLETS,
	VITE_KEY_FACTORY_WHITELIST: import.meta.env.VITE_KEY_FACTORY_WHITELIST,
	VITE_EMBEDDED_REAUTH_THRESHOLD_XLM: import.meta.env.VITE_EMBEDDED_REAUTH_THRESHOLD_XLM,
	VITE_DEMO_MODE: import.meta.env.VITE_DEMO_MODE,
	VITE_MAX_PARITY_DEVIATION_BPS: import.meta.env.VITE_MAX_PARITY_DEVIATION_BPS,
	VITE_UTM_SOURCE: import.meta.env.VITE_UTM_SOURCE,
	VITE_UTM_MEDIUM: import.meta.env.VITE_UTM_MEDIUM,
	VITE_UTM_CAMPAIGN: import.meta.env.VITE_UTM_CAMPAIGN,
	VITE_UTM_TERM: import.meta.env.VITE_UTM_TERM,
	VITE_UTM_CONTENT: import.meta.env.VITE_UTM_CONTENT,
});
