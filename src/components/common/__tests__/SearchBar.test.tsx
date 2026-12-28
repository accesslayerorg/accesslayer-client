import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SearchBar from '../SearchBar';

function Controlled({ onChange }: { onChange: (value: string) => void }) {
	const [value, setValue] = useState('');
	return (
		<SearchBar
			value={value}
			onChange={next => {
				setValue(next);
				onChange(next);
			}}
		/>
	);
}

describe('SearchBar (#1624)', () => {
	afterEach(cleanup);

	it('reports typing, then clears and keeps focus', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(<Controlled onChange={onChange} />);
		const input = screen.getByPlaceholderText(/search creators/i);
		expect(
			screen.queryByRole('button', { name: 'Clear search' })
		).not.toBeInTheDocument();

		await user.type(input, 'ada');
		expect(onChange).toHaveBeenLastCalledWith('ada');

		await user.tab();
		await user.keyboard('{Enter}');
		expect(onChange).toHaveBeenLastCalledWith('');
		expect(input).toHaveValue('');
		expect(input).toHaveFocus();
	});

	it('shows a validation message', () => {
		render(
			<SearchBar
				value="a"
				onChange={vi.fn()}
				validationMessage="Type at least 2 characters"
			/>
		);
		expect(screen.getByRole('status')).toHaveTextContent(
			'Type at least 2 characters'
		);
	});

	it('replaces the field with a placeholder while loading', () => {
		render(<SearchBar value="" onChange={vi.fn()} isLoading />);
		expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
	});
});
