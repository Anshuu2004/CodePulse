import '@testing-library/jest-dom/vitest';


import { vi } from 'vitest';

// jsdom has no canvas renderer; keep decorative confetti out of component tests.
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

// jsdom omits ResizeObserver (required by cmdk / CommandPalette).
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}
