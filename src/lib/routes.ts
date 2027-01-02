/**
 * Canonical route builders.
 *
 * Every page in the app has exactly one canonical URL pattern.  Use these
 * builders instead of hard-coding path strings so that renaming a segment
 * is a one-line change here rather than a grep-and-replace exercise.
 *
 * Canonical paths
 * ───────────────
 *   /                        home / marketplace
 *   /creators                alias of /  (kept for SEO; redirected)
 *   /creators/:id            creator profile detail
 *   /creators/:id/dashboard  creator dashboard
 *   /leaderboard             leaderboard
 *   /notifications           notifications
 *   /profile                 user profile
 *   /following               following
 *   /compare                 compare
 *   /admin/dashboard         admin dashboard
 *
 * Legacy aliases (all redirect to canonical with 301)
 * ───────────────────────────────────────────────────
 *   /creator/:id             → /creators/:id
 *   /creator/:id/dashboard   → /creators/:id/dashboard
 */

/** Canonical path for a creator's profile detail page. */
export function creatorPath(id: string): string {
	return `/creators/${id}`;
}

/** Canonical path for a creator's dashboard page. */
export function creatorDashboardPath(id: string): string {
	return `/creators/${id}/dashboard`;
}
