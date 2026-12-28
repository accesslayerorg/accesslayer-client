import type { Course } from '@/services/course.service';

/** Number of trending creators shown on the home page. */
export const TRENDING_CREATORS_COUNT = 6;

/**
 * Ranks real creator keys by 24h volume, then 24h price change (#1527).
 * No sample profiles are ever shown.
 */
export function selectTrendingCreators(
	courses: readonly Course[],
	count = TRENDING_CREATORS_COUNT
): Course[] {
	return [...courses]
		.filter(course => !course.deprecated)
		.sort(
			(a, b) =>
				(b.volume24h ?? 0) - (a.volume24h ?? 0) ||
				(b.change24h ?? 0) - (a.change24h ?? 0)
		)
		.slice(0, count);
}
