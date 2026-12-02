import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  AvatarFallbackScaleDarkPreset,
  buildAvatarFallbackScaleDarkPresetClasses,
  verifyAvatarFallbackScaleDarkPresetCompliance,
  computeWcagContrastRatio,
} from './avatar-fallback-scale-dark-5740';

describe('AvatarFallbackScaleDarkPreset (Issue #5740)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildAvatarFallbackScaleDarkPresetClasses('custom-extra');
    expect(AvatarFallbackScaleDarkPreset.issueNumber).toBe(5740);
    expect(AvatarFallbackScaleDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of AvatarFallbackScaleDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Avatar size="sm"><AvatarFallback className={classes}>CP</AvatarFallback></Avatar>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyAvatarFallbackScaleDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
