import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import CreatorProfileSocialLinks from '../CreatorProfileSocialLinks';

describe('CreatorProfileSocialLinks (#1628)', () => {
	afterEach(cleanup);

	it('renders nothing when the creator published no links', () => {
		render(<CreatorProfileSocialLinks links={[]} />);
		expect(screen.queryByRole('list')).not.toBeInTheDocument();
	});

	it('renders each published link safely and in order', () => {
		render(
			<CreatorProfileSocialLinks
				links={[
					{ platform: 'twitter', label: '@ada', url: 'https://x.com/ada' },
					{
						platform: 'website',
						label: 'ada.dev',
						url: 'https://ada.dev',
					},
					{
						platform: 'discord',
						label: 'Discord',
						url: 'https://discord.gg/ada',
					},
				]}
			/>
		);
		const links = screen.getAllByRole('link');
		expect(
			links.map(link => [link.textContent, link.getAttribute('href')])
		).toEqual([
			['@ada', 'https://x.com/ada'],
			['ada.dev', 'https://ada.dev'],
			['Discord', 'https://discord.gg/ada'],
		]);
		for (const link of links) {
			expect(link).toHaveAttribute('target', '_blank');
			expect(link).toHaveAttribute('rel', 'noreferrer noopener');
		}
	});
});
