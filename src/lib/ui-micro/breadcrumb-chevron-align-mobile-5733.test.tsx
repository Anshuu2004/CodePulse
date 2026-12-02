import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import {
  BreadcrumbChevronAlignMobilePreset,
  buildBreadcrumbChevronAlignMobilePresetClasses,
  verifyBreadcrumbChevronAlignMobilePresetCompliance,
  computeWcagContrastRatio,
} from './breadcrumb-chevron-align-mobile-5733';

describe('BreadcrumbChevronAlignMobilePreset (Issue #5733)', () => {
  it('composes base and mobile Tailwind utility classes cleanly', () => {
    const classes = buildBreadcrumbChevronAlignMobilePresetClasses('custom-extra');
    expect(BreadcrumbChevronAlignMobilePreset.issueNumber).toBe(5733);
    expect(BreadcrumbChevronAlignMobilePreset.variant).toBe('mobile');
    expect(classes).toContain('custom-extra');
    for (const token of BreadcrumbChevronAlignMobilePreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Breadcrumb><BreadcrumbList><BreadcrumbItem>Home</BreadcrumbItem><BreadcrumbSeparator className={classes} /><BreadcrumbItem>Dash</BreadcrumbItem></BreadcrumbList></Breadcrumb>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyBreadcrumbChevronAlignMobilePresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
