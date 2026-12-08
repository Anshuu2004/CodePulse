import React, { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import CertificateVerificationPage, {
  normalizeVerificationResponse,
} from './page';
import { apiClient } from '@/lib/api-client';

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: vi.fn(),
  },
  extractData: <T,>(res: { data?: T } | T): T =>
    res && typeof res === 'object' && 'data' in res && res.data !== undefined
      ? res.data
      : (res as T),
}));

describe('CertificateVerificationPage (#7422)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders VERIFIED state from cryptographic API payload', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        id: 'cert-valid-1',
        verified: true,
        recipientName: 'Ada Lovelace',
        recipientUsername: 'ada',
        achievement: 'Principal Maintainer',
        issuedAt: '2026-10-12T00:00:00Z',
        issuer: 'did:web:codepulse.dev',
        sha256: '9f86d081884c7d659a2feaa0c55ad015',
      },
    });

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CertificateVerificationPage params={Promise.resolve({ id: 'cert-valid-1' })} />
        </Suspense>,
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('verification-verified')).toBeInTheDocument();
    });
    expect(screen.getByText(/Ada Lovelace \(@ada\)/)).toBeInTheDocument();
    expect(screen.getByText('Principal Maintainer')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith(
      '/identity/credentials/verify/cert-valid-1',
    );
  });

  it('renders REVOKED state when credential is marked revoked', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        id: 'cert-revoked-9',
        revoked: true,
        status: 'REVOKED',
        revokedReason: 'Superseded by key rotation.',
      },
    });

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CertificateVerificationPage params={Promise.resolve({ id: 'cert-revoked-9' })} />
        </Suspense>,
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('verification-revoked')).toBeInTheDocument();
    });
    expect(screen.getByText('Superseded by key rotation.')).toBeInTheDocument();
  });

  it('renders NOT_FOUND for fake or missing certificate IDs instead of stubbing verified', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce({
      response: { status: 404 },
    });

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CertificateVerificationPage params={Promise.resolve({ id: 'fake-id' })} />
        </Suspense>,
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('verification-not-found')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('verification-verified')).toBeNull();
  });

  it('normalizes unverified responses to NOT_FOUND', () => {
    expect(
      normalizeVerificationResponse('fake-id', { verified: false }).status,
    ).toBe('NOT_FOUND');
  });
});
