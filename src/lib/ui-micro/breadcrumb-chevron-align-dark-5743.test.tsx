import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import {
  BreadcrumbChevronAlignDarkPreset,
  buildBreadcrumbChevronAlignDarkPresetClasses,
  verifyBreadcrumbChevronAlignDarkPresetCompliance,
  computeWcagContrastRatio,
} from './breadcrumb-chevron-align-dark-5743';

describe('BreadcrumbChevronAlignDarkPreset (Issue #5743)', () => {
  it('composes base and dark Tailwind utility classes cleanly', () => {
    const classes = buildBreadcrumbChevronAlignDarkPresetClasses('custom-extra');
    expect(BreadcrumbChevronAlignDarkPreset.issueNumber).toBe(5743);
    expect(BreadcrumbChevronAlignDarkPreset.variant).toBe('dark');
    expect(classes).toContain('custom-extra');
    for (const token of BreadcrumbChevronAlignDarkPreset.variantClasses.split(' ')) {
      expect(classes).toContain(token);
    }

    const { container } = render(<Breadcrumb><BreadcrumbList><BreadcrumbItem>Home</BreadcrumbItem><BreadcrumbSeparator className={classes} /><BreadcrumbItem>Dash</BreadcrumbItem></BreadcrumbList></Breadcrumb>);
    expect(container.firstElementChild).toBeInTheDocument();
  });

  it('validates WCAG 2.1 AA contrast ratio calculations and rejects malformed colors', () => {
    const compliance = verifyBreadcrumbChevronAlignDarkPresetCompliance('#e2e8f0', '#0f172a');
    expect(compliance.contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(compliance.passesAaNormalText).toBe(true);
    expect(compliance.passesAaLargeOrUi).toBe(true);
    expect(compliance.touchTargetPx).toBeGreaterThanOrEqual(36);

    expect(() => computeWcagContrastRatio('invalid', '#000000')).toThrow();
  });
});
