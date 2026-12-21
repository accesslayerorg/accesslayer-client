// Domain-split course/key API. Existing imports keep working through this barrel.
export * from './course/course.catalog.types';
export * from './course/course.config.types';
export * from './course/course.market.types';
import { BaseApiService } from './api.service';
import { courseCatalogMethods } from './course/course.catalog.methods';
import { courseConfigMethods } from './course/course.config.methods';
import { courseMarketMethods } from './course/course.market.methods';

class CourseService extends BaseApiService {
	readonly PROFILE_CACHE_TTL = 30000;
}

Object.assign(
	CourseService.prototype,
	courseCatalogMethods,
	courseConfigMethods,
	courseMarketMethods
);

export const courseService = new CourseService() as CourseService &
	typeof courseCatalogMethods &
	typeof courseConfigMethods &
	typeof courseMarketMethods;
