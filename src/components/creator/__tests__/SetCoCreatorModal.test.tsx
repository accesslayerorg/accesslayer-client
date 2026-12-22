import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SetCoCreatorModal } from '../SetCoCreatorModal';
import { courseService, type Course } from '@/services/course.service';

vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/services/course.service', () => ({
	courseService: { setCoCreator: vi.fn() },
}));

const mockSetCoCreator = vi.mocked(courseService.setCoCreator);
const COURSE_ID = 'course_123';
const CO_CREATOR_ADDRESS =
	'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFXYSFIZGK63PZZVVJAB7';

function renderModal(
	overrides: Partial<ComponentProps<typeof SetCoCreatorModal>> = {}
) {
	const onOpenChange = vi.fn();
	const queryClient = new QueryClient({
		defaultOptions: { mutations: { retry: false } },
	});

	render(
		<QueryClientProvider client={queryClient}>
			<SetCoCreatorModal
				courseId={COURSE_ID}
				open
				onOpenChange={onOpenChange}
				{...overrides}
			/>
		</QueryClientProvider>
	);

	return { onOpenChange };
}

describe('SetCoCreatorModal', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSetCoCreator.mockResolvedValue({ id: COURSE_ID } as unknown as Course);
	});

	it('submits a valid address and split, then closes the dialog', async () => {
		const user = userEvent.setup();
		const { onOpenChange } = renderModal();

		await user.type(
			screen.getByLabelText(/co-creator stellar address/i),
			CO_CREATOR_ADDRESS
		);
		await user.type(screen.getByLabelText(/split/i), '2500');
		await user.click(screen.getByRole('button', { name: /save co-creator/i }));

		await waitFor(() => {
			expect(mockSetCoCreator).toHaveBeenCalledWith(
				COURSE_ID,
				CO_CREATOR_ADDRESS,
				2500
			);
			expect(onOpenChange).toHaveBeenCalledWith(false);
		});
	});

	it('blocks submission and shows field errors when the form is empty', async () => {
		const user = userEvent.setup();
		const { onOpenChange } = renderModal();

		await user.click(screen.getByRole('button', { name: /save co-creator/i }));

		expect(
			await screen.findByText('Co-creator Stellar address is required')
		).toBeInTheDocument();
		expect(
			screen.getByText('Split percentage (bps) is required')
		).toBeInTheDocument();
		expect(mockSetCoCreator).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('shows the saving state while the request is in flight', async () => {
		const user = userEvent.setup();
		mockSetCoCreator.mockReturnValue(new Promise<Course>(() => {}));
		renderModal();

		await user.type(
			screen.getByLabelText(/co-creator stellar address/i),
			CO_CREATOR_ADDRESS
		);
		await user.type(screen.getByLabelText(/split/i), '2500');
		await user.click(screen.getByRole('button', { name: /save co-creator/i }));

		expect(
			await screen.findByRole('button', { name: /saving/i })
		).toBeDisabled();
	});

	it('closes without submitting when cancel is clicked', async () => {
		const user = userEvent.setup();
		const { onOpenChange } = renderModal();

		await user.click(screen.getByRole('button', { name: /cancel/i }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(mockSetCoCreator).not.toHaveBeenCalled();
	});
});
