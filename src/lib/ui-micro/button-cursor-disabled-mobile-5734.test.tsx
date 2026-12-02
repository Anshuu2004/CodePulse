import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Button } from '@/components/ui/button';
import {
  ButtonCursorDisabledMobilePreset,
  buildButtonCursorDisabledMobilePresetClasses,
  verifyButtonCursorDisabledMobilePresetCompliance,
  computeWcagContrastRatio,
} from './button-cursor-disabled-mobile-5734';

describe('ButtonCursorDisabledMobilePreset (Issue #5734)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildButtonCursorDisabledMobilePresetClasses('custom-extra');
    expect(ButtonCursorDisabledMobilePreset.issueNumber).toBe(5734);
    expect(ButtonCursorDisabledMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of ButtonCursorDisabledMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Button disabled className={classes}>Locked</Button>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyButtonCursorDisabledMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
