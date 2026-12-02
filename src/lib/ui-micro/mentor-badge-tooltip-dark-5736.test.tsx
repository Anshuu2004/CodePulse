import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  MentorBadgeTooltipDarkPreset,
  buildMentorBadgeTooltipDarkPresetClasses,
  verifyMentorBadgeTooltipDarkPresetCompliance,
  computeWcagContrastRatio,
} from './mentor-badge-tooltip-dark-5736';

describe('MentorBadgeTooltipDarkPreset (Issue #5736)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildMentorBadgeTooltipDarkPresetClasses('custom-extra');
    expect(MentorBadgeTooltipDarkPreset.issueNumber).toBe(5736);
    expect(MentorBadgeTooltipDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of MentorBadgeTooltipDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge aria-label="Verified Senior Mentor" className={classes}>Verified</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyMentorBadgeTooltipDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
