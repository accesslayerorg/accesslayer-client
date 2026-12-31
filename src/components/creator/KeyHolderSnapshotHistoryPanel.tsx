import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Download, Loader2, RefreshCw, Camera } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { keyHolderSnapshotService, type KeyHolderSnapshot } from '@/services/keyHolderSnapshot.service';

const PAGE_SIZE = 20;
const queryKey = (keyId: string) => ['creators', keyId, 'key-holder-snapshots'] as const;

function formatSupply(value: string | number): string {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric.toLocaleString() : String(value);
}

function downloadSnapshot(snapshot: KeyHolderSnapshot): void {
  const proof = {
    snapshot_id: snapshot.snapshot_id,
    ledger_seq: snapshot.ledger_seq,
    holder_count: snapshot.holder_count,
    total_supply: snapshot.total_supply,
    merkle_root: snapshot.merkle_root,
  };
  const blob = new Blob([JSON.stringify(proof, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `key-snapshot-${snapshot.snapshot_id}-proof.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

interface Props {
  keyId: string;
  canTakeSnapshot: boolean;
}

export default function KeyHolderSnapshotHistoryPanel({ keyId, canTakeSnapshot }: Props) {
  const queryClient = useQueryClient();
  const [copiedRoot, setCopiedRoot] = useState<string | null>(null);
  const snapshotsQuery = useInfiniteQuery({
    queryKey: queryKey(keyId),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => keyHolderSnapshotService.getSnapshots(keyId, pageParam, PAGE_SIZE),
    getNextPageParam: (lastPage, pages) => lastPage.hasMore ? pages.length + 1 : undefined,
    enabled: Boolean(keyId),
    staleTime: 30_000,
  });
  const takeSnapshot = useMutation({
    mutationFn: () => keyHolderSnapshotService.takeSnapshot(keyId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKey(keyId) });
      toast.success('Snapshot created successfully.');
    },
    onError: () => toast.error('Could not create a snapshot. Please try again.'),
  });

  const snapshots = snapshotsQuery.data?.pages.flatMap(page => page.snapshots) ?? [];

  const copyRoot = async (root: string) => {
    try {
      await navigator.clipboard.writeText(root);
      setCopiedRoot(root);
      toast.success('Merkle root copied.');
      window.setTimeout(() => setCopiedRoot(current => current === root ? null : current), 1800);
    } catch {
      toast.error('Clipboard access is unavailable in this browser.');
    }
  };

  return (
    <section className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8" data-testid="key-holder-snapshot-history">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-grotesque text-xl font-black tracking-tight">Holder snapshot history</h2>
          <p className="mt-2 text-sm text-white/50">Immutable holder-distribution checkpoints and their Merkle roots.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void snapshotsQuery.refetch()} disabled={snapshotsQuery.isFetching} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/5 disabled:opacity-50">
            <RefreshCw size={15} className={snapshotsQuery.isFetching ? 'animate-spin' : ''} /> Refresh
          </button>
          {canTakeSnapshot && (
            <button type="button" onClick={() => takeSnapshot.mutate()} disabled={takeSnapshot.isPending} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50" data-testid="take-key-snapshot">
              {takeSnapshot.isPending ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
              {takeSnapshot.isPending ? 'Taking snapshot…' : 'Take Snapshot'}
            </button>
          )}
        </div>
      </div>

      {snapshotsQuery.isLoading && <p className="py-10 text-center text-sm text-white/50">Loading snapshot history…</p>}
      {snapshotsQuery.isError && (
        <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">
          Could not load snapshot history. <button type="button" onClick={() => void snapshotsQuery.refetch()} className="font-bold underline">Try again</button>
        </div>
      )}
      {!snapshotsQuery.isLoading && !snapshotsQuery.isError && snapshots.length === 0 && (
        <div className="rounded-xl border border-dashed border-white/15 px-5 py-10 text-center">
          <p className="font-semibold text-white">No snapshots yet</p>
          <p className="mt-2 text-sm text-white/50">Create the first holder snapshot to establish a verifiable distribution checkpoint.</p>
        </div>
      )}

      {snapshots.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="border-b border-white/10 text-[0.68rem] uppercase tracking-wider text-white/45">
              <tr>
                <th className="px-3 py-3">Snapshot ID</th>
                <th className="px-3 py-3">Ledger</th>
                <th className="px-3 py-3">Holders</th>
                <th className="px-3 py-3">Total supply</th>
                <th className="px-3 py-3">Merkle root</th>
                <th className="px-3 py-3">Proof</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {snapshots.map(snapshot => (
                <tr key={String(snapshot.snapshot_id)} className="hover:bg-white/[0.025]">
                  <td className="px-3 py-4 font-mono text-xs text-white/75">{snapshot.snapshot_id}</td>
                  <td className="px-3 py-4 tabular-nums">{formatSupply(snapshot.ledger_seq)}</td>
                  <td className="px-3 py-4 tabular-nums">{formatSupply(snapshot.holder_count)}</td>
                  <td className="px-3 py-4 tabular-nums">{formatSupply(snapshot.total_supply)}</td>
                  <td className="px-3 py-4">
                    <button type="button" onClick={() => void copyRoot(snapshot.merkle_root)} title="Copy full Merkle root" aria-label={`Copy Merkle root for snapshot ${snapshot.snapshot_id}`} className="inline-flex items-center gap-2 font-mono text-xs text-amber-200 hover:text-amber-100">
                      <span>{snapshot.merkle_root ? `${snapshot.merkle_root.slice(0, 10)}…${snapshot.merkle_root.slice(-8)}` : 'Unavailable'}</span>
                      {copiedRoot === snapshot.merkle_root ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </td>
                  <td className="px-3 py-4">
                    <button type="button" onClick={() => downloadSnapshot(snapshot)} disabled={!snapshot.merkle_root} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5 disabled:opacity-40">
                      <Download size={13} /> Download Proof
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {snapshotsQuery.hasNextPage && (
        <div className="mt-6 text-center">
          <button type="button" onClick={() => void snapshotsQuery.fetchNextPage()} disabled={snapshotsQuery.isFetchingNextPage} className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/5 disabled:opacity-50" data-testid="load-more-snapshots">
            {snapshotsQuery.isFetchingNextPage ? 'Loading…' : 'Load more snapshots'}
          </button>
        </div>
      )}
    </section>
  );
}
