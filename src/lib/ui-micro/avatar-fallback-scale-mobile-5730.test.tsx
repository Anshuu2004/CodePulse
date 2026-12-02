import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  AvatarFallbackScaleMobilePreset,
  buildAvatarFallbackScaleMobilePresetClasses,
  verifyAvatarFallbackScaleMobilePresetCompliance,
  computeWcagContrastRatio,
} from './avatar-fallback-scale-mobile-5730';

describe('AvatarFallbackScaleMobilePreset (Issue #5730)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildAvatarFallbackScaleMobilePresetClasses('custom-extra');
    expect(AvatarFallbackScaleMobilePreset.issueNumber).toBe(5730);
    expect(AvatarFallbackScaleMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of AvatarFallbackScaleMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Avatar size="sm"><AvatarFallback className={classes}>CP</AvatarFallback></Avatar>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyAvatarFallbackScaleMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
