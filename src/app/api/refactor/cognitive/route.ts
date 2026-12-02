import { NextRequest, NextResponse } from 'next/server';
import { reduceCognitiveComplexity } from '@/lib/refactor/cognitiveComplexityEngine';

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as {
            sourceCode?: string;
            filePath?: string;
        };

        if (typeof body.sourceCode !== 'string' || !body.sourceCode.trim()) {
            return NextResponse.json(
                { error: 'Request payload must include non-empty `sourceCode`.' },
                { status: 400 }
            );
        }

        const report = await reduceCognitiveComplexity(
            body.sourceCode,
            body.filePath || 'src/services/orderProcessor.ts'
        );

        return NextResponse.json(report, { status: 200 });
    } catch (err) {
        const message =
            err instanceof Error ? err.message : 'Cognitive complexity reduction failed';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}