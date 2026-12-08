import { StreamingAgentService } from './streaming-agent.service';

describe('StreamingAgentService (#7553)', () => {
  it('tracks active stream lifecycles and tokenizes messages cleanly', () => {
    const agent = new StreamingAgentService();

    agent.startStream('stream-1');
    expect(agent.isStreamActive('stream-1')).toBe(true);
    expect(agent.cancelStream('stream-1')).toBe(true);
    expect(agent.isStreamActive('stream-1')).toBe(false);

    const tokens = agent.tokenizeMessage('hello world');
    expect(tokens).toHaveLength(2);
    expect(tokens[0]).toEqual({ token: 'hello ', index: 0, done: false });
    expect(tokens[1]).toEqual({ token: 'world ', index: 1, done: true });
  });
});
