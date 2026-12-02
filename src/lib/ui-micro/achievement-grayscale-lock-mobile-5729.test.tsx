import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  AchievementGrayscaleLockMobilePreset,
  buildAchievementGrayscaleLockMobilePresetClasses,
  verifyAchievementGrayscaleLockMobilePresetCompliance,
  computeWcagContrastRatio,
} from './achievement-grayscale-lock-mobile-5729';

describe('AchievementGrayscaleLockMobilePreset (Issue #5729)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildAchievementGrayscaleLockMobilePresetClasses('custom-extra');
    expect(AchievementGrayscaleLockMobilePreset.issueNumber).toBe(5729);
    expect(AchievementGrayscaleLockMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of AchievementGrayscaleLockMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>Locked</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyAchievementGrayscaleLockMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
