import { TenantDynamicClassloaderSandbox } from './classloader-sandbox.service';

describe('TenantDynamicClassloaderSandbox External Worker Isolation (#7485)', () => {
  let sandbox: TenantDynamicClassloaderSandbox;

  beforeEach(() => {
    sandbox = new TenantDynamicClassloaderSandbox();
  });

  it('blocks constructor chain and globalThis sandbox escape attempts', () => {
    const constructorBypass = sandbox.executeSafely(
      'return (function(){}).constructor("return process")();',
    );
    expect(constructorBypass.success).toBe(false);
    expect(constructorBypass.blockedCalls).toContain('constructor_escape');

    const computedEscape = sandbox.executeSafely(
      'return this["con" + "structor"]("return process")();',
    );
    // Even if obfuscated string bypasses static scan, --disallow-code-generation-from-strings blocks execution
    expect(computedEscape.success).toBe(false);
  });

  it('blocks forbidden modules like fs and child_process', () => {
    const fsRes = sandbox.executeSafely('const fs = require("fs"); return fs.readdirSync(".");');
    expect(fsRes.success).toBe(false);
    expect(fsRes.blockedCalls).toContain('fs');

    const cpRes = sandbox.executeSafely('require("child_process").execSync("whoami");');
    expect(cpRes.success).toBe(false);
    expect(cpRes.blockedCalls).toContain('child_process');
  });

  it('executes safe pure algorithmic snippets inside isolated subprocess VM', () => {
    const res = sandbox.executeSafely('return Math.max(context.a, context.b) * 2;', {
      a: 10,
      b: 25,
    });
    expect(res.success).toBe(true);
    expect(res.result).toBe(50);
    expect(res.blockedCalls).toEqual([]);
  });
});
