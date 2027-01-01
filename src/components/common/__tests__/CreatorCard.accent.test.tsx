import React from 'react';
import { screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { createCreatorAccentStyle, generatePalette } from '@/utils/accentPalette.utils';

describe('Creator accent scoping (#1488)', () => {
	it('generates scoped CSS variables for creator cards and pages without polluting root', async () => {
		// Use the raw RTL render so the global ThemeProvider wrapper does not
		// apply the default theme accent to the document root during this test.
		const { render } = await vi.importActual<
			typeof import('@testing-library/react')
		>('@testing-library/react');
		const creatorAccent = '#059669'; // Emerald
		const palette = generatePalette(creatorAccent);
		const scopedStyle = createCreatorAccentStyle(palette, 'light');

		expect(scopedStyle['--accent']).toBe('#059669');
		expect(scopedStyle['--color-accent']).toBe('#059669');
		expect(scopedStyle['--accent-text']).toBeDefined();
		expect(scopedStyle['--accent-foreground']).toBeDefined();

		const rootAccentBefore =
			document.documentElement.style.getPropertyValue('--accent');

		const view = render(
			<div data-testid="creator-card" style={scopedStyle as React.CSSProperties}>
				<span className="accent-element">Creator Key Content</span>
			</div>
		);

		const card = screen.getByTestId('creator-card');
		expect(card.style.getPropertyValue('--accent')).toBe('#059669');
		// Global document root style must not be polluted by creator card
		expect(document.documentElement.style.getPropertyValue('--accent')).toBe(
			rootAccentBefore
		);
		view.unmount();
	});
});
