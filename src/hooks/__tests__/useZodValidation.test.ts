import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { useZodValidation } from '@/hooks/useZodValidation';

const profileSchema = z.object({
	email: z.string().email('Enter a valid email'),
	age: z.number().int().min(18, 'You must be at least 18'),
});

type Profile = z.infer<typeof profileSchema>;

const initialFormData: Profile = { email: '', age: 0 };

describe('useZodValidation (#1637)', () => {
	it('starts with no errors and every field untouched', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));

		expect(result.current.errors).toEqual({});
		expect(result.current.touched).toEqual({ email: false, age: false });
		expect(result.current.getFieldError('email')).toBe('');
	});

	it('returns the parsed data and clears errors when the input is valid', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));
		const holder: { value: Profile | null } = { value: null };

		act(() => {
			holder.value = result.current.validate(profileSchema, {
				email: 'ada@example.com',
				age: 36,
			});
		});

		expect(holder.value).toEqual({ email: 'ada@example.com', age: 36 });
		expect(result.current.errors).toEqual({});
	});

	it('returns null and records a per-field message when the input is invalid', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));
		const holder: { value: Profile | null } = { value: null };

		act(() => {
			holder.value = result.current.validate(profileSchema, {
				email: 'not-an-email',
				age: 12,
			});
		});

		expect(holder.value).toBeNull();
		expect(result.current.errors).toEqual({
			email: 'Enter a valid email',
			age: 'You must be at least 18',
		});
		expect(result.current.getFieldError('email')).toBe('Enter a valid email');
		expect(result.current.getFieldError('age')).toBe('You must be at least 18');
	});

	it('leaves a valid field without an error message even when a sibling field fails', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));

		act(() => {
			result.current.validate(profileSchema, {
				email: 'ada@example.com',
				age: 12,
			});
		});

		expect(result.current.getFieldError('email')).toBe('');
		expect(result.current.getFieldError('age')).toBe('You must be at least 18');
	});

	it('clears a previous error once the field becomes valid', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));

		act(() => {
			result.current.validate(profileSchema, { email: 'bad', age: 1 });
		});
		expect(result.current.getFieldError('email')).toBe('Enter a valid email');

		act(() => {
			result.current.validate(profileSchema, {
				email: 'ada@example.com',
				age: 30,
			});
		});
		expect(result.current.errors).toEqual({});
	});

	it('clears errors via clearErrors() without marking fields as touched', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));

		act(() => {
			result.current.validate(profileSchema, { email: 'bad', age: 1 });
		});
		expect(result.current.errors).not.toEqual({});

		act(() => {
			result.current.clearErrors();
		});

		expect(result.current.errors).toEqual({});
		expect(result.current.touched).toEqual({ email: false, age: false });
	});

	it('marks every field as touched via markAllTouched()', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));

		act(() => {
			result.current.markAllTouched();
		});

		expect(result.current.touched).toEqual({ email: true, age: true });
	});

	it('validateAndTouch() flags only the edited field and reports its error', () => {
		const { result } = renderHook(() => useZodValidation(initialFormData));
		const holder: { value: Profile | null } = { value: null };

		act(() => {
			holder.value = result.current.validateAndTouch(
				profileSchema,
				{ email: 'bad', age: 20 },
				'email'
			);
		});

		expect(holder.value).toBeNull();
		expect(result.current.touched).toEqual({ email: true, age: false });
		expect(result.current.getFieldError('email')).toBe('Enter a valid email');
	});

	it('ignores schema errors for fields that are absent from the initial form data', () => {
		const schemaWithExtraField = z.object({
			email: z.string().email('Enter a valid email'),
			nickname: z.string().min(1, 'Nickname is required'),
		});
		const { result } = renderHook(() => useZodValidation(initialFormData));
		const holder: { value: Profile | null } = { value: null };

		act(() => {
			holder.value = result.current.validate(schemaWithExtraField, {
				email: 'ada@example.com',
			});
		});

		expect(holder.value).toBeNull();
		expect(result.current.errors).toEqual({ email: '', age: '' });
		expect(result.current.errors).not.toHaveProperty('nickname');
	});
});
