import { McpServerService } from './mcp-server.service';

describe('McpServerService (#7553)', () => {
  it('registers, lists, and executes MCP tools', async () => {
    const server = new McpServerService();

    expect(server.listTools().length).toBeGreaterThanOrEqual(2);
    server.registerTool({
      name: 'lint_code',
      description: 'Runs static lint rules',
      parameters: { code: 'string' },
    });

    const res = await server.executeTool('lint_code', { code: 'const x = 1;' });
    expect(res.success).toBe(true);
    await expect(server.executeTool('unknown_tool', {})).rejects.toThrow(
      /MCP tool not found/,
    );
  });
});
