import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  BountyDifficultyGlowWcagPreset,
  buildBountyDifficultyGlowWcagPresetClasses,
  verifyBountyDifficultyGlowWcagPresetCompliance,
  computeWcagContrastRatio,
} from './bounty-difficulty-glow-wcag-5747';

describe('BountyDifficultyGlowWcagPreset (Issue #5747)', () => {
  it('composes base and wcag Tailwind utility classes cleanly', () => {
    const classes = buildBountyDifficultyGlowWcagPresetClasses('custom-extra');
    expect(BountyDifficultyGlowWcagPreset.issueNumber).toBe(5747);
    expect(BountyDifficultyGlowWcagPreset.variant).toBe('wcag');
    expect(classes).toContain('custom-extra');
    for (const token of BountyDifficultyGlowWcagPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>Hard</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyBountyDifficultyGlowWcagPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
