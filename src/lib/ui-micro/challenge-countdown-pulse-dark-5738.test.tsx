import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  ChallengeCountdownPulseDarkPreset,
  buildChallengeCountdownPulseDarkPresetClasses,
  verifyChallengeCountdownPulseDarkPresetCompliance,
  computeWcagContrastRatio,
} from './challenge-countdown-pulse-dark-5738';

describe('ChallengeCountdownPulseDarkPreset (Issue #5738)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildChallengeCountdownPulseDarkPresetClasses('custom-extra');
    expect(ChallengeCountdownPulseDarkPreset.issueNumber).toBe(5738);
    expect(ChallengeCountdownPulseDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of ChallengeCountdownPulseDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge data-urgent="true" className={classes}>45m left</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyChallengeCountdownPulseDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
