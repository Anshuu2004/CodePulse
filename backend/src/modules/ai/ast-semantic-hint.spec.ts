import { AstSemanticHintService } from './ast-semantic-hint.service';

describe('AstSemanticHintService (#7553)', () => {
  it('generates progressive semantic hint trees based on code and failure details', () => {
    const service = new AstSemanticHintService();

    const hintsMissingReturn = service.generateHintTree('function f(x) { const y = x; }', {
      expected: '42',
      actual: 'undefined',
    });
    expect(hintsMissingReturn.map((h) => h.level)).toEqual([1, 2, 3]);

    const hintsWithReturn = service.generateHintTree('function f(x) { return x; }', {
      expected: '42',
      actual: '41',
    });
    expect(hintsWithReturn.map((h) => h.level)).toEqual([1, 3]);
  });
});
