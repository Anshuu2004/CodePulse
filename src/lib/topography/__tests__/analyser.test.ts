import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { analyzeSourceCode, computeCityLayout } from '../analyser';
import { computeBlastRadius } from '@/components/topography/CodebaseTopography3D';

describe('CodePulse 3D Topography Analyzer', () => {
    it('extracts TypeScript/JSX imports, exports, and cyclomatic complexity accurately', () => {
        const sample = `
      import { formatScore } from './utils/score';
      import type { User } from '@/types/user';

      export interface PulseConfig {
        threshold: number;
      }

      export function evaluateModule(a: number, b: number): number {
        // if (ignoredInComment) {}
        if (a > 10 && b < 5) {
          return a ? 1 : 0;
        }
        for (let i = 0; i < a; i++) {
          b += i;
        }
        return b;
      }
    `;

        const rootDir = path.resolve('/workspace/codepulse');
        const filePath = path.resolve('/workspace/codepulse/src/lib/engine.ts');
        const result = analyzeSourceCode(sample, filePath, rootDir);

        expect(result.cyclomaticComplexity).toBe(5); // 1 base + if + && + ternary + for
        expect(result.imports).toEqual(['src/lib/utils/score', 'src/types/user']);
        expect(result.exports).toEqual(['PulseConfig', 'evaluateModule']);
    });

    it('packs 3D city footprints without spatial overlap', () => {
        const modules = [
            {
                id: 'src/lib/a.ts',
                label: 'a.ts',
                loc: 120,
                cyclomaticComplexity: 8,
                churn: 4,
                coveragePct: 90,
                exports: ['fnA'],
                dependencies: [],
                footprint: 4.5,
                elevation: 7.4,
                activeDeveloper: null,
                hasTestFailure: false,
            },
            {
                id: 'src/lib/b.ts',
                label: 'b.ts',
                loc: 80,
                cyclomaticComplexity: 5,
                churn: 2,
                coveragePct: 75,
                exports: ['fnB'],
                dependencies: ['src/lib/a.ts'],
                footprint: 3.2,
                elevation: 4.5,
                activeDeveloper: 'abhi',
                hasTestFailure: false,
            },
            {
                id: 'src/components/c.tsx',
                label: 'c.tsx',
                loc: 240,
                cyclomaticComplexity: 14,
                churn: 9,
                coveragePct: 60,
                exports: ['Widget'],
                dependencies: ['src/lib/b.ts'],
                footprint: 6.0,
                elevation: 13.45,
                activeDeveloper: null,
                hasTestFailure: true,
            },
        ];

        const layout = computeCityLayout(modules);

        for (let i = 0; i < layout.length; i++) {
            for (let j = i + 1; j < layout.length; j++) {
                const m1 = layout[i];
                const m2 = layout[j];
                const minDist = (m1.footprint + m2.footprint) / 2;
                const overlapX = Math.abs(m1.position.x - m2.position.x) < minDist;
                const overlapZ = Math.abs(m1.position.z - m2.position.z) < minDist;
                expect(overlapX && overlapZ).toBe(false);
            }
        }
    });

    it('propagates transitive reverse-dependency blast radius with decaying intensity', () => {
        const edges = [
            { source: 'src/services/auth.ts', target: 'src/types/session.ts' },
            { source: 'src/app/api/login/route.ts', target: 'src/services/auth.ts' },
        ];

        const impacts = computeBlastRadius('src/types/session.ts', edges);

        expect(impacts.get('src/types/session.ts')).toEqual({ hop: 0, intensity: 1.0 });
        expect(impacts.get('src/services/auth.ts')).toEqual({ hop: 1, intensity: 0.8 });
        expect(impacts.get('src/app/api/login/route.ts')).toEqual({ hop: 2, intensity: 0.6 });
    });
});