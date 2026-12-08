import { describe, expect, it } from 'vitest';
import {
    analyzeFileSemanticDiff,
    generateSemanticDiffReport,
} from '../treeSitterEngine';

describe('Multi-Language Tree-Sitter Semantic Diff Engine', () => {
    it('classifies formatting and alpha-renaming as cosmetic transformations', async () => {
        const beforeCode = `
      export function calculateScore(items: number[]) {
        let total = 0;
        for (const item of items) {
          total += item;
        }
        return total;
      }
    `;

        const afterCode = `
      // Updated variable naming and formatting
      export function calculateScore(items: number[]) {
        let accumulator = 0;
        for (const element of items) {
          accumulator += element;
        }
        return accumulator;
      }
    `;

        const mutations = await analyzeFileSemanticDiff({
            filePath: 'src/lib/scoring.ts',
            beforeCode,
            afterCode,
        });

        expect(mutations).toHaveLength(1);
        expect(mutations[0].category).toBe('cosmetic');
        expect(mutations[0].severity).toBe('none');
    });

    it('detects exported API contract changes and algorithmic complexity regressions', async () => {
        const beforeCode = `
      export function matchDependencies(nodes: string[]) {
        for (const node of nodes) {
          if (node !== null) {
            return node;
          }
        }
        return null;
      }
    `;

        const afterCode = `
      export async function matchDependencies(nodes: string[], strictMode: boolean) {
        for (const a of nodes) {
          for (const b of nodes) {
            if (a === b) {
              return a;
            }
          }
        }
        return null;
      }
    `;

        const report = await generateSemanticDiffReport([
            {
                filePath: 'src/lib/graph.ts',
                beforeCode,
                afterCode,
            },
        ]);

        expect(report.stats.semanticCount).toBe(1);
        expect(report.stats.highRiskCount).toBe(1);
        expect(report.mutations[0].kind).toBe('api_contract_change');
        expect(report.mutations[0].complexityDelta.beforeDepth).toBe(1);
        expect(report.mutations[0].complexityDelta.afterDepth).toBe(2);
        expect(report.mutations[0].regressionWarnings.length).toBeGreaterThanOrEqual(2);
        expect(report.evolutionGraph.edges[0].isRegressionPath).toBe(true);
    });

    it('supports Python multi-language CST diffing for control flow alterations', async () => {
        const beforePy = `
def validate_token(token):
    if token is not None:
        return True
    return False
`;

        const afterPy = `
def validate_token(token):
    if token is not None and len(token) > 10:
        return True
    return False
`;

        const mutations = await analyzeFileSemanticDiff({
            filePath: 'worker/auth.py',
            beforeCode: beforePy,
            afterCode: afterPy,
        });

        expect(mutations[0].category).toBe('semantic');
        expect(mutations[0].kind).toBe('control_flow_alteration');
        expect(mutations[0].complexityDelta.afterBranches).toBeGreaterThan(
            mutations[0].complexityDelta.beforeBranches
        );
    });

    it('treats Python boolean "or" guards inside loops as additional branches without changing TS identifier behavior', async () => {
        const beforePy = `
def scan(items):
    for item in items:
        if item.active:
            return item
    return None
`;
        const afterPy = `
def scan(items):
    for item in items:
        if item.active or item.pinned:
            return item
    return None
`;
        const mutations = await analyzeFileSemanticDiff({
            filePath: 'worker/scanner.py',
            beforeCode: beforePy,
            afterCode: afterPy,
        });
        expect(mutations).toHaveLength(1);
        expect(mutations[0].kind).toBe('control_flow_alteration');
        expect(mutations[0].complexityDelta.beforeBranches).toBe(1);
        expect(mutations[0].complexityDelta.afterBranches).toBe(2);
    });
});