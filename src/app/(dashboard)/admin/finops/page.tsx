"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  DollarSign,
  Loader2,
  Moon,
  RefreshCw,
  ServerOff,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient, extractData } from "@/lib/api-client";

export interface ProviderSpendItem {
  provider: string;
  monthlySpendUsd: number;
  monthlyReapedSavingsUsd: number;
  idleResourcesReaped: number;
}

export interface NormalizedFinOpsState {
  providers: ProviderSpendItem[];
  overnightSleepEnabled: boolean;
  reaperRunCount: number;
  totalMonthlySavingsUsd: number;
}

interface RawCloudCostPayload {
  totalMonthlySavingsUsd?: number;
  reapedResourcesHistoryCount?: number;
  offPeakScalingStatus?: {
    enabled?: boolean;
  };
  breakdownByPlatform?: Record<
    string,
    { spendUsd?: number; savingsUsd?: number; idleResourcesCount?: number }
  >;
  providers?: ProviderSpendItem[];
}

export function normalizeCloudCostMetrics(
  payload: RawCloudCostPayload | null | undefined,
): NormalizedFinOpsState {
  if (!payload || typeof payload !== "object") {
    return {
      providers: [],
      overnightSleepEnabled: true,
      reaperRunCount: 0,
      totalMonthlySavingsUsd: 0,
    };
  }

  let providers: ProviderSpendItem[] = [];
  if (Array.isArray(payload.providers)) {
    providers = payload.providers;
  } else if (payload.breakdownByPlatform && typeof payload.breakdownByPlatform === "object") {
    providers = Object.entries(payload.breakdownByPlatform).map(([platform, stats]) => ({
      provider: platform,
      monthlySpendUsd: Number(stats?.spendUsd ?? 0),
      monthlyReapedSavingsUsd: Number(stats?.savingsUsd ?? 0),
      idleResourcesReaped: Number(stats?.idleResourcesCount ?? 0),
    }));
  }

  const computedMonthly = providers.reduce(
    (acc, item) => acc + item.monthlyReapedSavingsUsd,
    0,
  );

  return {
    providers,
    overnightSleepEnabled: payload.offPeakScalingStatus?.enabled ?? true,
    reaperRunCount: Number(payload.reapedResourcesHistoryCount ?? 0),
    totalMonthlySavingsUsd: Number(
      payload.totalMonthlySavingsUsd ?? computedMonthly,
    ),
  };
}

