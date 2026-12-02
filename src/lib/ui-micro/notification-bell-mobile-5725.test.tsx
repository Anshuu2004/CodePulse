import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from '@/components/ui/badge';
import {
  NotificationBellMobilePreset,
  buildNotificationBellMobilePresetClasses,
  verifyNotificationBellMobilePresetCompliance,
  computeWcagContrastRatio,
} from './notification-bell-mobile-5725';

describe('NotificationBellMobilePreset (Issue #5725)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildNotificationBellMobilePresetClasses('custom-extra');
    expect(NotificationBellMobilePreset.issueNumber).toBe(5725);
    expect(NotificationBellMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of NotificationBellMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Badge className={classes}>2 unread</Badge>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyNotificationBellMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
