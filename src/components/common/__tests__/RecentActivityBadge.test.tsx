import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import RecentActivityBadge from '../RecentActivityBadge';

describe('RecentActivityBadge (#1628)', () => {
	afterEach(cleanup);

	it('explains the activity dot in text and on hover', () => {
		render(<RecentActivityBadge className="ml-2" />);
		const badge = screen.getByTitle('Recently active');
		expect(badge).toHaveClass('ml-2');
		expect(screen.getByText('Active')).toBeInTheDocument();
		expect(screen.getByText('Recently active')).toHaveClass('sr-only');
	});
});
