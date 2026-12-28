import type { AxiosAdapter } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';
import { apiClient } from '../api.service';
import { keyHolderSnapshotService } from '../keyHolderSnapshot.service';

const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('keyHolderSnapshotService', () => {
  it('fetches a page and sorts snapshots by descending ledger sequence', async () => {
    let requestParams: unknown;
    apiClient.defaults.adapter = (async config => {
      requestParams = config.params;
      return {
        data: {
          success: true,
          data: {
            snapshots: [
              { snapshot_id: 'older', ledger_seq: 10, holder_count: 2, total_supply: '20', merkle_root: '0x01' },
              { snapshot_id: 'newer', ledger_seq: 20, holder_count: 3, total_supply: '30', merkle_root: '0x02' },
            ],
            pagination: { has_more: true },
          },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    }) as AxiosAdapter;

    const result = await keyHolderSnapshotService.getSnapshots('key/1', 2, 20);

    expect(requestParams).toEqual({ page: 2, per_page: 20 });
    expect(result.hasMore).toBe(true);
    expect(result.snapshots.map(snapshot => snapshot.snapshot_id)).toEqual(['newer', 'older']);
  });

  it('creates a snapshot and unwraps the snapshot envelope', async () => {
    let requestedUrl = '';
    apiClient.defaults.adapter = (async config => {
      requestedUrl = config.url ?? '';
      return {
        data: {
          success: true,
          data: {
            snapshot: {
              snapshot_id: 42,
              ledger_seq: 1234,
              holder_count: 8,
              total_supply: '800',
              merkle_root: '0xabc',
            },
          },
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    }) as AxiosAdapter;

    await expect(keyHolderSnapshotService.takeSnapshot('key-1')).resolves.toMatchObject({
      snapshot_id: 42,
      ledger_seq: 1234,
      merkle_root: '0xabc',
    });
    expect(requestedUrl).toBe('/keys/key-1/snapshots');
  });
});
