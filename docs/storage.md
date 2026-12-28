# Browser storage

All `localStorage` / `sessionStorage` access goes through `src/lib/storage`
(#1528). Direct access is a lint error outside that folder and tests.

## API

```ts
import {
	getStoredValue,
	setStoredValue,
	removeStoredValue,
	safeLocalStorage,
	safeSessionStorage,
	STORAGE_KEYS,
} from '@/lib/storage';
import { z } from 'zod';

const schema = z.object({ count: z.number() });
const value = getStoredValue(STORAGE_KEYS.someKey, schema, { count: 0 });
setStoredValue(STORAGE_KEYS.someKey, { count: value.count + 1 });
```

- `getStoredValue` validates with Zod. Missing keys, malformed JSON and values
  that fail validation return the fallback, and bad entries are removed.
- `safeLocalStorage` / `safeSessionStorage` are drop-in `Storage` objects
  (also usable with zustand's `createJSONStorage`). They never throw: on quota
  errors, private browsing or disabled storage they keep values in memory for
  the session.

## Keys

Every key is listed in `src/lib/storage/storageKeys.ts`. New keys use
`namespacedKey(name, version)` → `accesslayer:v1:<name>`. Older keys keep their
physical names so existing preferences survive.

To rename a key or change its shape, add an entry to `STORAGE_MIGRATIONS`.
`runStorageMigrations()` runs once at startup (`src/main.tsx`), copies the old
value to the new key and removes the old one.
