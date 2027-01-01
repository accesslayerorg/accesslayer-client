// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Img from '../Img';

describe('Img', () => {
	it('sets dimensions, lazy loading and async decoding by default', () => {
		render(<Img src="/a.png" alt="Avatar" width={40} height={32} />);
		const img = screen.getByAltText('Avatar');
		expect(img.getAttribute('width')).toBe('40');
		expect(img.getAttribute('height')).toBe('32');
		expect(img.getAttribute('loading')).toBe('lazy');
		expect(img.getAttribute('decoding')).toBe('async');
		expect(img.getAttribute('fetchpriority')).toBe('auto');
	});

	it('loads eagerly with high fetch priority when priority is set', () => {
		render(<Img src="/a.png" alt="Hero" width={10} height={10} priority />);
		const img = screen.getByAltText('Hero');
		expect(img.getAttribute('loading')).toBe('eager');
		expect(img.getAttribute('fetchpriority')).toBe('high');
	});

	it('keeps empty alt for decorative images and hides them from assistive tech', () => {
		const { container } = render(<Img src="/a.svg" alt="" width={8} height={8} />);
		const img = container.querySelector('img')!;
		expect(img.getAttribute('alt')).toBe('');
		expect(img.getAttribute('aria-hidden')).toBe('true');
	});

	it('preserves non-empty alt text', () => {
		render(<Img src="/a.png" alt="Creator" width={8} height={8} />);
		expect(screen.getByAltText('Creator').getAttribute('aria-hidden')).toBeNull();
	});
});
