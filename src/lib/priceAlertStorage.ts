import { z } from 'zod';
import { getStoredValue, safeLocalStorage, STORAGE_KEYS } from '@/lib/storage';
import type { PriceAlert, CreatePriceAlertPayload } from '@/types/priceAlert.types';

const STORAGE_KEY = STORAGE_KEYS.priceAlerts;

/** Loose validation: each entry needs the fields the monitor relies on. */
const storedAlertsSchema = z.array(
  z
    .object({
      id: z.string(),
      creatorId: z.string(),
      direction: z.string(),
    })
    .passthrough()
);

export const priceAlertStorage = {
  getAll(): PriceAlert[] {
    try {
      const parsed = getStoredValue(STORAGE_KEY, storedAlertsSchema, []);
      // Alerts saved before the active/paused toggle have no `active`
      // field; they were monitored, so treat them as active.
      return (parsed as unknown as PriceAlert[]).map(a => ({
        ...a,
        active: a.active !== false,
      }));
    } catch {
      return [];
    }
  },

  add(payload: CreatePriceAlertPayload): PriceAlert {
    const alerts = priceAlertStorage.getAll();
    const newAlert: PriceAlert = {
      id: crypto.randomUUID(),
      creatorId: payload.creatorId,
      creatorTitle: payload.creatorTitle,
      thresholdStroops: payload.thresholdStroops,
      direction: payload.direction,
      active: true,
      createdAt: new Date().toISOString(),
      lastTriggeredAt: null,
    };
    alerts.push(newAlert);
    safeLocalStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
    return newAlert;
  },

  update(id: string, patch: Partial<PriceAlert>): void {
    const alerts = priceAlertStorage.getAll();
    const index = alerts.findIndex(a => a.id === id);
    if (index === -1) return;
    alerts[index] = { ...alerts[index], ...patch };
    safeLocalStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  },

  remove(id: string): void {
    const alerts = priceAlertStorage.getAll().filter(a => a.id !== id);
    safeLocalStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  },

  markTriggered(id: string): void {
    priceAlertStorage.update(id, { lastTriggeredAt: new Date().toISOString() });
  },
};
