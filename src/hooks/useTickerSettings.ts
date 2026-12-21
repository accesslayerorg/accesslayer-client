import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeLocalStorage, STORAGE_KEYS } from '@/lib/storage';
import type { TickerSource } from '@/utils/ticker.utils';

/**
 * Persisted price ticker preferences (#1483): whether the bar is hidden and
 * which keys it shows. Stored through the safe storage wrapper (#1528), so
 * the choice survives reloads and sessions.
 */
export interface TickerSettingsState {
	hidden: boolean;
	source: TickerSource;
	setHidden: (hidden: boolean) => void;
	setSource: (source: TickerSource) => void;
}

const TICKER_SOURCES: readonly TickerSource[] = [
	'watchlist',
	'trending',
	'both',
];

export const useTickerSettings = create<TickerSettingsState>()(
	persist(
		set => ({
			hidden: false,
			source: 'both',
			setHidden: hidden => set({ hidden }),
			setSource: source => set({ source }),
		}),
		{
			name: STORAGE_KEYS.tickerSettings,
			version: 1,
			storage: createJSONStorage(() => safeLocalStorage),
			partialize: state => ({ hidden: state.hidden, source: state.source }),
			// Ignore malformed persisted values instead of crashing.
			merge: (persisted, current) => {
				const value = (persisted ?? {}) as Partial<TickerSettingsState>;
				return {
					...current,
					hidden:
						typeof value.hidden === 'boolean'
							? value.hidden
							: current.hidden,
					source:
						value.source && TICKER_SOURCES.includes(value.source)
							? value.source
							: current.source,
				};
			},
		}
	)
);
