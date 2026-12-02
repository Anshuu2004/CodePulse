import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Switch } from '@/components/ui/switch';
import {
  SwitchFocusRingDarkPreset,
  buildSwitchFocusRingDarkPresetClasses,
  verifySwitchFocusRingDarkPresetCompliance,
  computeWcagContrastRatio,
} from './switch-focus-ring-dark-5741';

describe('SwitchFocusRingDarkPreset (Issue #5741)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildSwitchFocusRingDarkPresetClasses('custom-extra');
    expect(SwitchFocusRingDarkPreset.issueNumber).toBe(5741);
    expect(SwitchFocusRingDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of SwitchFocusRingDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Switch aria-label="Theme toggle" className={classes} />);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifySwitchFocusRingDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
