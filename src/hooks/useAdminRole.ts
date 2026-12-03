import { useStellarWallet } from '@/hooks/useStellarWallet';
import { isAdminWallet } from '@/utils/adminAccess';

/** Admin access for the connected wallet, derived from the configured allowlist. */
export function useAdminRole() {
	const { address, isConnected, loading } = useStellarWallet();

	return {
		isAdminWallet: isConnected && isAdminWallet(address),
		loading,
	};
}

export default useAdminRole;
