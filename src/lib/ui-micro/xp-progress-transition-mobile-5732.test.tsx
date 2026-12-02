import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Progress } from '@/components/ui/progress';
import {
  XpProgressTransitionMobilePreset,
  buildXpProgressTransitionMobilePresetClasses,
  verifyXpProgressTransitionMobilePresetCompliance,
  computeWcagContrastRatio,
} from './xp-progress-transition-mobile-5732';

describe('XpProgressTransitionMobilePreset (Issue #5732)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildXpProgressTransitionMobilePresetClasses('custom-extra');
    expect(XpProgressTransitionMobilePreset.issueNumber).toBe(5732);
    expect(XpProgressTransitionMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of XpProgressTransitionMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Progress value={72} max={100} className={classes} />);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyXpProgressTransitionMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
