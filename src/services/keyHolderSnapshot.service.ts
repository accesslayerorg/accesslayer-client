import { BaseApiService, type APIResponse } from './api.service';

export interface KeyHolderSnapshot {
  snapshot_id: string | number;
  ledger_seq: number;
  holder_count: number;
  total_supply: string | number;
  merkle_root: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface KeyHolderSnapshotPage {
  snapshots: KeyHolderSnapshot[];
  hasMore: boolean;
}

interface SnapshotPageEnvelope {
  snapshots?: KeyHolderSnapshot[];
  pagination?: {
    has_more?: boolean;
    hasMore?: boolean;
    next_page?: number | null;
    total_pages?: number;
    page?: number;
  };
  has_more?: boolean;
  hasMore?: boolean;
  total_pages?: number;
  page?: number;
}

class KeyHolderSnapshotService extends BaseApiService {
  async getSnapshots(keyId: string, page: number, perPage: number): Promise<KeyHolderSnapshotPage> {
    try {
      const response = await this.api.get<APIResponse<SnapshotPageEnvelope | KeyHolderSnapshot[]>>(
        `/keys/${encodeURIComponent(keyId)}/snapshots`,
        { params: { page, per_page: perPage } }
      );
      const payload = response.data.data;
      const snapshots = Array.isArray(payload) ? payload : payload?.snapshots ?? [];
      const pagination = Array.isArray(payload) ? undefined : payload?.pagination;
      const hasMore = Array.isArray(payload)
        ? snapshots.length === perPage
        : pagination?.has_more ?? pagination?.hasMore ??
          (pagination?.next_page != null
            ? true
            : pagination?.total_pages != null
              ? page < pagination.total_pages
              : payload?.has_more ?? payload?.hasMore ??
                (payload?.total_pages != null ? page < payload.total_pages : snapshots.length === perPage));
      return {
        snapshots: [...snapshots].sort((a, b) => Number(b.ledger_seq) - Number(a.ledger_seq)),
        hasMore,
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async takeSnapshot(keyId: string): Promise<KeyHolderSnapshot | null> {
    try {
      const response = await this.api.post<APIResponse<KeyHolderSnapshot | { snapshot: KeyHolderSnapshot }>>(
        `/keys/${encodeURIComponent(keyId)}/snapshots`
      );
      const payload = response.data.data;
      if (!payload) return null;
      return 'snapshot' in payload ? payload.snapshot : payload;
    } catch (error) {
      throw this.handleError(error);
    }
  }
}

export const keyHolderSnapshotService = new KeyHolderSnapshotService();