export default function AdminFinOpsDashboardPage() {
  const [metrics, setMetrics] = useState<NormalizedFinOpsState>({
    providers: [],
    overnightSleepEnabled: true,
    reaperRunCount: 0,
    totalMonthlySavingsUsd: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isTogglingSleep, setIsTogglingSleep] = useState(false);
  const [isReaping, setIsReaping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadMetrics = useCallback(() => {
    setIsLoading(true);
    setErrorMsg(null);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchCloudCosts() {
      try {
        const res = await apiClient.get("/admin/cloud-costs");
        const payload = extractData<RawCloudCostPayload>(res);
        if (!cancelled) {
          setMetrics(normalizeCloudCostMetrics(payload));
          setErrorMsg(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Failed to load FinOps telemetry from CloudCostController.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void fetchCloudCosts();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const handleToggleOvernightSleep = async () => {
    if (isTogglingSleep) return;
    const nextEnabled = !metrics.overnightSleepEnabled;
    setIsTogglingSleep(true);
    try {
      await apiClient.post("/admin/cloud-costs/off-peak", {
        enabled: nextEnabled,
      });
      setMetrics((prev) => ({
        ...prev,
        overnightSleepEnabled: nextEnabled,
      }));
      toast.success(
        `Off-peak overnight sleep ${nextEnabled ? "enabled" : "paused"}.`,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to update off-peak sleep setting.",
      );
    } finally {
      setIsTogglingSleep(false);
    }
  };

  const handleTriggerReaper = async () => {
    if (isReaping) return;
    setIsReaping(true);
    try {
      const res = await apiClient.post("/admin/cloud-costs/reap");
      const scan = extractData<{
        reapedResourcesCount?: number;
        monthlySavingsUsd?: number;
      }>(res);
      toast.success(
        `Reaper scan complete: ${scan?.reapedResourcesCount ?? 0} idle resource(s) reclaimed.`,
      );
      loadMetrics();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to trigger cloud reaper scan.",
      );
    } finally {
      setIsReaping(false);
    }
  };

  const totalDailySavings = Number((metrics.totalMonthlySavingsUsd / 30).toFixed(2));
  const totalAnnualSavings = Number((totalDailySavings * 365).toFixed(0));

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6 text-zinc-100">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              Multi-Cloud FinOps & Idle Resource Reaper
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              environment=production Protected
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Automated AWS, GCP & Render runner pod, volume, and staging sleep enforcement
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="toggle-overnight-sleep"
            disabled={isTogglingSleep || isLoading}
            onClick={() => void handleToggleOvernightSleep()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              metrics.overnightSleepEnabled
                ? "border-indigo-500/40 bg-indigo-600/20 text-indigo-200"
                : "border-zinc-700 bg-zinc-900 text-zinc-400"
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            10 PM – 7 AM Sleep: {metrics.overnightSleepEnabled ? "ACTIVE" : "PAUSED"}
          </button>

          <button
            type="button"
            data-testid="run-reaper-audit"
            disabled={isReaping || isLoading}
            onClick={() => void handleTriggerReaper()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {isReaping ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ServerOff className="h-3.5 w-3.5" />
            )}
            Trigger Reaper Audit ({metrics.reaperRunCount})
          </button>
        </div>
      </header>

      {errorMsg && (
        <div
          role="alert"
          data-testid="finops-error-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => void loadMetrics()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 px-2.5 py-1 font-medium text-rose-100 hover:bg-rose-500/20"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}

      {/* Daily / Monthly / Annual Savings Summary */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <DollarSign className="h-4 w-4 text-emerald-400" />
            <span>Estimated Daily Savings</span>
          </div>
          <div data-testid="finops-daily-savings" className="mt-2 font-mono text-2xl font-bold text-emerald-300">
            ${totalDailySavings.toFixed(2)} / day
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <span>Estimated Monthly Savings</span>
          </div>
          <div data-testid="finops-monthly-savings" className="mt-2 font-mono text-2xl font-bold text-cyan-300">
            ${metrics.totalMonthlySavingsUsd.toLocaleString()} / mo
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <DollarSign className="h-4 w-4 text-indigo-400" />
            <span>Projected Annual Savings</span>
          </div>
          <div data-testid="finops-annual-savings" className="mt-2 font-mono text-2xl font-bold text-indigo-300">
            ${totalAnnualSavings.toLocaleString()} / yr
          </div>
        </div>
      </section>

      {/* Provider Spend Breakdown */}
      {isLoading ? (
        <div
          data-testid="finops-loading"
          className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 p-10 text-xs text-zinc-400"
        >
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          <span>Loading live multi-cloud FinOps metrics...</span>
        </div>
      ) : metrics.providers.length === 0 ? (
        <div
          data-testid="finops-empty"
          className="rounded-2xl border border-zinc-800 bg-zinc-950 p-8 text-center text-xs text-zinc-400"
        >
          No cloud provider cost records available yet. Trigger a reaper audit to scan active workloads.
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-3">
          {metrics.providers.map((item) => {
            const denom = item.monthlySpendUsd > 0 ? item.monthlySpendUsd : 1;
            const wastePct = Math.round(
              (item.monthlyReapedSavingsUsd / denom) * 100,
            );
            return (
              <div
                key={item.provider}
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-white">{item.provider}</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                    -{wastePct}% waste
                  </span>
                </div>
                <div className="mt-3 text-xs text-zinc-400">
                  Baseline Spend: <span className="font-mono text-zinc-200">${item.monthlySpendUsd}/mo</span>
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Reaped Savings: <span className="font-mono text-emerald-300">${item.monthlyReapedSavingsUsd}/mo</span>
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Idle Assets Reaped: <span className="font-mono text-cyan-300">{item.idleResourcesReaped}</span>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
