import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  AchievementGrayscaleLockWcagPreset,
  buildAchievementGrayscaleLockWcagPresetClasses,
  verifyAchievementGrayscaleLockWcagPresetCompliance,
  computeWcagContrastRatio,
} from './achievement-grayscale-lock-wcag-5749';

describe('AchievementGrayscaleLockWcagPreset (Issue #5749)', () => {
  it('composes base and wcag Tailwind utility classes cleanly', () => {
    const classes = buildAchievementGrayscaleLockWcagPresetClasses('custom-extra');
    expect(AchievementGrayscaleLockWcagPreset.issueNumber).toBe(5749);
    expect(AchievementGrayscaleLockWcagPreset.variant).toBe('wcag');
    expect(classes).toContain('custom-extra');
    for (const token of AchievementGrayscaleLockWcagPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>Locked</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyAchievementGrayscaleLockWcagPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
