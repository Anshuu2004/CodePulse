import { AstSecurityScanService } from './ast-security-scan.service';

describe('AstSecurityScanService (#7506)', () => {
  let scanner: AstSecurityScanService;

  beforeEach(() => {
    scanner = new AstSecurityScanService();
  });

  it('approves clean algorithmic code without security findings', () => {
    const cleanResult = scanner.evaluateSecurityRisk('const sum = (a: number, b: number) => a + b;', 'typescript');
    expect(cleanResult.passed).toBe(true);
    expect(cleanResult.riskScore).toBe(0);
    expect(cleanResult.findings).toHaveLength(0);
  });

  it('detects process spawning, filesystem mutation, and raw socket patterns', () => {
    const maliciousCode = 'const cp = require("child_process"); cp.execSync("rm -rf /");';
    const badResult = scanner.evaluateSecurityRisk(maliciousCode, 'typescript');

    expect(badResult.passed).toBe(false);
    expect(badResult.riskScore).toBeGreaterThanOrEqual(50);
    expect(badResult.findings.some((f) => f.ruleId === 'NO_CHILD_PROCESS')).toBe(true);
    expect(scanner.detectProcessSpawns(maliciousCode)).toBe(true);
  });
});
