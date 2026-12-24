import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost, mockPatch } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
	mockPatch: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
			patch: mockPatch,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import { ApiError, BaseApiService } from '../api.service';
import { courseCatalogMethods } from '../course/course.catalog.methods';
import type { Course } from '../course/course.catalog.types';
import { cacheManager } from '@/utils/cache.utils';

class TestCourseCatalogService extends BaseApiService {
	PROFILE_CACHE_TTL = 30000;
}
Object.assign(TestCourseCatalogService.prototype, courseCatalogMethods);
const service = new TestCourseCatalogService() as TestCourseCatalogService &
	typeof courseCatalogMethods;

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

function makeCourse(overrides: Partial<Course> = {}): Course {
	return {
		id: 'key-1',
		title: 'Nova Protocol',
		description: 'Analytics for on-chain creator economies.',
		price: 2.5,
		priceStroops: 25_000_000,
		instructorId: 'creator-1',
		category: 'analytics',
		level: 'BEGINNER',
		thumbnail: 'https://cdn.example.com/nova.png',
		isVerified: true,
		volume24h: 45_000,
		holderCount: 128,
		...overrides,
	};
}

beforeEach(() => {
	mockGet.mockReset();
	mockPost.mockReset();
	mockPatch.mockReset();
	cacheManager.invalidateAll();
});

describe('courseCatalogMethods.getCourses', () => {
	it('fetches courses with filter params and caches the result', async () => {
		const course = makeCourse();
		mockGet.mockResolvedValueOnce(ok([course]));

		await expect(
			service.getCourses({ category: 'analytics', sort: 'volume_desc', page: 1 })
		).resolves.toEqual([course]);
		expect(mockGet).toHaveBeenCalledWith('/courses', {
			params: { category: 'analytics', sort: 'volume_desc', page: 1 },
		});

		await expect(
			service.getCourses({ category: 'analytics', sort: 'volume_desc', page: 1 })
		).resolves.toEqual([course]);
		expect(mockGet).toHaveBeenCalledTimes(1);
	});

	it('fetches again for a different filter combination', async () => {
		mockGet
			.mockResolvedValueOnce(ok([makeCourse({ id: 'key-1' })]))
			.mockResolvedValueOnce(ok([makeCourse({ id: 'key-2' })]));

		await service.getCourses({ category: 'analytics' });
		const second = await service.getCourses({ category: 'gaming' });

		expect(second[0]?.id).toBe('key-2');
		expect(mockGet).toHaveBeenCalledTimes(2);
	});

	it('surfaces request failures as ApiError', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'Marketplace unavailable'));

		await expect(service.getCourses()).rejects.toMatchObject({
			name: 'ApiError',
			status: 503,
			message: 'Marketplace unavailable',
		});
	});
});

describe('courseCatalogMethods.getCoursesPage', () => {
	it('defaults to 20 per page and reports more pages when full', async () => {
		const items = Array.from({ length: 20 }, (_, index) =>
			makeCourse({ id: `key-${index}` })
		);
		mockGet.mockResolvedValueOnce(ok(items));

		const page = await service.getCoursesPage(1);

		expect(page).toEqual({ items, page: 1, hasMore: true });
		expect(mockGet).toHaveBeenCalledWith('/courses', {
			params: { page: 1, limit: 20 },
		});
	});

	it('caches a page and fetches the next page with the requested params', async () => {
		const firstItems = Array.from({ length: 2 }, (_, index) =>
			makeCourse({ id: `key-${index}` })
		);
		mockGet
			.mockResolvedValueOnce(ok({ items: firstItems, has_more: true }))
			.mockResolvedValueOnce(ok({ items: [makeCourse({ id: 'key-2' })], has_more: false }));

		const params = { category: 'analytics', search: 'nova', limit: 2 };
		await expect(service.getCoursesPage(1, params)).resolves.toEqual({
			items: firstItems,
			page: 1,
			hasMore: true,
		});
		await expect(service.getCoursesPage(1, params)).resolves.toEqual({
			items: firstItems,
			page: 1,
			hasMore: true,
		});
		expect(mockGet).toHaveBeenCalledTimes(1);
		expect(mockGet).toHaveBeenCalledWith('/courses', {
			params: { ...params, page: 1, limit: 2 },
		});

		await expect(service.getCoursesPage(2, params)).resolves.toEqual({
			items: [makeCourse({ id: 'key-2' })],
			page: 2,
			hasMore: false,
		});
		expect(mockGet).toHaveBeenCalledTimes(2);
	});

	it('normalizes data arrays, hasMore aliases and missing envelopes', async () => {
		mockGet
			.mockResolvedValueOnce(
				ok({ data: [makeCourse({ id: 'key-1' })], hasMore: true })
			)
			.mockResolvedValueOnce(ok({}));

		await expect(service.getCoursesPage(1, { limit: 2 })).resolves.toEqual({
			items: [makeCourse({ id: 'key-1' })],
			page: 1,
			hasMore: true,
		});
		await expect(service.getCoursesPage(2, { limit: 2 })).resolves.toEqual({
			items: [],
			page: 2,
			hasMore: false,
		});
	});

	it('marks a short array page as the last page', async () => {
		const course = makeCourse();
		mockGet.mockResolvedValueOnce(ok([course]));

		await expect(
			service.getCoursesPage(1, { limit: 20, category: 'art' })
		).resolves.toEqual({ items: [course], page: 1, hasMore: false });
	});

	it('surfaces page request failures as ApiError', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Page failed'));

		await expect(service.getCoursesPage(1)).rejects.toMatchObject({
			status: 500,
		});
	});
});

