export interface WebRtcKeystrokePayload {
  battleId?: string;
  userId?: string;
  sequence?: number;
  timestamp?: number;
  cursorPosition?: number;
  deltaLength?: number;
  key?: string;
  patchSnippet?: string;
  [key: string]: unknown;
}

export interface WebRtcSignalPayload {
  type: 'offer' | 'answer' | 'candidate';
  candidate?: RTCIceCandidate;
  sdp?: string;
}

export class WebRtcBattleMesh<TPayload = WebRtcKeystrokePayload> {
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private onKeystrokeSync?: (data: TPayload) => void;

  constructor(onKeystrokeSync?: (data: TPayload) => void) {
    this.onKeystrokeSync = onKeystrokeSync;
  }

  public initializePeer(
    isInitiator: boolean,
    onSignal: (signal: WebRtcSignalPayload) => void,
  ): void {
    if (typeof window === 'undefined') return;

    this.peerConnection = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
      ],
    });

    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        onSignal({ type: 'candidate', candidate: event.candidate });
      }
    };

    if (isInitiator) {
      this.dataChannel = this.peerConnection.createDataChannel('battle-keystrokes', {
        ordered: false, // Low-latency UDP semantics
        maxRetransmits: 0,
      });
      this.setupDataChannel(this.dataChannel);
    } else {
      this.peerConnection.ondatachannel = (event) => {
        this.dataChannel = event.channel;
        this.setupDataChannel(this.dataChannel);
      };
    }
  }

  private setupDataChannel(channel: RTCDataChannel): void {
    channel.onmessage = (event) => {
      if (this.onKeystrokeSync && typeof event.data === 'string') {
        try {
          const parsed = JSON.parse(event.data) as TPayload;
          this.onKeystrokeSync(parsed);
        } catch {
          // Ignore malformed JSON frames
        }
      }
    };
  }

  public sendKeystrokeP2P(data: TPayload): boolean {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify(data));
      return true;
    }
    return false;
  }
}
