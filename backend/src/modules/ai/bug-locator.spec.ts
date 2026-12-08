import { BugLocatorService } from './bug-locator.service';

describe('BugLocatorService (#7553)', () => {
  it('ranks suspicious lines using Tarantula fault localization scoring', () => {
    const locator = new BugLocatorService();
    const ranked = locator.calculateTarantulaScores([
      { line: 10, passed: true },
      { line: 10, passed: false },
      { line: 42, passed: false },
      { line: 42, passed: false },
    ]);

    expect(ranked[0].lineNumber).toBe(42);
    expect(ranked[0].score).toBe(1);
    expect(ranked[0].failedTestCount).toBe(2);
  });
});
