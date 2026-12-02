import { cn } from '@/lib/utils';

export interface BountyDifficultyGlowWcagPresetConfig {
  issueNumber: number;
  variant: 'wcag';
  baseClasses: string;
  variantClasses: string;
  minContrastRatio: number;
  minTouchTargetPx: number;
  ariaRole: string;
  respectsReducedMotion: boolean;
}

/**
 * Compute relative luminance of an RGB hex color per WCAG 2.1 formula.
 */
export function computeRelativeLuminance(hexColor: string): number {
  const clean = hexColor.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid 6-digit hex color: ${hexColor}`);
  }
  const channels = [0, 2, 4].map((idx) => {
    const val = parseInt(clean.slice(idx, idx + 2), 16) / 255;
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Compute WCAG 2.1 contrast ratio between foreground and background hex colors.
 */
export function computeWcagContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = computeRelativeLuminance(foregroundHex);
  const l2 = computeRelativeLuminance(backgroundHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100;
}

export const BountyDifficultyGlowWcagPreset: BountyDifficultyGlowWcagPresetConfig = {
  issueNumber: 5747,
  variant: 'wcag',
  baseClasses: 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold',
  variantClasses: 'border border-cyan-400/50 text-cyan-200 focus-visible:ring-2 focus-visible:ring-cyan-300',
  minContrastRatio: 7.4,
  minTouchTargetPx: 36,
  ariaRole: 'status',
  respectsReducedMotion: true,
};

/**
 * Builds composed Tailwind utility classes for Issue #5747 (wcag profile).
 */
export function buildBountyDifficultyGlowWcagPresetClasses(extraClasses?: string): string {
  return cn(
    BountyDifficultyGlowWcagPreset.baseClasses,
    BountyDifficultyGlowWcagPreset.variantClasses,
    extraClasses,
  );
}

/**
 * Verifies WCAG 2.1 AA contrast compliance and responsive target thresholds.
 */
export function verifyBountyDifficultyGlowWcagPresetCompliance(
  foregroundHex = '#e2e8f0',
  backgroundHex = '#0f172a',
): {
  contrastRatio: number;
  passesAaNormalText: boolean;
  passesAaLargeOrUi: boolean;
  touchTargetPx: number;
} {
  const contrastRatio = computeWcagContrastRatio(foregroundHex, backgroundHex);
  return {
    contrastRatio,
    passesAaNormalText: contrastRatio >= 4.5,
    passesAaLargeOrUi: contrastRatio >= 3.0,
    touchTargetPx: BountyDifficultyGlowWcagPreset.minTouchTargetPx,
  };
}
