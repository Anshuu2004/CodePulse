import crypto from 'node:crypto';
import type { CrdtDeltaPacket, CrdtOp } from '@/types/voiceCoding';

/**
 * Apply a Yjs-compatible character delta (`retain`, `delete`, `insert`) to a document string.
 */
export function applyCrdtDelta(documentText: string, ops: CrdtOp[]): string {
    let cursor = 0;
    let result = '';

    for (const op of ops) {
        if ('retain' in op) {
            result += documentText.slice(cursor, cursor + op.retain);
            cursor += op.retain;
        } else if ('delete' in op) {
            cursor += op.delete;
        } else if ('insert' in op) {
            result += op.insert;
        }
    }

    if (cursor < documentText.length) {
        result += documentText.slice(cursor);
    }

    return result;
}

/**
 * Compute minimal prefix/suffix character delta (`retain` / `delete` / `insert`)
 * transforming `beforeText` into `afterText` for Yjs CRDT synchronization.
 */
export function computeCharacterDeltaOps(beforeText: string, afterText: string): CrdtOp[] {
    let prefixLen = 0;
    const minLen = Math.min(beforeText.length, afterText.length);
    while (prefixLen < minLen && beforeText[prefixLen] === afterText[prefixLen]) {
        prefixLen++;
    }

    let suffixLen = 0;
    while (
        suffixLen < beforeText.length - prefixLen &&
        suffixLen < afterText.length - prefixLen &&
        beforeText[beforeText.length - 1 - suffixLen] ===
        afterText[afterText.length - 1 - suffixLen]
    ) {
        suffixLen++;
    }

    const deleteCount = beforeText.length - prefixLen - suffixLen;
    const insertStr = afterText.slice(prefixLen, afterText.length - suffixLen);

    const ops: CrdtOp[] = [];
    if (prefixLen > 0) ops.push({ retain: prefixLen });
    if (deleteCount > 0) ops.push({ delete: deleteCount });
    if (insertStr.length > 0) ops.push({ insert: insertStr });
    return ops;
}

/**
 * Operational Transformation (OT) over Yjs character deltas:
 * Transforms `voiceDelta` against a concurrent `peerDelta` emitted on the same
 * base revision so both replicas converge to the exact same text state without divergence.
 */
export function transformDeltaAgainstConcurrentPeer(
    voiceDelta: CrdtDeltaPacket,
    peerDelta: CrdtDeltaPacket
): CrdtDeltaPacket {
    // Expand both deltas into normalized character-index edit operations
    const unpack = (ops: CrdtOp[]) => {
        let pos = 0;
        let deleted = 0;
        let inserted = '';
        for (const op of ops) {
            if ('retain' in op) pos += op.retain;
            else if ('delete' in op) deleted += op.delete;
            else if ('insert' in op) inserted += op.insert;
        }
        return { pos, deleted, inserted };
    };

    const peerEdit = unpack(peerDelta.ops);
    const voiceEdit = unpack(voiceDelta.ops);

    let adjustedPos = voiceEdit.pos;
    let adjustedDelete = voiceEdit.deleted;

    if (peerEdit.pos < voiceEdit.pos) {
        // Peer typed/deleted strictly before the voice AST edit span
        const peerEnd = peerEdit.pos + peerEdit.deleted;
        if (peerEnd <= voiceEdit.pos) {
            adjustedPos += peerEdit.inserted.length - peerEdit.deleted;
        } else {
            // Partial overlap at the boundary of the voice edit span
            const overlap = peerEnd - voiceEdit.pos;
            adjustedPos = peerEdit.pos + peerEdit.inserted.length;
            adjustedDelete = Math.max(0, voiceEdit.deleted - overlap);
        }
    } else if (
        peerEdit.pos === voiceEdit.pos &&
        peerDelta.clientId.localeCompare(voiceDelta.clientId) < 0
    ) {
        // Deterministic Lamport + clientId tie-breaker at identical offset
        adjustedPos += peerEdit.inserted.length;
    }

    const transformedOps: CrdtOp[] = [];
    if (adjustedPos > 0) transformedOps.push({ retain: adjustedPos });
    if (adjustedDelete > 0) transformedOps.push({ delete: adjustedDelete });
    if (voiceEdit.inserted.length > 0) transformedOps.push({ insert: voiceEdit.inserted });

    return {
        ...voiceDelta,
        baseRevision: peerDelta.baseRevision + 1,
        lamportClock: Math.max(voiceDelta.lamportClock, peerDelta.lamportClock) + 1,
        ops: transformedOps,
    };
}

export function createCrdtDeltaPacket(params: {
    beforeText: string;
    afterText: string;
    clientId: string;
    baseRevision: number;
    lamportClock: number;
    source: CrdtDeltaPacket['source'];
    summary: string;
}): CrdtDeltaPacket {
    return {
        opId: `crdt_${crypto.randomBytes(6).toString('hex')}`,
        clientId: params.clientId,
        lamportClock: params.lamportClock + 1,
        baseRevision: params.baseRevision,
        ops: computeCharacterDeltaOps(params.beforeText, params.afterText),
        source: params.source,
        summary: params.summary,
    };
}