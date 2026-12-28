import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Footer from '../Footer';
import { buildInfo } from '@/utils/buildInfo.utils';
import * as clipboardUtils from '@/utils/clipboard.utils';

describe('Footer build version (#1569)', () => {
	it('shows the build version and copies version and commit', async () => {
		const user = userEvent.setup();
		const copySpy = vi
			.spyOn(clipboardUtils, 'copyTextToClipboard')
			.mockResolvedValue(undefined);

		render(
			<MemoryRouter>
				<Footer />
			</MemoryRouter>
		);

		expect(screen.getByTestId('build-version')).toHaveTextContent(
			buildInfo.label
		);
		await user.click(
			screen.getByRole('button', {
				name: 'Copy build version and commit',
			})
		);
		expect(copySpy).toHaveBeenCalledWith(
			`${buildInfo.version} (${buildInfo.commit})`
		);
		copySpy.mockRestore();
	});
});
