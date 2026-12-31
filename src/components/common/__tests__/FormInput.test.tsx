import { useState, type ComponentProps } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormInput } from '../FormInput';

type Props = Partial<ComponentProps<typeof FormInput>>;

function Controlled({ onChange, value: initial = '', ...props }: Props) {
	const [value, setValue] = useState(initial);
	return (
		<FormInput
			label="Display name"
			{...props}
			value={value}
			onChange={next => {
				setValue(next);
				onChange?.(next);
			}}
		/>
	);
}

const field = () => screen.getByRole('textbox', { name: /display name/i });

describe('FormInput (#1624)', () => {
	afterEach(cleanup);

	it('labels the field, marks it required and reports typing', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(<Controlled required onChange={onChange} placeholder="Ada" />);
		expect(screen.getByText('*')).toBeInTheDocument();
		expect(field()).toHaveAttribute('id', 'display-name');
		expect(field()).toHaveAttribute('placeholder', 'Ada');

		await user.type(field(), 'Ada');
		expect(field()).toHaveValue('Ada');
		expect(onChange).toHaveBeenLastCalledWith('Ada');
	});

	it('shows an error only once touched', () => {
		const { rerender } = render(
			<FormInput label="Display name" value="" error="Name is required" />
		);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		rerender(
			<FormInput
				label="Display name"
				value=""
				error="Name is required"
				touched
			/>
		);
		expect(screen.getByRole('alert')).toHaveTextContent('Name is required');
	});

	it('formats numbers for display while reporting the raw value', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(<Controlled type="number" onChange={onChange} />);
		expect(field()).toHaveAttribute('inputmode', 'decimal');

		await user.type(field(), '12x34567');

		expect(field()).toHaveValue('1,234,567');
		expect(onChange).toHaveBeenLastCalledWith('1234567');
	});

	it('cleans up a pasted amount', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(<Controlled type="number" onChange={onChange} />);
		await user.click(field());
		await user.paste('-1,234.5.6 XLM');
		expect(onChange).toHaveBeenLastCalledWith('-1234.56');
		expect(field()).toHaveValue('-1,234.56');
	});

	it('follows a number changed by its parent', () => {
		const { rerender } = render(
			<FormInput label="Display name" type="number" value={1000} />
		);
		expect(field()).toHaveValue('1,000');
		rerender(<FormInput label="Display name" type="number" value={2500.5} />);
		expect(field()).toHaveValue('2,500.5');
	});

	it('supports a multi-line field with a live character count', async () => {
		const user = userEvent.setup();
		render(<Controlled type="textarea" maxLength={10} showCharacterCount />);
		expect(field().tagName).toBe('TEXTAREA');
		await user.type(field(), 'Hello world!');
		expect(field()).toHaveValue('Hello worl');
		expect(screen.getByText('10 / 10')).toBeInTheDocument();
	});

	it('renders affixes and ignores input while disabled', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<Controlled
				disabled
				onChange={onChange}
				prefix={<span>@</span>}
				suffix={<span>.xlm</span>}
			/>
		);
		expect(screen.getByText('@')).toBeInTheDocument();
		expect(screen.getByText('.xlm')).toBeInTheDocument();
		await user.type(field(), 'Ada');
		expect(field()).toBeDisabled();
		expect(onChange).not.toHaveBeenCalled();
	});
});
