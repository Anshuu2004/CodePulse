import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  MentorBadgeTooltipMobilePreset,
  buildMentorBadgeTooltipMobilePresetClasses,
  verifyMentorBadgeTooltipMobilePresetCompliance,
  computeWcagContrastRatio,
} from './mentor-badge-tooltip-mobile-5726';

describe('MentorBadgeTooltipMobilePreset (Issue #5726)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildMentorBadgeTooltipMobilePresetClasses('custom-extra');
    expect(MentorBadgeTooltipMobilePreset.issueNumber).toBe(5726);
    expect(MentorBadgeTooltipMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of MentorBadgeTooltipMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge aria-label="Verified Senior Mentor" className={classes}>Verified</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyMentorBadgeTooltipMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
