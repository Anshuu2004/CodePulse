import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WebRtcVoiceChannel, FALLBACK_ICE_SERVERS } from './voice-channel';

class MockRTCPeerConnection {
  public onicecandidate: ((ev: { candidate: unknown }) => void) | null = null;
  public onconnectionstatechange: (() => void) | null = null;
  public ontrack: ((ev: unknown) => void) | null = null;
  public connectionState = 'new';

  addTrack = vi.fn();
  createDataChannel = vi.fn(() => ({
    readyState: 'open',
    send: vi.fn(),
    close: vi.fn(),
    onopen: null,
    onclose: null,
    onmessage: null,
  }));
  close = vi.fn();
}

describe('WebRtcVoiceChannel (#1052)', () => {
  let voiceChannel: WebRtcVoiceChannel;

  beforeEach(() => {
    vi.stubGlobal('RTCPeerConnection', MockRTCPeerConnection);
    voiceChannel = new WebRtcVoiceChannel({
      battleId: 'battle-1052',
      userId: 'user-a',
      username: 'Alice',
      iceServers: FALLBACK_ICE_SERVERS,
    });
  });

  afterEach(() => {
    voiceChannel.destroy();
    vi.unstubAllGlobals();
  });

  it('initializes local media stream and handles mute state even when MediaStream is unavailable', async () => {
    const stream = await voiceChannel.initializeLocalMedia();
    expect(stream).toBeDefined();

    expect(voiceChannel.getIsMuted()).toBe(false);
    voiceChannel.setMute(true);
    expect(voiceChannel.getIsMuted()).toBe(true);
    voiceChannel.setMute(false);
    expect(voiceChannel.getIsMuted()).toBe(false);
  });

  it('creates peer connection with ICE servers and data channel', () => {
    const onIceCandidate = vi.fn();
    const pc = voiceChannel.createPeerConnection(
      'peer-bob',
      'user-b',
      'Bob',
      onIceCandidate,
    );

    expect(pc).toBeDefined();
    voiceChannel.removePeer('peer-bob');
  });

  it('destroys cleanly and releases media tracks', () => {
    expect(() => voiceChannel.destroy()).not.toThrow();
  });
});
