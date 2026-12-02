export type BuildArtifactKind = 'wasm_binary' | 'ts_transpile' | 'container_layer';

export interface MerkleDagChunkRef {
    index: number;
    sha256: string;
    byteLength: number;
}

export interface MerkleDagManifest {
    rootCid: string; // Content-addressable SHA-256 root over ordered chunk hashes + metadata
    artifactKey: string; // Deterministic build input key (compilerVersion + sourceTreeHash)
    kind: BuildArtifactKind;
    totalBytes: number;
    chunkSizeBytes: number;
    chunks: MerkleDagChunkRef[];
    createdAt: string;
    publisherPeerId: string;
    signature: string; // HMAC/Ed25519 manifest attestation
}

export interface PeerCacheNodeInfo {
    peerId: string;
    region: string;
    nodeType: 'browser_peer' | 'regional_edge';
    advertisedRoots: string[];
    lastHeartbeat: number;
}

export interface WebRtcSignalMessage {
    id: string;
    fromPeerId: string;
    toPeerId: string;
    signalType: 'offer' | 'answer' | 'ice_candidate';
    payload: unknown;
    createdAt: number;
}

export interface CacheFetchTelemetry {
    rootCid: string;
    artifactKey: string;
    source: 'local_cas' | 'webrtc_p2p_mesh' | 'regional_edge_fallback';
    servingPeerId: string;
    bytesTransferred: number;
    chunksVerified: number;
    poisonedChunksRejected: number;
    elapsedMs: number;
    coldBuildBaselineMs: number;
    speedupPct: number;
    cloudEgressSavedBytes: number;
}