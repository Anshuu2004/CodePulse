import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  AvatarFallbackScaleWcagPreset,
  buildAvatarFallbackScaleWcagPresetClasses,
  verifyAvatarFallbackScaleWcagPresetCompliance,
  computeWcagContrastRatio,
} from './avatar-fallback-scale-wcag-5750';

describe('AvatarFallbackScaleWcagPreset (Issue #5750)', () => {
  it('composes base and wcag Tailwind utility classes cleanly', () => {
    const classes = buildAvatarFallbackScaleWcagPresetClasses('custom-extra');
    expect(AvatarFallbackScaleWcagPreset.issueNumber).toBe(5750);
    expect(AvatarFallbackScaleWcagPreset.variant).toBe('wcag');
    expect(classes).toContain('custom-extra');
    for (const token of AvatarFallbackScaleWcagPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Avatar size="sm"><AvatarFallback className={classes}>CP</AvatarFallback></Avatar>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyAvatarFallbackScaleWcagPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
