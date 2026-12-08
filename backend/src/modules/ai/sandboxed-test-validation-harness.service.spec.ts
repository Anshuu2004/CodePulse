import { SandboxedTestValidationHarnessService } from './sandboxed-test-validation-harness.service';

describe('SandboxedTestValidationHarnessService (#7484)', () => {
  let service: SandboxedTestValidationHarnessService;

  beforeEach(() => {
    service = new SandboxedTestValidationHarnessService();
  });

  it('accepts syntactically valid snippets inside isolated syntax worker', () => {
    const result = service.validateGeneratedSnippet('const a = 10; return a * 2;');
    expect(result).toEqual({ passesSyntaxCheck: true });
  });

  it('rejects syntactically invalid or empty snippets', () => {
    const syntaxErr = service.validateGeneratedSnippet('const a = ;');
    expect(syntaxErr.passesSyntaxCheck).toBe(false);
    expect(syntaxErr.error).toBeDefined();

    const emptyErr = service.validateGeneratedSnippet('   ');
    expect(emptyErr.passesSyntaxCheck).toBe(false);
  });

  it('validates syntax without executing snippet side effects in host process', () => {
    const marker = '__codepulse_harness_rce_marker__';
    delete (globalThis as Record<string, unknown>)[marker];

    const payload = `globalThis["${marker}"] = "executed"; (function(){}).constructor("return process")().exit(1);`;
    const result = service.validateGeneratedSnippet(payload);

    expect(result.passesSyntaxCheck).toBe(true);
    expect((globalThis as Record<string, unknown>)[marker]).toBeUndefined();
  });
});
