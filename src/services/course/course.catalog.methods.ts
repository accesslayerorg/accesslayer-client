import { type APIResponse } from '../api.service';
import { cacheManager } from '@/utils/cache.utils';
import type { CourseServiceHost } from '../serviceHost';
import type { Course } from './course.catalog.types';
import type {
  GetCoursesParams,
  CoursesPage,
  CoursesPageEnvelope
} from './course.market.types';


export const courseCatalogMethods = {

	// Get all courses - GET /courses
	async getCourses(this: CourseServiceHost, params?: GetCoursesParams): Promise<Course[]> {
		const cacheKey = `courses_${JSON.stringify(params || {})}`;
		const cached = cacheManager.get<Course[]>(cacheKey);
		if (cached) return cached;

		try {
			const response = await this.api.get<APIResponse<Course[]>>(
				'/courses',
				{ params }
			);

			const data = response.data.data;
			cacheManager.set(cacheKey, data, this.PROFILE_CACHE_TTL);
			return data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Get one cursor-paginated page of courses for infinite-scroll marketplace
	 * browsing - GET /courses (#685).
	 *
	 * page is used as the cursor: pass the previous response's page + 1
	 * to fetch the next page.
	 */
	async getCoursesPage(this: CourseServiceHost, 
		page: number,
		params?: Omit<GetCoursesParams, 'page'>
	): Promise<CoursesPage> {
		const limit = params?.limit ?? 20;
		const requestParams: GetCoursesParams = { ...params, page, limit };
		const cacheKey = `courses_page_${JSON.stringify(requestParams)}`;
		const cached = cacheManager.get<CoursesPage>(cacheKey);
		if (cached) return cached;

		try {
			const response = await this.api.get<
				APIResponse<CoursesPageEnvelope | Course[]>
			>('/courses', { params: requestParams });

			const raw = response.data.data;

			const items: Course[] = Array.isArray(raw)
				? raw
				: (raw.items ?? raw.data ?? []);

			const hasMore: boolean = Array.isArray(raw)
				? items.length === limit
				: (raw.has_more ?? raw.hasMore ?? items.length === limit);

			const result: CoursesPage = { items, page, hasMore };
			cacheManager.set(cacheKey, result, this.PROFILE_CACHE_TTL);

			return result;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Get single course - GET /courses/:id
	async getCourse(this: CourseServiceHost, courseId: string): Promise<Course> {
		const cacheKey = `course_${courseId}`;
		const cached = cacheManager.get<Course>(cacheKey);
		if (cached) return cached;

		try {
			const response = await this.api.get<APIResponse<Course>>(
				`/courses/${courseId}`
			);

			const data = response.data.data;
			cacheManager.set(cacheKey, data, this.PROFILE_CACHE_TTL);

			return data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Get enrolled courses - GET /courses/enrolled
	async getEnrolledCourses(this: CourseServiceHost): Promise<Course[]> {
		try {
			const response =
				await this.api.get<APIResponse<Course[]>>('/courses/enrolled');

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Enroll in course - POST /courses/:id/enroll
	async enrollInCourse(this: CourseServiceHost, courseId: string): Promise<void> {
		try {
			await this.api.post(`/courses/${courseId}/enroll`);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Create course - POST /courses
	async createCourse(this: CourseServiceHost, courseData: Partial<Course>): Promise<Course> {
		try {
			const response = await this.api.post<APIResponse<Course>>(
				'/courses',
				courseData
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Update course - PATCH /courses/:id
	async updateCourse(this: CourseServiceHost, 
		courseId: string,
		courseData: Partial<Course>
	): Promise<Course> {
		try {
			const response = await this.api.patch<APIResponse<Course>>(
				`/courses/${courseId}`,
				courseData
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Search keys - GET /keys/search?q=:query
	async searchKeys(this: CourseServiceHost, query: string): Promise<Course[]> {
		const trimmed = query.trim();

		if (!trimmed) {
			return [];
		}

		try {
			const response = await this.api.get<
				APIResponse<Course[] | { items: Course[] }>
			>('/keys/search', {
				params: { q: trimmed },
			});

			const raw = response.data.data;

			if (Array.isArray(raw)) {
				return raw;
			}

			if (
				raw &&
				typeof raw === 'object' &&
				'items' in raw &&
				Array.isArray(raw.items)
			) {
				return raw.items;
			}

			return [];
		} catch (error) {
			throw this.handleError(error);
		}
	},
};
