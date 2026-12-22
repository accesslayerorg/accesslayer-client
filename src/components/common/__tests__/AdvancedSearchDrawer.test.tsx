import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdvancedSearchDrawer from '../AdvancedSearchDrawer';
import {
	EMPTY_DISCOVERY_FILTERS,
	type DiscoveryFilters,
} from '@/utils/advancedSearch.utils';

function renderDrawer(
	filters: DiscoveryFilters = EMPTY_DISCOVERY_FILTERS,
	open = true
) {
	const props = {
		onOpenChange: vi.fn(),
		onApply: vi.fn(),
		onClearAll: vi.fn(),
	};
	render(<AdvancedSearchDrawer open={open} filters={filters} {...props} />);
	return { user: userEvent.setup(), ...props };
}

const range = (name: RegExp) => within(screen.getByRole('region', { name }));
const apply = () => screen.getByRole('button', { name: 'Apply filters' });

describe('AdvancedSearchDrawer (#1624)', () => {
	afterEach(cleanup);

	it('renders nothing while closed', () => {
		renderDrawer(undefined, false);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('applies every filter at once and closes', async () => {
		const { user, onApply, onOpenChange } = renderDrawer();
		await user.type(range(/price range/i).getByLabelText('Min'), '1.5');
		await user.type(range(/price range/i).getByLabelText('Max'), '10');
		await user.type(range(/24h volume/i).getByLabelText('Min'), '100');
		await user.type(range(/24h volume/i).getByLabelText('Max'), '900');
		await user.type(screen.getByLabelText('Minimum reputation score'), '400');
		await user.selectOptions(screen.getByLabelText('Fee tier'), 'elevated');
		await user.click(screen.getByLabelText('Supply capped'));
		expect(onApply).not.toHaveBeenCalled();

		await user.click(apply());

		expect(onApply).toHaveBeenCalledExactlyOnceWith({
			minPrice: 1.5,
			maxPrice: 10,
			minVolume: 100,
			maxVolume: 900,
			minReputation: 400,
			feeTier: 'elevated',
			supplyCappedOnly: true,
		});
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('starts from the applied filters and drops cleared ones', async () => {
		const { user, onApply } = renderDrawer({
			minPrice: 2,
			feeTier: 'premium',
			supplyCappedOnly: false,
		});
		const min = range(/price range/i).getByLabelText('Min');
		expect(min).toHaveValue(2);
		expect(screen.getByLabelText('Fee tier')).toHaveValue('premium');

		await user.clear(min);
		await user.selectOptions(screen.getByLabelText('Fee tier'), '');
		await user.click(apply());
		expect(onApply).toHaveBeenCalledWith({ supplyCappedOnly: false });
	});

	it('caps reputation at its maximum', async () => {
		const { user } = renderDrawer();
		const reputation = screen.getByLabelText('Minimum reputation score');
		await user.type(reputation, '5000');
		expect(reputation).toHaveValue(1000);
	});

	it('ignores a negative value', async () => {
		const { user, onApply } = renderDrawer();
		await user.click(range(/price range/i).getByLabelText('Min'));
		await user.paste('-5');
		await user.click(apply());
		expect(onApply).toHaveBeenCalledWith({ supplyCappedOnly: false });
	});

	it('clears everything and closes without applying', async () => {
		const { user, onApply, onClearAll, onOpenChange } = renderDrawer({
			minPrice: 2,
			supplyCappedOnly: true,
		});
		await user.click(screen.getByRole('button', { name: 'Clear All' }));
		expect(onClearAll).toHaveBeenCalledOnce();
		expect(onApply).not.toHaveBeenCalled();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('closes on Escape without applying the draft', async () => {
		const { user, onApply, onOpenChange } = renderDrawer();
		await user.type(range(/price range/i).getByLabelText('Min'), '3');
		await user.keyboard('{Escape}');
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onApply).not.toHaveBeenCalled();
	});
});
