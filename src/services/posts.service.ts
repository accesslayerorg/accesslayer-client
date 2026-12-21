// src/services/posts.service.ts
import { BaseApiService, type APIResponse } from './api.service';

export interface PostReaction {
	type: string;
	count: number;
}

export interface Post {
	id: string;
	creatorId: string;
	creatorAvatar?: string | null;
	creatorName?: string | null;
	timestamp: string;
	text: string;
	mediaUrl?: string | null;
	mediaType?: 'image' | 'video' | null;
	reactions: PostReaction[];
	/** Minimum number of this creator's keys a wallet must hold to unlock the post. */
	gateThreshold?: number | null;
}

export interface PostsFeedResponse {
	posts: Post[];
	nextCursor?: string | null;
	hasMore: boolean;
}

export interface GetPostsParams {
	wallet?: string | null;
	cursor?: string | null;
	limit?: number;
}

class PostsService extends BaseApiService {
	async getPosts(
		creatorId: string,
		params?: GetPostsParams
	): Promise<PostsFeedResponse> {
		try {
			const response = await this.api.get<APIResponse<PostsFeedResponse>>(
				`/keys/${creatorId}/posts`,
				{ params }
			);
			const data = response.data.data;
			return {
				posts: data.posts ?? [],
				nextCursor: data.nextCursor ?? null,
				hasMore: data.hasMore ?? false,
			};
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const postsService = new PostsService();
