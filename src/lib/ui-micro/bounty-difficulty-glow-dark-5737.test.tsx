import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  BountyDifficultyGlowDarkPreset,
  buildBountyDifficultyGlowDarkPresetClasses,
  verifyBountyDifficultyGlowDarkPresetCompliance,
  computeWcagContrastRatio,
} from './bounty-difficulty-glow-dark-5737';

describe('BountyDifficultyGlowDarkPreset (Issue #5737)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildBountyDifficultyGlowDarkPresetClasses('custom-extra');
    expect(BountyDifficultyGlowDarkPreset.issueNumber).toBe(5737);
    expect(BountyDifficultyGlowDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of BountyDifficultyGlowDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>Hard</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyBountyDifficultyGlowDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