describe('courseCatalogMethods.getCourse', () => {
	it('fetches and caches a single course', async () => {
		const course = makeCourse();
		mockGet.mockResolvedValueOnce(ok(course));

		await expect(service.getCourse('key-1')).resolves.toEqual(course);
		await expect(service.getCourse('key-1')).resolves.toEqual(course);
		expect(mockGet).toHaveBeenCalledTimes(1);
		expect(mockGet).toHaveBeenCalledWith('/courses/key-1');
	});

	it('throws ApiError for a missing course', async () => {
		mockGet.mockRejectedValueOnce(axiosError(404, 'Course not found'));

		await expect(service.getCourse('missing')).rejects.toMatchObject({
			status: 404,
			message: 'Course not found',
		});
	});
});

describe('courseCatalogMethods enrollment and authoring', () => {
	it('loads enrolled courses', async () => {
		const enrolled = [makeCourse({ id: 'key-1' }), makeCourse({ id: 'key-2' })];
		mockGet.mockResolvedValueOnce(ok(enrolled));

		await expect(service.getEnrolledCourses()).resolves.toEqual(enrolled);
		expect(mockGet).toHaveBeenCalledWith('/courses/enrolled');
	});

	it('throws when enrolled courses fail to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(401, 'Sign in required'));

		await expect(service.getEnrolledCourses()).rejects.toMatchObject({
			status: 401,
		});
	});

	it('enrolls in a course with a POST and no body', async () => {
		mockPost.mockResolvedValueOnce({ data: {} });

		await service.enrollInCourse('key-1');

		expect(mockPost).toHaveBeenCalledWith('/courses/key-1/enroll');
	});

	it('throws when enrollment conflicts with an existing enrollment', async () => {
		mockPost.mockRejectedValueOnce(axiosError(409, 'Already enrolled'));

		await expect(service.enrollInCourse('key-1')).rejects.toBeInstanceOf(ApiError);
	});

	it('creates a course with the supplied partial payload', async () => {
		const draft = {
			title: 'Nova Protocol',
			description: 'Analytics for creators.',
			category: 'analytics',
		};
		const created = makeCourse({ id: 'key-9', ...draft });
		mockPost.mockResolvedValueOnce(ok(created));

		await expect(service.createCourse(draft)).resolves.toEqual(created);
		expect(mockPost).toHaveBeenCalledWith('/courses', draft);
	});

	it('throws when course creation is rejected', async () => {
		mockPost.mockRejectedValueOnce(axiosError(400, 'Title is required'));

		await expect(service.createCourse({ description: 'No title' })).rejects.toMatchObject({
			status: 400,
			message: 'Title is required',
		});
	});

	it('updates a course with a PATCH payload', async () => {
		const updates = { title: 'Nova Protocol v2', priceStroops: 30_000_000 };
		const updated = makeCourse(updates);
		mockPatch.mockResolvedValueOnce(ok(updated));

		await expect(service.updateCourse('key-1', updates)).resolves.toEqual(updated);
		expect(mockPatch).toHaveBeenCalledWith('/courses/key-1', updates);
	});

	it('throws when course updates are rejected', async () => {
		mockPatch.mockRejectedValueOnce(axiosError(403, 'Not the key owner'));

		await expect(
			service.updateCourse('key-1', { title: 'Hijacked' })
		).rejects.toMatchObject({ status: 403 });
	});
});

describe('courseCatalogMethods.searchKeys', () => {
	it('returns an empty list for blank queries without a request', async () => {
		await expect(service.searchKeys('   ')).resolves.toEqual([]);
		expect(mockGet).not.toHaveBeenCalled();
	});

	it('trims the query and returns array payloads', async () => {
		const matches = [makeCourse({ id: 'key-1', title: 'Nova Labs' })];
		mockGet.mockResolvedValueOnce(ok(matches));

		await expect(service.searchKeys('  nova  ')).resolves.toEqual(matches);
		expect(mockGet).toHaveBeenCalledWith('/keys/search', {
			params: { q: 'nova' },
		});
	});

	it('unwraps an items envelope and ignores malformed payloads', async () => {
		const match = makeCourse({ id: 'key-2', title: 'Nova Two' });
		mockGet
			.mockResolvedValueOnce(ok({ items: [match] }))
			.mockResolvedValueOnce(ok({ results: [match] }));

		await expect(service.searchKeys('nova')).resolves.toEqual([match]);
		await expect(service.searchKeys('nova')).resolves.toEqual([]);
	});

	it('throws ApiError when search fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(429, 'Too many searches'));

		await expect(service.searchKeys('nova')).rejects.toMatchObject({
			status: 429,
			message: 'Too many searches',
		});
	});
});
