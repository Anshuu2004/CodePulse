import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Button } from '@/components/ui/button';
import {
  ButtonCursorDisabledDarkPreset,
  buildButtonCursorDisabledDarkPresetClasses,
  verifyButtonCursorDisabledDarkPresetCompliance,
  computeWcagContrastRatio,
} from './button-cursor-disabled-dark-5744';

describe('ButtonCursorDisabledDarkPreset (Issue #5744)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildButtonCursorDisabledDarkPresetClasses('custom-extra');
    expect(ButtonCursorDisabledDarkPreset.issueNumber).toBe(5744);
    expect(ButtonCursorDisabledDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of ButtonCursorDisabledDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Button disabled className={classes}>Locked</Button>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyButtonCursorDisabledDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
