import { PiiDataMaskingInterceptorService } from './pii-data-masking-interceptor.service';

describe('PiiDataMaskingInterceptorService', () => {
  let service: PiiDataMaskingInterceptorService;

  beforeEach(() => {
    service = new PiiDataMaskingInterceptorService();
  });

  it('masks standard and hyphenated/dotted email addresses while preserving domain', () => {
    const input = 'Contact john.doe-1@my-company.com or alice+tag@sub.example.io for help.';
    const result = service.maskPii(input);

    expect(result).toBe('Contact j***@my-company.com or a***@sub.example.io for help.');
    expect(result).not.toContain('john.doe-1@my-company.com');
    expect(result).not.toContain('alice+tag@sub.example.io');
  });

  it('does not treat unescaped character before TLD as an email separator', () => {
    const input = 'token user@domainXcom should remain unmasked';
    const result = service.maskPii(input);

    expect(result).toBe(input);
  });

  it('masks credit card numbers, bearer tokens, and password fields', () => {
    const input =
      'card=4111-1111-1111-1234 Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abc password="superSecret!"';
    const result = service.maskPii(input);

    expect(result).not.toContain('4111-1111-1111-1234');
    expect(result).toContain('****-****-****-****');
    expect(result).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(result).toContain('Bearer [REDACTED]');
    expect(result).not.toContain('superSecret!');
    expect(result).toContain('password="');
    expect(result).toContain('[REDACTED]');
  });
});
