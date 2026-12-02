export type VulnerabilityCwe =
    | 'CWE-89'  // SQL Injection
    | 'CWE-78'  // OS Command Injection
    | 'CWE-22'  // Path Traversal
    | 'CWE-79'  // Cross-Site Scripting (XSS)
    | 'CWE-918'; // Server-Side Request Forgery (SSRF)

export type FindingSeverity = 'critical' | 'high' | 'medium';

export interface SemgrepRuleSpec {
    ruleId: string;
    cwe: VulnerabilityCwe;
    title: string;
    severity: FindingSeverity;
    sinkPattern: RegExp;
    sanitizerPattern: RegExp;
    description: string;
}

export interface CfgBasicBlock {
    blockId: string;
    startLine: number;
    endLine: number;
    statements: string[];
    taintedVarsIn: string[];
    taintedVarsOut: string[];
    successors: string[];
}

export interface TaintHop {
    stepNumber: number;
    blockId: string;
    lineNumber: number;
    variable: string;
    codeSnippet: string;
    role: 'taint_source' | 'cfg_propagation' | 'unsanitized_sink';
}

export interface InteractiveExploitDemo {
    attackVectorTitle: string;
    maliciousPayload: string;
    injectedRuntimeQueryOrCommand: string;
    attackerOutcome: string;
    steps: Array<{
        stepIndex: number;
        label: string;
        lineNumber: number;
        taintedStateSummary: string;
        highlightColor: 'amber' | 'orange' | 'rose';
    }>;
}

export interface SynthesizedSecurityPatch {
    patchId: string;
    patchedCode: string;
    unifiedDiff: string;
    strategySummary: string;
    regressionVerification: {
        passed: boolean;
        testsExecuted: number;
        testsPassed: number;
        durationMs: number;
        semanticsPreservedProof: string;
    };
}

export interface SecurityVulnerabilityFinding {
    findingId: string;
    ruleId: string;
    cwe: VulnerabilityCwe;
    title: string;
    severity: FindingSeverity;
    filePath: string;
    sourceLine: number;
    sinkLine: number;
    taintPath: TaintHop[];
    exploitDemo: InteractiveExploitDemo;
    patch: SynthesizedSecurityPatch;
}

export interface SecurityAuditReport {
    matchId: string;
    filePath: string;
    scannedAt: string;
    cfgBlocksAnalyzed: number;
    rulesEvaluated: number;
    findings: SecurityVulnerabilityFinding[];
}

export interface ApplyPatchPrResult {
    created: boolean;
    mode: 'github_api' | 'local_branch_patch';
    prNumber: number;
    prUrl: string;
    branchName: string;
    title: string;
    commitSha: string;
}