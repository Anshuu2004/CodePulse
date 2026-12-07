import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  runRealtimeSecurityAudit,
  SEMGREP_RULESET,
} from './cfgTaintSemgrepEngine';

describe('cfgTaintSemgrepEngine', () => {
  it('encodes HTML metacharacters cleanly in escapeHtml', () => {
    const dirty = `<img src="x" onerror='alert(1)'> & text`;
    expect(escapeHtml(dirty)).toBe(
      '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt; &amp; text',
    );
  });

  it('detects DOM XSS sinks and synthesizes valid entity-escaping patches without syntax errors', () => {
    const vulnerableSource = [
      'function renderBio(req) {',
      '  const userBio = req.body;',
      '  targetEl.innerHTML = userBio;',
      '}',
    ].join('\n');

    const report = runRealtimeSecurityAudit({
      matchId: 'match_xss_1',
      filePath: 'src/components/profile.tsx',
      sourceCode: vulnerableSource,
    });

    expect(report.findings).toHaveLength(1);
    const finding = report.findings[0];
    expect(finding.cwe).toBe('CWE-79');
    expect(finding.patch.patchedCode).toContain('&lt;');
    expect(finding.patch.patchedCode).toContain('&#39;');
    expect(finding.patch.regressionVerification.passed).toBe(true);

    // Ensure synthesized patch parses and neutralizes script injection in isolated VM
    const output = vm.runInNewContext(
      `${finding.patch.patchedCode}\nlet captured = '';\nconst targetEl = { set innerHTML(v) { captured = v; } };\nrenderBio({ body: '<script>alert(1)</script>' });\ncaptured;`,
    );
    expect(output).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('distinguishes rule metadata regex definitions and block comments from executable sinks', () => {
    const scannerMetaCode = [
      '/* rule documentation with targetEl.innerHTML = userInput */',
      'const userInput = req.query;',
      'const ruleSpec = {',
      '  sinkPattern: /\\.innerHTML\\s*=/,',
      '};',
    ].join('\n');

    const report = runRealtimeSecurityAudit({
      matchId: 'match_meta_1',
      filePath: 'src/lib/security/scanner.ts',
      sourceCode: scannerMetaCode,
    });

    expect(SEMGREP_RULESET.some((r) => r.cwe === 'CWE-79')).toBe(true);
    expect(report.findings).toHaveLength(0);
  });
});
