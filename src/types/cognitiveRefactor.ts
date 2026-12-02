export type CodeSmellKind =
    | 'arrow_anti_pattern'
    | 'god_function'
    | 'duplicate_condition_branches'
    | 'unhandled_promise_rejection';

export type RefactorTransformKind =
    | 'guard_clause_inversion'
    | 'strategy_pattern_extraction'
    | 'functional_pipeline_conversion'
    | 'async_error_boundary_wrap';

export interface DetectedCodeSmell {
    id: string;
    kind: CodeSmellKind;
    title: string;
    severity: 'high' | 'medium';
    functionName: string;
    startLine: number;
    endLine: number;
    maxNestingDepth: number;
    complexityContribution: number;
    description: string;
    appliedTransform: RefactorTransformKind;
}

export interface SplitDiffRow {
    rowNumber: number;
    beforeLineNumber: number | null;
    beforeText: string;
    afterLineNumber: number | null;
    afterText: string;
    changeType: 'unchanged' | 'removed' | 'added' | 'modified';
}

export interface BenchmarkComparison {
    iterations: number;
    beforeMeanMs: number;
    afterMeanMs: number;
    beforeP95Ms: number;
    afterP95Ms: number;
    throughputDeltaPct: number;
    branchesEvaluatedBefore: number;
    branchesEvaluatedAfter: number;
}

export interface CognitiveRefactorReport {
    filePath: string;
    generatedAt: string;
    parserBackend: 'web_tree_sitter' | 'structural_cst_fallback';
    beforeComplexity: number;
    afterComplexity: number;
    reductionPct: number;
    smellsDetected: DetectedCodeSmell[];
    transformsApplied: RefactorTransformKind[];
    beforeCode: string;
    afterCode: string;
    splitDiffRows: SplitDiffRow[];
    benchmark: BenchmarkComparison;
}