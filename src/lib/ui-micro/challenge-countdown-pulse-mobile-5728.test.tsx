import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  ChallengeCountdownPulseMobilePreset,
  buildChallengeCountdownPulseMobilePresetClasses,
  verifyChallengeCountdownPulseMobilePresetCompliance,
  computeWcagContrastRatio,
} from './challenge-countdown-pulse-mobile-5728';

describe('ChallengeCountdownPulseMobilePreset (Issue #5728)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildChallengeCountdownPulseMobilePresetClasses('custom-extra');
    expect(ChallengeCountdownPulseMobilePreset.issueNumber).toBe(5728);
    expect(ChallengeCountdownPulseMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of ChallengeCountdownPulseMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge data-urgent="true" className={classes}>45m left</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyChallengeCountdownPulseMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
