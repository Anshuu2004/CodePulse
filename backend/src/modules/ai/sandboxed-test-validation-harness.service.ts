import { Injectable, Logger } from '@nestjs/common';
import { execFileSync } from 'child_process';

const SYNTAX_VALIDATOR_WORKER = [
  "const vm = require('vm');",
  'let snippet = "";',
  "process.stdin.setEncoding('utf8');",
  "process.stdin.on('data', (chunk) => { snippet += chunk; });",
  "process.stdin.on('end', () => {",
  '  try {',
  '    new vm.Script(`(function() {\\n${snippet}\\n})`, { filename: "generated-snippet.js" });',
  '    process.stdout.write(JSON.stringify({ passesSyntaxCheck: true }));',
  '  } catch (err) {',
  '    process.stdout.write(JSON.stringify({ passesSyntaxCheck: false, error: err && err.message ? err.message : String(err) }));',
  '  }',
  '});',
].join('\n');

@Injectable()
export class SandboxedTestValidationHarnessService {
  private readonly logger = new Logger(SandboxedTestValidationHarnessService.name);

  public validateGeneratedSnippet(snippet: string): { passesSyntaxCheck: boolean; error?: string } {
    if (typeof snippet !== 'string' || !snippet.trim()) {
      return { passesSyntaxCheck: false, error: 'Snippet must be a non-empty string' };
    }

    try {
      const rawOutput = execFileSync(
        process.execPath,
        ['--disallow-code-generation-from-strings', '-e', SYNTAX_VALIDATOR_WORKER],
        {
          input: snippet,
          encoding: 'utf8',
          env: {},
          timeout: 2000,
          maxBuffer: 1024 * 1024,
        },
      );

      const parsed = JSON.parse(rawOutput) as { passesSyntaxCheck: boolean; error?: string };
      if (!parsed.passesSyntaxCheck && parsed.error) {
        this.logger.warn(`Generated code syntax error: ${parsed.error}`);
      }
      return parsed;
    } catch (err: any) {
      const message = err?.message || String(err);
      this.logger.warn(`Generated code syntax error: ${message}`);
      return { passesSyntaxCheck: false, error: message };
    }
  }
}
