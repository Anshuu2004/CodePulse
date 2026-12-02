import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  BountyDifficultyGlowMobilePreset,
  buildBountyDifficultyGlowMobilePresetClasses,
  verifyBountyDifficultyGlowMobilePresetCompliance,
  computeWcagContrastRatio,
} from './bounty-difficulty-glow-mobile-5727';

describe('BountyDifficultyGlowMobilePreset (Issue #5727)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildBountyDifficultyGlowMobilePresetClasses('custom-extra');
    expect(BountyDifficultyGlowMobilePreset.issueNumber).toBe(5727);
    expect(BountyDifficultyGlowMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of BountyDifficultyGlowMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>Hard</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyBountyDifficultyGlowMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
