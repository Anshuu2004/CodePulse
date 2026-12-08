import { DiffExplainerService } from './diff-explainer.service';

describe('DiffExplainerService (#7553)', () => {
  it('explains time and space complexity improvements cleanly', () => {
    const explainer = new DiffExplainerService();
    const result = explainer.explainOptimization(
      'for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {}',
      'const seen = new Map(); for (const x of arr) {}',
    );

    expect(result.timeComplexity).toBe('O(N)');
    expect(result.spaceComplexity).toBe('O(N)');
    expect(result.markdown).toContain('Complexity Optimization Summary');
  });
});
