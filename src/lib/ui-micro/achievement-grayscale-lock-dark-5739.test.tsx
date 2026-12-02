import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  AchievementGrayscaleLockDarkPreset,
  buildAchievementGrayscaleLockDarkPresetClasses,
  verifyAchievementGrayscaleLockDarkPresetCompliance,
  computeWcagContrastRatio,
} from './achievement-grayscale-lock-dark-5739';

describe('AchievementGrayscaleLockDarkPreset (Issue #5739)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildAchievementGrayscaleLockDarkPresetClasses('custom-extra');
    expect(AchievementGrayscaleLockDarkPreset.issueNumber).toBe(5739);
    expect(AchievementGrayscaleLockDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of AchievementGrayscaleLockDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>Locked</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyAchievementGrayscaleLockDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
