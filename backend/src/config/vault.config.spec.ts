import {
  createVaultConfig,
  defaultVaultConfig,
  resolveLocalEncryptionKey,
} from './vault.config';

describe('vault.config', () => {
  const originalKey = process.env.VAULT_LOCAL_ENCRYPTION_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.VAULT_LOCAL_ENCRYPTION_KEY;
    } else {
      process.env.VAULT_LOCAL_ENCRYPTION_KEY = originalKey;
    }
  });

  it('throws when VAULT_LOCAL_ENCRYPTION_KEY is missing instead of using a hardcoded fallback', () => {
    delete process.env.VAULT_LOCAL_ENCRYPTION_KEY;

    expect(() => resolveLocalEncryptionKey()).toThrow(
      /VAULT_LOCAL_ENCRYPTION_KEY must be configured/i,
    );
    expect(() => createVaultConfig({} as NodeJS.ProcessEnv)).toThrow(
      /VAULT_LOCAL_ENCRYPTION_KEY must be configured/i,
    );
    expect(() => defaultVaultConfig.localEncryptionKey).toThrow(
      /VAULT_LOCAL_ENCRYPTION_KEY must be configured/i,
    );
  });

  it('throws when VAULT_LOCAL_ENCRYPTION_KEY is not 32 bytes', () => {
    expect(() => resolveLocalEncryptionKey('too-short-key')).toThrow(
      /exactly 32 bytes/i,
    );
    expect(() =>
      resolveLocalEncryptionKey('x'.repeat(33)),
    ).toThrow(/exactly 32 bytes/i);
  });

  it('accepts a valid 32-byte key from environment variables', () => {
    const validKey = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6';
    process.env.VAULT_LOCAL_ENCRYPTION_KEY = validKey;

    expect(resolveLocalEncryptionKey()).toBe(validKey);
    expect(createVaultConfig(process.env).localEncryptionKey).toBe(validKey);
    expect(defaultVaultConfig.localEncryptionKey).toBe(validKey);
  });
});
