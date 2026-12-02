import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  ChallengeCountdownPulseWcagPreset,
  buildChallengeCountdownPulseWcagPresetClasses,
  verifyChallengeCountdownPulseWcagPresetCompliance,
  computeWcagContrastRatio,
} from './challenge-countdown-pulse-wcag-5748';

describe('ChallengeCountdownPulseWcagPreset (Issue #5748)', () => {
  it('composes base and wcag Tailwind utility classes cleanly', () => {
    const classes = buildChallengeCountdownPulseWcagPresetClasses('custom-extra');
    expect(ChallengeCountdownPulseWcagPreset.issueNumber).toBe(5748);
    expect(ChallengeCountdownPulseWcagPreset.variant).toBe('wcag');
    expect(classes).toContain('custom-extra');
    for (const token of ChallengeCountdownPulseWcagPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge data-urgent="true" className={classes}>45m left</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyChallengeCountdownPulseWcagPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
