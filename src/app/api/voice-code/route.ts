import { NextRequest, NextResponse } from 'next/server';
import { executeAstVoiceRefactoring } from '@/lib/voice/astVoiceCompiler';
import {
    applyCrdtDelta,
    createCrdtDeltaPacket,
    transformDeltaAgainstConcurrentPeer,
} from '@/lib/voice/crdtDocumentSync';

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as {
            documentText?: string;
            transcript?: string;
            clientId?: string;
            baseRevision?: number;
            lamportClock?: number;
            concurrentPeerInsert?: { offset: number; text: string };
        };

        if (typeof body.documentText !== 'string' || !body.transcript) {
            return NextResponse.json(
                { error: 'Payload must include `documentText` and `transcript`.' },
                { status: 400 }
            );
        }

        const result = executeAstVoiceRefactoring({
            documentText: body.documentText,
            transcript: body.transcript,
            clientId: body.clientId || 'voice_local_user',
            baseRevision: body.baseRevision ?? 1,
            lamportClock: body.lamportClock ?? 1,
        });

        // Optional concurrent peer typist CRDT reconciliation simulation
        let convergedWithPeerText: string | null = null;
        if (body.concurrentPeerInsert) {
            const peerDelta = createCrdtDeltaPacket({
                beforeText: body.documentText,
                afterText:
                    body.documentText.slice(0, body.concurrentPeerInsert.offset) +
                    body.concurrentPeerInsert.text +
                    body.documentText.slice(body.concurrentPeerInsert.offset),
                clientId: 'peer_typist_b',
                baseRevision: body.baseRevision ?? 1,
                lamportClock: body.lamportClock ?? 1,
                source: 'peer_typist',
                summary: 'Concurrent peer keystroke',
            });

            const docAfterPeer = applyCrdtDelta(body.documentText, peerDelta.ops);
            const transformedVoice = transformDeltaAgainstConcurrentPeer(
                result.crdtDelta,
                peerDelta
            );
            convergedWithPeerText = applyCrdtDelta(docAfterPeer, transformedVoice.ops);
        }

        return NextResponse.json(
            {
                ...result,
                convergedWithPeerText,
            },
            { status: 200 }
        );
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Voice AST transformation failed';
        return NextResponse.json({ error: message }, { status: 400 });
    }
}