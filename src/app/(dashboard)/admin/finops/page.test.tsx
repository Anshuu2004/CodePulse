import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminFinOpsDashboardPage from "./page";
import { apiClient } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  extractData: <T,>(res: { data?: T } | T): T =>
    res && typeof res === "object" && "data" in res && res.data !== undefined
      ? res.data
      : (res as T),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("AdminFinOpsDashboardPage (#7423)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads live metrics from CloudCostController GET /admin/cloud-costs", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        totalMonthlySavingsUsd: 1200,
        reapedResourcesHistoryCount: 19,
        offPeakScalingStatus: { enabled: true },
        breakdownByPlatform: {
          AWS: { spendUsd: 2000, savingsUsd: 800, idleResourcesCount: 11 },
          GCP: { spendUsd: 1000, savingsUsd: 400, idleResourcesCount: 8 },
        },
      },
    });

    render(<AdminFinOpsDashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("finops-daily-savings")).toHaveTextContent(
        "$40.00 / day",
      );
    });
    expect(screen.getByTestId("finops-monthly-savings")).toHaveTextContent(
      "$1,200 / mo",
    );
    expect(screen.getByTestId("run-reaper-audit")).toHaveTextContent(
      "Trigger Reaper Audit (19)",
    );
    expect(screen.getByText("AWS")).toBeInTheDocument();
    expect(screen.getByText("GCP")).toBeInTheDocument();
  });

  it("calls POST /admin/cloud-costs/off-peak and /admin/cloud-costs/reap on user actions", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: {
          totalMonthlySavingsUsd: 900,
          reapedResourcesHistoryCount: 5,
          offPeakScalingStatus: { enabled: true },
          breakdownByPlatform: {
            AWS: { spendUsd: 1500, savingsUsd: 900, idleResourcesCount: 5 },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          totalMonthlySavingsUsd: 1500,
          reapedResourcesHistoryCount: 8,
          offPeakScalingStatus: { enabled: false },
          breakdownByPlatform: {
            AWS: { spendUsd: 1500, savingsUsd: 1500, idleResourcesCount: 8 },
          },
        },
      });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { enabled: false } })
      .mockResolvedValueOnce({
        data: { reapedResourcesCount: 3, monthlySavingsUsd: 600 },
      });

    render(<AdminFinOpsDashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("toggle-overnight-sleep")).not.toBeDisabled();
    });

    fireEvent.click(screen.getByTestId("toggle-overnight-sleep"));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        "/admin/cloud-costs/off-peak",
        { enabled: false },
      );
    });
    expect(screen.getByTestId("toggle-overnight-sleep")).toHaveTextContent(
      /PAUSED/,
    );

    fireEvent.click(screen.getByTestId("run-reaper-audit"));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/admin/cloud-costs/reap");
      expect(screen.getByTestId("run-reaper-audit")).toHaveTextContent(
        "Trigger Reaper Audit (8)",
      );
    });
  });

  it("renders error banner with retry when CloudCostController API fails", async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("Forbidden 403"));

    render(<AdminFinOpsDashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("finops-error-banner")).toHaveTextContent(
        "Forbidden 403",
      );
    });
  });
});
