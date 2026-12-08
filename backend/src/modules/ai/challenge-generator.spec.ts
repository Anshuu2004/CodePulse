import { ChallengeGeneratorService } from './challenge-generator.service';

describe('ChallengeGeneratorService (#7553)', () => {
  it('synthesizes challenges and validates generated edge-case test suites', () => {
    const generator = new ChallengeGeneratorService();
    const challenge = generator.synthesizeChallenge('Dynamic Programming', 'HARD');

    expect(challenge.title).toContain('Dynamic Programming');
    expect(challenge.difficulty).toBe('HARD');
    expect(generator.validateGeneratedTests(challenge)).toBe(true);
  });
});
