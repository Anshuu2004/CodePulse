'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { apiClient, extractData } from '@/lib/api-client';

export type VerificationStatus =
  | 'LOADING'
  | 'VERIFIED'
  | 'REVOKED'
  | 'NOT_FOUND'
  | 'ERROR';

export interface VerifiedCredentialDetails {
  id: string;
  status: VerificationStatus;
  recipientName: string;
  recipientUsername?: string;
  achievement: string;
  issuedAt: string;
  issuer: string;
  integrityLabel: string;
  revokedReason?: string;
}

interface RawVerificationPayload {
  id?: string;
  verified?: boolean;
  revoked?: boolean;
  status?: string;
  recipientName?: string;
  recipient?: string;
  recipientUsername?: string;
  username?: string;
  achievement?: string;
  title?: string;
  issuedAt?: string;
  verifiedAt?: string;
  issuer?: string;
  sha256?: string;
  revokedReason?: string;
}

function formatDateLabel(raw?: string): string {
  if (!raw) return 'Recorded on Ledger';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function normalizeVerificationResponse(
  certificateId: string,
  payload: RawVerificationPayload | null | undefined,
): VerifiedCredentialDetails {
  const upperStatus = payload?.status?.toUpperCase();

  if (payload?.revoked === true || upperStatus === 'REVOKED') {
    return {
      id: payload?.id || certificateId,
      status: 'REVOKED',
      recipientName: payload?.recipientName || payload?.recipient || 'Withdrawn Credential',
      recipientUsername: payload?.recipientUsername || payload?.username,
      achievement: payload?.achievement || payload?.title || 'CodePulse Verifiable Credential',
      issuedAt: formatDateLabel(payload?.issuedAt || payload?.verifiedAt),
      issuer: payload?.issuer || 'did:web:codepulse.dev',
      integrityLabel: 'Signature Revoked',
      revokedReason: payload?.revokedReason || 'This credential has been revoked by its issuer.',
    };
  }

  if (
    !payload ||
    upperStatus === 'NOT_FOUND' ||
    payload.verified === false ||
    (upperStatus && upperStatus !== 'VERIFIED' && upperStatus !== 'VALID')
  ) {
    return {
      id: certificateId,
      status: 'NOT_FOUND',
      recipientName: 'Unverified',
      achievement: 'No matching credential record',
      issuedAt: '—',
      issuer: '—',
      integrityLabel: 'Unverified',
    };
  }

  return {
    id: payload.id || certificateId,
    status: 'VERIFIED',
    recipientName: payload.recipientName || payload.recipient || 'Verified Contributor',
    recipientUsername: payload.recipientUsername || payload.username,
    achievement: payload.achievement || payload.title || 'CodePulse Verified Credential',
    issuedAt: formatDateLabel(payload.issuedAt || payload.verifiedAt),
    issuer: payload.issuer || 'did:web:codepulse.dev',
    integrityLabel: payload.sha256 ? `SHA-256 ${payload.sha256.slice(0, 12)}…` : 'Cryptographic Signature Valid',
  };
}

export default function CertificateVerificationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const unwrappedParams = React.use(params);
  const certificateId = unwrappedParams.id?.trim() || '';

  const [status, setStatus] = useState<VerificationStatus>(
    certificateId ? 'LOADING' : 'NOT_FOUND',
  );
  const [details, setDetails] = useState<VerifiedCredentialDetails | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const triggerRetry = useCallback(() => {
    setErrorMsg(null);
    setStatus('LOADING');
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!certificateId) {
      return;
    }

    let cancelled = false;

    async function verify() {
      try {
        const response = await apiClient.get(
          `/identity/credentials/verify/${encodeURIComponent(certificateId)}`,
        );
        const payload = extractData<RawVerificationPayload>(response);
        const normalized = normalizeVerificationResponse(certificateId, payload);
        if (!cancelled) {
          setDetails(normalized);
          setStatus(normalized.status);
          setErrorMsg(null);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const httpStatus = (
          err as { response?: { status?: number; data?: { status?: string } } }
        )?.response?.status;
        if (httpStatus === 404 || httpStatus === 400) {
          setDetails(normalizeVerificationResponse(certificateId, { verified: false }));
          setStatus('NOT_FOUND');
          return;
        }
        setDetails(null);
        setStatus('ERROR');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to reach credential verification service.',
        );
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, [certificateId, attempt]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 shadow-xl text-center space-y-6">
        {status === 'LOADING' && (
          <div className="space-y-4 py-6" data-testid="verification-loading">
            <Loader2 className="mx-auto w-12 h-12 text-primary animate-spin" />
            <h1 className="text-xl font-bold text-foreground">Verifying Credential</h1>
            <p className="text-xs text-muted-foreground">
              Checking cryptographic signature for {certificateId}…
            </p>
          </div>
        )}

        {status === 'VERIFIED' && details && (
          <div className="space-y-6" data-testid="verification-verified">
            <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-10 h-10" />
            </div>

            <div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold tracking-wider">
                VERIFIED
              </span>
              <h1 className="text-2xl font-bold text-foreground mt-3">Valid Certificate</h1>
              <p className="text-xs text-muted-foreground mt-1">
                Certificate ID: {details.id}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-background/50 border border-border text-left space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Recipient:</span>
                <span className="font-semibold text-foreground text-right">
                  {details.recipientName}
                  {details.recipientUsername ? ` (@${details.recipientUsername})` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Achievement:</span>
                <span className="font-semibold text-amber-300 text-right">
                  {details.achievement}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Issuer:</span>
                <span className="font-mono text-foreground truncate max-w-[200px]">
                  {details.issuer}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Issued:</span>
                <span className="font-mono text-foreground">{details.issuedAt}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Integrity:</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {details.integrityLabel}
                </span>
              </div>
            </div>
          </div>
        )}

        {status === 'REVOKED' && details && (
          <div className="space-y-4" data-testid="verification-revoked">
            <div className="mx-auto w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <ShieldAlert className="w-10 h-10" />
            </div>
            <div>
              <span className="px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 text-xs font-mono font-bold tracking-wider">
                REVOKED
              </span>
              <h1 className="text-2xl font-bold text-foreground mt-3">
                Revoked Certificate
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Certificate ID: {details.id}
              </p>
              <p className="text-xs text-rose-300 mt-3">{details.revokedReason}</p>
            </div>
          </div>
        )}

        {status === 'NOT_FOUND' && (
          <div className="space-y-4" data-testid="verification-not-found">
            <div className="mx-auto w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <ShieldX className="w-10 h-10" />
            </div>
            <div>
              <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-mono font-bold tracking-wider">
                NOT_FOUND
              </span>
              <h1 className="text-2xl font-bold text-foreground mt-3">
                Certificate Not Found
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                No valid cryptographic credential exists for ID: {certificateId || 'unknown'}
              </p>
            </div>
          </div>
        )}

        {status === 'ERROR' && (
          <div className="space-y-4" data-testid="verification-error">
            <div className="mx-auto w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <ShieldAlert className="w-10 h-10" />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              Verification Service Unavailable
            </h1>
            <p className="text-xs text-muted-foreground">{errorMsg}</p>
            <button
              type="button"
              onClick={triggerRetry}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Verification
            </button>
          </div>
        )}

        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to CodePulse
        </Link>
      </div>
    </div>
  );
}
