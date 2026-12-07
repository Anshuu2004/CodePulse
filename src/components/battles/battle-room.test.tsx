import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BattleRoom } from './battle-room';
import { WebRtcBattleMesh } from './webrtc-battle-mesh';

describe('BattleRoom', () => {
  beforeEach(() => {
    vi.spyOn(WebRtcBattleMesh.prototype, 'initialize').mockResolvedValue(undefined);
    vi.spyOn(WebRtcBattleMesh.prototype, 'destroy').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders cleanly with deterministic initial diagnostics and registers signaling listeners', () => {
    const on = vi.fn();
    const off = vi.fn();
    const dateNowSpy = vi.spyOn(Date, 'now');

    const { unmount } = render(
      <BattleRoom
        battleId="battle-7573"
        userId="user-1"
        username="alice"
        opponentUsername="bob"
        socket={{ emit: vi.fn(), on, off }}
      />
    );

    expect(dateNowSpy).not.toHaveBeenCalled();
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('YOUR WORKSPACE (alice)')).toBeInTheDocument();
    expect(on).toHaveBeenCalledWith('webrtc:p2p_offer', expect.any(Function));
    expect(on).toHaveBeenCalledWith('webrtc:p2p_state_verified', expect.any(Function));

    unmount();
    expect(off).toHaveBeenCalledWith('webrtc:p2p_offer', expect.any(Function));
  });
});
