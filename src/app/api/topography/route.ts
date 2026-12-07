import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { buildTopographyGraph } from '@/lib/topography/analyser';
import type { LiveTelemetryPayload } from '@/types/topography';

function isWithinWorkspace(workspaceRoot: string, candidatePath: string): boolean {
    const relative = path.relative(workspaceRoot, candidatePath);
    return (
        relative === '' ||
        (!relative.startsWith('..') && !path.isAbsolute(relative))
    );
}

function resolveWorkspaceTargetDir(repoParam: string | null): string | null {
    const workspaceRoot = fs.realpathSync(process.cwd());
    if (!repoParam || !repoParam.trim()) {
        return workspaceRoot;
    }

    const candidate = path.resolve(workspaceRoot, repoParam.trim());
    if (!isWithinWorkspace(workspaceRoot, candidate)) {
        return null;
    }

    try {
        const realCandidate = fs.realpathSync(candidate);
        return isWithinWorkspace(workspaceRoot, realCandidate) ? realCandidate : null;
    } catch {
        // Defer non-existent/unreadable path error handling downstream only after containment check passes
        return candidate;
    }
}

// In-memory live developer cursor & test-failure state (can be synced via Socket.IO or CI webhook)
const liveTelemetry: Required<LiveTelemetryPayload> = {
    cursors: {},
    failedModules: [],
};

export async function GET(request: NextRequest) {
    try {
        const repoParam = request.nextUrl.searchParams.get('repoPath');
        const targetDir = resolveWorkspaceTargetDir(repoParam);
        if (!targetDir) {
            return NextResponse.json(
                { error: 'Invalid repoPath: path must remain inside workspace root' },
                { status: 400 }
            );
        }

        const graph = await buildTopographyGraph(targetDir, liveTelemetry);
        return NextResponse.json(graph, { status: 200 });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown topography error';
        return NextResponse.json(
            { error: 'Failed to analyze repository topography', details: message },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as LiveTelemetryPayload;
        if (body.cursors && typeof body.cursors === 'object') {
            liveTelemetry.cursors = { ...liveTelemetry.cursors, ...body.cursors };
        }
        if (Array.isArray(body.failedModules)) {
            liveTelemetry.failedModules = body.failedModules;
        }
        return NextResponse.json({ ok: true, telemetry: liveTelemetry }, { status: 200 });
    } catch {
        return NextResponse.json({ error: 'Invalid telemetry payload' }, { status: 400 });
    }
}