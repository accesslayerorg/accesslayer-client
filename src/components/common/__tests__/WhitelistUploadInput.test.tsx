import { useState, type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WhitelistUploadInput from '../WhitelistUploadInput';

const STELLAR_ADDRESS =
	'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFXYSFIZGK63PZZVVJAB7';
const EVM_ADDRESS = '0x1234567890abcdef1234567890abcdef12345678';

/** Controlled harness so typed input updates the rendered value like the wizard. */
function Harness(props: Partial<ComponentProps<typeof WhitelistUploadInput>>) {
	const [value, setValue] = useState(props.value ?? '');
	return <WhitelistUploadInput {...props} value={value} onChange={setValue} />;
}

describe('WhitelistUploadInput', () => {
	it('prompts for input when the field is empty', () => {
		render(<WhitelistUploadInput value="" onChange={vi.fn()} />);

		expect(screen.getByTestId('whitelist-parsed-count')).toHaveTextContent(
			/paste one wallet address per line/i
		);
		expect(
			screen.queryByTestId('whitelist-invalid-entries')
		).not.toBeInTheDocument();
	});

	it('reports the number of recognised addresses', () => {
		const { unmount } = render(
			<WhitelistUploadInput value={STELLAR_ADDRESS} onChange={vi.fn()} />
		);
		expect(screen.getByTestId('whitelist-parsed-count')).toHaveTextContent(
			'1 address recognised'
		);
		unmount();

		render(
			<WhitelistUploadInput
				value={`${STELLAR_ADDRESS}\n${EVM_ADDRESS}`}
				onChange={vi.fn()}
			/>
		);
		expect(screen.getByTestId('whitelist-parsed-count')).toHaveTextContent(
			'2 addresses recognised'
		);
	});

	it('flags entries that are not valid wallet addresses', () => {
		render(
			<WhitelistUploadInput
				value={`${STELLAR_ADDRESS}\nnot-a-wallet`}
				onChange={vi.fn()}
			/>
		);

		expect(screen.getByTestId('whitelist-invalid-entries')).toHaveTextContent(
			'1 entry is not a valid wallet address'
		);
		expect(screen.getByTestId('whitelist-parsed-count')).toHaveTextContent(
			'1 address recognised'
		);
	});

	it('ignores duplicate addresses regardless of case', () => {
		render(
			<WhitelistUploadInput
				value={`${STELLAR_ADDRESS}\n${STELLAR_ADDRESS.toLowerCase()}`}
				onChange={vi.fn()}
			/>
		);

		expect(screen.getByTestId('whitelist-duplicate-entries')).toHaveTextContent(
			'1 duplicate address ignored'
		);
		expect(screen.getByTestId('whitelist-parsed-count')).toHaveTextContent(
			'1 address recognised'
		);
	});

	it('shows a field error passed down by the wizard', () => {
		render(
			<WhitelistUploadInput
				value={STELLAR_ADDRESS}
				onChange={vi.fn()}
				error="Remove the invalid addresses before continuing."
			/>
		);

		expect(screen.getByTestId('whitelist-error')).toHaveTextContent(
			'Remove the invalid addresses before continuing.'
		);
		expect(screen.getByLabelText('Whitelist addresses')).toHaveAttribute(
			'aria-invalid',
			'true'
		);
	});

	it('disables the textarea while a deployment is in progress', () => {
		render(<WhitelistUploadInput value="" onChange={vi.fn()} disabled />);

		expect(screen.getByLabelText('Whitelist addresses')).toBeDisabled();
	});

	it('parses a bulk paste as the user enters addresses', async () => {
		const user = userEvent.setup();
		render(<Harness value="" />);

		const textarea = screen.getByLabelText('Whitelist addresses');
		await user.click(textarea);
		await user.paste(`${STELLAR_ADDRESS}\n${EVM_ADDRESS}`);

		expect(screen.getByTestId('whitelist-parsed-count')).toHaveTextContent(
			'2 addresses recognised'
		);
	});
});
