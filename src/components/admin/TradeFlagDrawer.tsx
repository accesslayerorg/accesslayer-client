import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { useReviewTradeFlag } from '../../hooks/useTradeFlags';
import type { FlagDecision, TradeFlag } from '../../types/tradeFlags';

export const walletPath = (addr: string) => `/wallet/${addr}`; // ADJUST: wallet profile route

const short = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

interface Props {
  flag: TradeFlag | null;
  onClose: () => void;
}

export default function TradeFlagDrawer({ flag, onClose }: Props) {
  const [note, setNote] = useState('');
  const review = useReviewTradeFlag();

  if (!flag) return null;

  const submit = (decision: FlagDecision) => {
    if (!note.trim()) return;
    review.mutate(
      { id: flag.id, decision, note: note.trim() },
      { onError: () => toast.error('Could not update flag') }
    );
    setNote('');
    onClose();
  };

  const timeline = [...flag.relatedTrades].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed right-0 top-0 z-50 h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl"
        >
          <Dialog.Title className="text-lg font-semibold">Flag: {flag.rule}</Dialog.Title>

          <section className="mt-4 space-y-1 text-sm">
            <p>Score: {flag.score}</p>
            <p>
              Funding source:{' '}
              {flag.fundingSource ? (
                <Link className="underline" to={walletPath(flag.fundingSource.address)}>
                  {flag.fundingSource.label ?? short(flag.fundingSource.address)}
                </Link>
              ) : (
                'Unknown'
              )}
            </p>
          </section>

          <section className="mt-4">
            <h3 className="text-sm font-medium">Related trades</h3>
            <ol className="mt-2 space-y-2 border-l pl-4" data-testid="timeline">
              {timeline.map((t) => (
                <li key={t.id} className="text-sm">
                  <time className="block text-xs text-gray-500">
                    {new Date(t.timestamp).toLocaleString()}
                  </time>
                  {short(t.buyer)} ← {short(t.seller)} · key {t.keyId} · {t.amount}
                </li>
              ))}
              {timeline.length === 0 && <li className="text-sm text-gray-500">None</li>}
            </ol>
          </section>

          <section className="mt-6">
            <label htmlFor="flag-note" className="text-sm font-medium">
              Note (required)
            </label>
            <textarea
              id="flag-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 w-full rounded border p-2 text-sm"
              rows={3}
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={!note.trim()}
                onClick={() => submit('confirm')}
                className="rounded bg-red-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
              >
                Confirm
              </button>
              <button
                type="button"
                disabled={!note.trim()}
                onClick={() => submit('dismiss')}
                className="rounded border px-3 py-1.5 text-sm disabled:opacity-50"
              >
                Dismiss
              </button>
            </div>
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
