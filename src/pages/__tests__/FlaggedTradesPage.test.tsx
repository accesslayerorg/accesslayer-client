import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import FlaggedTradesPage from '../FlaggedTradesPage';
import * as svc from '../../services/tradeFlags.service';
import type { TradeFlag } from '../../types/tradeFlags';

vi.mock('../../services/tradeFlags.service');

const flag = (id: string, rule = 'circular'): TradeFlag => ({
  id,
  rule,
  score: 80,
  status: 'pending',
  buyerWallet: 'GBUYER000000000000',
  sellerWallet: 'GSELLER00000000000',
  keyId: 'k1',
  amount: 10,
  createdAt: '2026-11-01T00:00:00Z',
  fundingSource: null,
  relatedTrades: [
    { id: 't1', buyer: 'a', seller: 'b', keyId: 'k1', amount: 1, timestamp: '2026-11-01T00:00:00Z' },
  ],
});

function renderPage(url = '/admin/flagged-trades') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <FlaggedTradesPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('FlaggedTradesPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(svc.fetchTradeFlags).mockResolvedValue({
      items: [flag('1'), flag('2')],
      nextCursor: null,
    });
    vi.mocked(svc.reviewTradeFlag).mockResolvedValue(undefined);
  });

  it('applies filters from the URL', async () => {
    renderPage('/admin/flagged-trades?rule=circular&minScore=50');
    await screen.findAllByText('circular');
    expect(svc.fetchTradeFlags).toHaveBeenCalledWith(
      expect.objectContaining({ rule: 'circular', minScore: 50 }),
      undefined
    );
  });

  it('refetches when a filter changes', async () => {
    renderPage();
    await screen.findAllByText('circular');
    await userEvent.type(screen.getByLabelText('Rule'), 'x');
    await waitFor(() =>
      expect(svc.fetchTradeFlags).toHaveBeenLastCalledWith(
        expect.objectContaining({ rule: 'x' }),
        undefined
      )
    );
  });

  it('loads the next cursor page', async () => {
    vi.mocked(svc.fetchTradeFlags)
      .mockResolvedValueOnce({ items: [flag('1')], nextCursor: 'c2' })
      .mockResolvedValueOnce({ items: [flag('3', 'self-trade')], nextCursor: null });
    renderPage();
    await userEvent.click(await screen.findByText('Load more'));
    expect(await screen.findByText('self-trade')).toBeInTheDocument();
    expect(svc.fetchTradeFlags).toHaveBeenLastCalledWith(expect.anything(), 'c2');
  });

  it('requires a note, then confirms and removes the row', async () => {
    vi.mocked(svc.fetchTradeFlags)
      .mockResolvedValueOnce({
        items: [flag('1'), flag('2')],
        nextCursor: null,
      })
      .mockResolvedValue({ items: [flag('2')], nextCursor: null });
    renderPage();
    const rows = await screen.findAllByText('circular');
    await userEvent.click(rows[0]);

    const confirm = await screen.findByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    expect(screen.getByTestId('timeline').children).toHaveLength(1);

    await userEvent.type(screen.getByLabelText(/Note/), 'wash ring');
    await userEvent.click(confirm);

    await waitFor(() =>
      expect(svc.reviewTradeFlag).toHaveBeenCalledWith('1', 'confirm', 'wash ring')
    );
    await waitFor(() => expect(screen.getAllByText('circular')).toHaveLength(1));
  });

  it('dismisses with a note', async () => {
    renderPage();
    await userEvent.click((await screen.findAllByText('circular'))[0]);
    await userEvent.type(await screen.findByLabelText(/Note/), 'false positive');
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() =>
      expect(svc.reviewTradeFlag).toHaveBeenCalledWith('1', 'dismiss', 'false positive')
    );
  });
});
