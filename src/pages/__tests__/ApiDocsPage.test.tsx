import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ApiDocsPage from '@/pages/ApiDocsPage';

const spec = {
	openapi: '3.0.0',
	info: { title: 'Access Layer API', version: '1.0.0', description: 'Public endpoints' },
	servers: [{ url: 'https://api.example.test' }],
	paths: {
		'/keys/{id}': {
			get: {
				operationId: 'getKey',
				summary: 'Get a key',
				tags: ['Keys'],
				parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
				responses: { '200': { description: 'Key details' } },
			},
		},
	},
};

describe('ApiDocsPage', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('renders operations, keeps anchors stable, and copies a sample', async () => {
		const user = userEvent.setup();
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue({
				ok: true,
				json: async () => spec,
			})
		);
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal('navigator', { clipboard: { writeText } });

		render(<ApiDocsPage />);

		expect(await screen.findByRole('heading', { name: 'Get a key' })).toBeInTheDocument();
		const navLink = screen.getByRole('link', { name: /GET\s*Get a key/i });
		expect(navLink).toHaveAttribute('href', '#get-keys-id');
		expect(document.getElementById('get-keys-id')).not.toBeNull();

		navLink.focus();
		expect(navLink).toHaveFocus();

		await user.click(screen.getByRole('button', { name: 'Copy as cURL' }));
		expect(writeText).toHaveBeenCalled();
		expect(await screen.findByRole('button', { name: 'Copied!' })).toBeInTheDocument();
	});
});
