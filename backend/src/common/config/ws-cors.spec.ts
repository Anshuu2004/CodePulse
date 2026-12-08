import 'reflect-metadata';
import { GATEWAY_OPTIONS } from '@nestjs/websockets/constants';
import { WS_CORS_OPTIONS, validateWsCorsOrigin } from './ws-cors';
import { BattleRoomGateway } from '../../modules/battles/battle-room.gateway';
import { VoiceAssistantGateway } from '../../modules/ai/voice-assistant.gateway';
import { VoiceCodeAssistantGateway } from '../../modules/ai/voice-code-assistant.gateway';
import { VadSignalingGateway } from '../../modules/audio/vad-signaling.gateway';

describe('WebSocket Gateway CORS Allowlist (#7483)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('replaces wildcard origin: "*" with WS_CORS_OPTIONS across all four gateways', () => {
    const gateways = [
      BattleRoomGateway,
      VoiceAssistantGateway,
      VoiceCodeAssistantGateway,
      VadSignalingGateway,
    ];

    for (const gateway of gateways) {
      const options = Reflect.getMetadata(GATEWAY_OPTIONS, gateway);
      expect(options).toBeDefined();
      expect(options.cors).toBe(WS_CORS_OPTIONS);
      expect(options.cors.origin).not.toBe('*');
      expect(options.cors.credentials).toBe(true);
    }
  });

  it('allows configured origins and rejects arbitrary external origins', () => {
    process.env.CORS_ORIGINS = 'https://app.codepulse.io,https://staging.codepulse.io';
    process.env.NODE_ENV = 'production';

    const check = (origin: string | undefined): boolean | undefined => {
      let allowed: boolean | undefined;
      validateWsCorsOrigin(origin, (_err, result) => {
        allowed = result;
      });
      return allowed;
    };

    expect(check('https://code-pulse-three.vercel.app')).toBe(true);
    expect(check('https://code-pulse-pr123.vercel.app')).toBe(true);
    expect(check('https://app.codepulse.io')).toBe(true);
    expect(check('https://evil.attacker.com')).toBe(false);
    expect(check('http://localhost:3000')).toBe(false);

    process.env.NODE_ENV = 'development';
    expect(check('http://localhost:3000')).toBe(true);
  });
});
