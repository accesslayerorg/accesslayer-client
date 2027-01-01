import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReferralLinkPanel from '../ReferralLinkPanel';

describe('ReferralLinkPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('copies generated URL and shows Copied! then resets', async () => {
    const writeMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeMock },
    });

    render(<ReferralLinkPanel initialKeyId={"alpha"} keys={[{ id: 'alpha' }]} />);

    const btn = screen.getByRole('button', { name: /Copy/i });
    await act(async () => {
      fireEvent.click(btn);
    });

    expect(writeMock).toHaveBeenCalledWith('/keys/alpha?ref=');
    expect(screen.getByText('Copied!')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByText('Copied!')).toBeNull();
  });
});
