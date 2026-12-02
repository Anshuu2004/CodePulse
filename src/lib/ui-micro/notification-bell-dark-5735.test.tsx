import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  NotificationBellDarkPreset,
  buildNotificationBellDarkPresetClasses,
  verifyNotificationBellDarkPresetCompliance,
  computeWcagContrastRatio,
} from './notification-bell-dark-5735';

describe('NotificationBellDarkPreset (Issue #5735)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildNotificationBellDarkPresetClasses('custom-extra');
    expect(NotificationBellDarkPreset.issueNumber).toBe(5735);
    expect(NotificationBellDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of NotificationBellDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>2 unread</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyNotificationBellDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
