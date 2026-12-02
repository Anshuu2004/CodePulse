export interface AcousticTelemetry {
    beamformingAngleDeg: number;
    estimatedSnrDb: number;
    keyboardTransientsSuppressed: number;
    voiceActivityDetected: boolean;
    noiseFloorRms: number;
}

export type VoiceCommandKind =
    | 'extract_function'
    | 'rename_symbol'
    | 'wrap_try_catch'
    | 'generate_interface'
    | 'unknown';

export interface ParsedVoiceIntent {
    kind: VoiceCommandKind;
    rawTranscript: string;
    startLine?: number;
    endLine?: number;
    targetName?: string;
    secondaryName?: string;
    isAsync?: boolean;
    confidence: number;
}

export interface LspSymbolEntry {
    symbol: string;
    importPath: string;
    isDefault?: boolean;
    typeSignature?: string;
}

export type CrdtOp =
    | { retain: number }
    | { delete: number }
    | { insert: string };

export interface CrdtDeltaPacket {
    opId: string;
    clientId: string;
    lamportClock: number;
    baseRevision: number;
    ops: CrdtOp[];
    source: 'voice_ast_engine' | 'peer_typist';
    summary: string;
}

export interface VoiceTransformResult {
    intent: ParsedVoiceIntent;
    inferredParams: string[];
    resolvedImports: LspSymbolEntry[];
    formattedDocument: string;
    crdtDelta: CrdtDeltaPacket;
    astDiagnostics: string[];
}