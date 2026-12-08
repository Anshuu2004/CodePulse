import { TimeComplexityEstimator } from './time-complexity-estimator.service';

describe('TimeComplexityEstimator (#7550)', () => {
  it('estimates O(N), O(N^2), O(2^N), and O(1) safely with strict index guards', () => {
    const estimator = new TimeComplexityEstimator();

    expect(
      estimator.estimateComplexity('const x = 1;').estimatedNotation,
    ).toBe('O(1)');

    expect(
      estimator.estimateComplexity(
        'function sum(arr) { for (let i = 0; i < arr.length; i++) {} }',
      ).estimatedNotation,
    ).toBe('O(N)');

    expect(
      estimator.estimateComplexity(
        'function matrix(a) { for (let i = 0; i < a.length; i++) { for (let j = 0; j < a.length; j++) {} } }',
      ).estimatedNotation,
    ).toBe('O(N^2)');

    expect(
      estimator.estimateComplexity(
        'function fibTree(n) { for (let i = 0; i < n; i++) { fibTree(n - 1); } }',
      ).estimatedNotation,
    ).toBe('O(2^N)');
  });
});
