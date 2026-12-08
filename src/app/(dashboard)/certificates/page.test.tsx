import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import QRCode from 'qrcode';
import CertificatesPage from './page';

describe('CertificatesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('generates a scannable QR code linking to /verify/[id]', async () => {
    const mockDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ';
    const toDataURLSpy = vi.spyOn(QRCode, 'toDataURL').mockResolvedValue(mockDataUrl as never);

    render(<CertificatesPage />);

    const expectedPath = '/verify/CP-CERT-NSOC26-9F82A';
    const expectedUrl = `${window.location.origin}${expectedPath}`;

    await waitFor(() => {
      expect(toDataURLSpy).toHaveBeenCalledWith(
        expectedUrl,
        expect.objectContaining({
          width: 128,
          margin: 1,
        }),
      );
    });

    const img = await screen.findByAltText(`QR code linking to ${expectedPath}`);
    expect(img).toHaveAttribute('src', mockDataUrl);

    const verifyLink = screen.getByRole('link', {
      name: /verify certificate CP-CERT-NSOC26-9F82A/i,
    });
    expect(verifyLink).toHaveAttribute('href', expectedPath);
  });
});
