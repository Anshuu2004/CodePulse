import crypto from 'node:crypto';
import type {
    BuildArtifactKind,
    MerkleDagChunkRef,
    MerkleDagManifest,
} from '@/types/p2pBuildCache';

const DEFAULT_CHUNK_SIZE = 64 * 1024; // 64 KB CAS blocks
const LEAF_DOMAIN = Buffer.from([0x00]);
const DAG_DOMAIN = Buffer.from([0x01]);

function getManifestSigningKey(): string {
    return process.env.CODEPULSE_CAS_SIGNING_KEY || 'codepulse-merkle-cas-mesh-key-2026';
}

/**
 * Compute domain-separated SHA-256 digest for a single CAS artifact chunk.
 */
export function computeChunkSha256(chunkBytes: Uint8Array): string {
    return crypto
        .createHash('sha256')
        .update(Buffer.concat([LEAF_DOMAIN, Buffer.from(chunkBytes)]))
        .digest('hex');
}

/**
 * Compute deterministic root CID over ordered chunk hashes and artifact metadata.
 */
export function computeMerkleDagRoot(
    artifactKey: string,
    kind: BuildArtifactKind,
    chunks: MerkleDagChunkRef[]
): string {
    const hash = crypto.createHash('sha256').update(DAG_DOMAIN);
    hash.update(`${artifactKey}|${kind}|${chunks.length}|`);
    for (const c of chunks) {
        hash.update(`${c.index}:${c.sha256}:${c.byteLength};`);
    }
    return `bafy2bzace${hash.digest('hex').slice(0, 48)}`;
}

export function signMerkleDagManifest(
    unsigned: Omit<MerkleDagManifest, 'signature'>
): string {
    return crypto
        .createHmac('sha256', getManifestSigningKey())
        .update(JSON.stringify(unsigned))
        .digest('hex');
}

export function verifyMerkleDagManifestSignature(manifest: MerkleDagManifest): boolean {
    const { signature, ...unsigned } = manifest;
    const expected = signMerkleDagManifest(unsigned);
    return signature === expected;
}

/**
 * Split a compiled artifact buffer into deterministic SHA-256 CAS chunks and
 * construct a signed Merkle DAG manifest.
 */
export function buildContentAddressableDag(params: {
    artifactKey: string;
    kind: BuildArtifactKind;
    payload: Uint8Array;
    publisherPeerId: string;
    chunkSizeBytes?: number;
}): {
    manifest: MerkleDagManifest;
    blockMap: Map<string, Uint8Array>;
} {
    const chunkSize = params.chunkSizeBytes ?? DEFAULT_CHUNK_SIZE;
    const blockMap = new Map<string, Uint8Array>();
    const chunks: MerkleDagChunkRef[] = [];

    for (let offset = 0, index = 0; offset < params.payload.byteLength; offset += chunkSize, index++) {
        const slice = params.payload.subarray(
            offset,
            Math.min(params.payload.byteLength, offset + chunkSize)
        );
        const sha256 = computeChunkSha256(slice);
        blockMap.set(sha256, new Uint8Array(slice));
        chunks.push({
            index,
            sha256,
            byteLength: slice.byteLength,
        });
    }

    // Handle empty artifact edge case cleanly
    if (chunks.length === 0) {
        const empty = new Uint8Array(0);
        const sha256 = computeChunkSha256(empty);
        blockMap.set(sha256, empty);
        chunks.push({ index: 0, sha256, byteLength: 0 });
    }

    const rootCid = computeMerkleDagRoot(params.artifactKey, params.kind, chunks);
    const unsigned: Omit<MerkleDagManifest, 'signature'> = {
        rootCid,
        artifactKey: params.artifactKey,
        kind: params.kind,
        totalBytes: params.payload.byteLength,
        chunkSizeBytes: chunkSize,
        chunks,
        createdAt: new Date().toISOString(),
        publisherPeerId: params.publisherPeerId,
    };

    const manifest: MerkleDagManifest = {
        ...unsigned,
        signature: signMerkleDagManifest(unsigned),
    };

    return { manifest, blockMap };
}

/**
 * Verify every chunk against its expected SHA-256 digest in the Merkle DAG manifest
 * and reassemble the full artifact buffer. Rejects any poisoned block immediately.
 */
export function verifyAndReassembleDag(
    manifest: MerkleDagManifest,
    blockMap: Map<string, Uint8Array>
): Uint8Array {
    if (!verifyMerkleDagManifestSignature(manifest)) {
        throw new Error('Merkle DAG manifest signature verification failed: untrusted manifest.');
    }

    const expectedRoot = computeMerkleDagRoot(
        manifest.artifactKey,
        manifest.kind,
        manifest.chunks
    );
    if (expectedRoot !== manifest.rootCid) {
        throw new Error('Merkle DAG root CID mismatch: manifest structure tampered.');
    }

    const output = new Uint8Array(manifest.totalBytes);
    let writeOffset = 0;

    for (const chunkRef of manifest.chunks) {
        const rawBlock = blockMap.get(chunkRef.sha256);
        if (!rawBlock) {
            throw new Error(`Missing CAS block ${chunkRef.sha256} (index ${chunkRef.index}).`);
        }

        const actualSha = computeChunkSha256(rawBlock);
        if (actualSha !== chunkRef.sha256) {
            throw new Error(
                `CAS integrity violation (artifact poisoning blocked) at chunk #${chunkRef.index}: expected ${chunkRef.sha256}, got ${actualSha}`
            );
        }

        output.set(rawBlock, writeOffset);
        writeOffset += rawBlock.byteLength;
    }

    return output;
}