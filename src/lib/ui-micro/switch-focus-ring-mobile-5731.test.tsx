import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Switch } from '@/components/ui/switch';
import {
  SwitchFocusRingMobilePreset,
  buildSwitchFocusRingMobilePresetClasses,
  verifySwitchFocusRingMobilePresetCompliance,
  computeWcagContrastRatio,
} from './switch-focus-ring-mobile-5731';

describe('SwitchFocusRingMobilePreset (Issue #5731)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildSwitchFocusRingMobilePresetClasses('custom-extra');
    expect(SwitchFocusRingMobilePreset.issueNumber).toBe(5731);
    expect(SwitchFocusRingMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of SwitchFocusRingMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Switch aria-label="Theme toggle" className={classes} />);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifySwitchFocusRingMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
