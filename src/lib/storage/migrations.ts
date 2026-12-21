import { safeLocalStorage } from './safeStorage';
import { STORAGE_KEYS, STORAGE_MIGRATIONS } from './storageKeys';

/**
 * Applies pending storage migrations (#1528). Each migration copies a legacy
 * key to its namespaced replacement (unless the new key already has a value)
 * and then removes the legacy key. Completed migration ids are recorded so
 * each runs at most once. Never throws.
 */
export function runStorageMigrations(
	migrations = STORAGE_MIGRATIONS,
	storage = safeLocalStorage
): string[] {
	let done: string[] = [];
	try {
		const raw = storage.getItem(STORAGE_KEYS.storageMigrations);
		const parsed: unknown = raw ? JSON.parse(raw) : [];
		done = Array.isArray(parsed)
			? parsed.filter((id): id is string => typeof id === 'string')
			: [];
	} catch {
		done = [];
	}

	const applied: string[] = [];
	for (const migration of migrations) {
		if (done.includes(migration.id)) continue;
		const legacy = storage.getItem(migration.from);
		if (
			legacy !== null &&
			migration.to &&
			storage.getItem(migration.to) === null
		) {
			storage.setItem(migration.to, legacy);
		}
		storage.removeItem(migration.from);
		done.push(migration.id);
		applied.push(migration.id);
	}

	if (applied.length > 0) {
		storage.setItem(STORAGE_KEYS.storageMigrations, JSON.stringify(done));
	}
	return applied;
}
