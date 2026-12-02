import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Progress } from '@/components/ui/progress';
import {
  XpProgressTransitionDarkPreset,
  buildXpProgressTransitionDarkPresetClasses,
  verifyXpProgressTransitionDarkPresetCompliance,
  computeWcagContrastRatio,
} from './xp-progress-transition-dark-5742';

describe('XpProgressTransitionDarkPreset (Issue #5742)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildXpProgressTransitionDarkPresetClasses('custom-extra');
    expect(XpProgressTransitionDarkPreset.issueNumber).toBe(5742);
    expect(XpProgressTransitionDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of XpProgressTransitionDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Progress value={72} max={100} className={classes} />);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyXpProgressTransitionDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
