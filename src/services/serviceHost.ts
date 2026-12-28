import type { AxiosInstance } from 'axios';
import type { ApiError } from './api.service';

export type ServiceHost = {
	api: AxiosInstance;
	handleError(error: unknown): ApiError;
};

export type CourseServiceHost = ServiceHost & {
	PROFILE_CACHE_TTL: number;
};
