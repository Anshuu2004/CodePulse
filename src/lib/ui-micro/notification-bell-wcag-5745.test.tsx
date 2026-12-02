import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  NotificationBellWcagPreset,
  buildNotificationBellWcagPresetClasses,
  verifyNotificationBellWcagPresetCompliance,
  computeWcagContrastRatio,
} from './notification-bell-wcag-5745';

describe('NotificationBellWcagPreset (Issue #5745)', () => {
  it('composes base and wcag Tailwind utility classes cleanly', () => {
    const classes = buildNotificationBellWcagPresetClasses('custom-extra');
    expect(NotificationBellWcagPreset.issueNumber).toBe(5745);
    expect(NotificationBellWcagPreset.variant).toBe('wcag');
    expect(classes).toContain('custom-extra');
    for (const token of NotificationBellWcagPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>2 unread</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyNotificationBellWcagPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
