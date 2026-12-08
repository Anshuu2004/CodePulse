import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DoraMetricsDashboardPage from "./page";
import { apiClient } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
  },
  extractData: <T,>(res: { data?: T } | T): T =>
    res && typeof res === "object" && "data" in res && res.data !== undefined
      ? res.data
      : (res as T),
}));

describe("DoraMetricsDashboardPage (#7428)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads live PR & deployment telemetry and re-fetches on time window switch", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: {
          sampledPRs: 60,
          medianTimeToMergeMs: 4 * 3600000,
          medianTimeToFirstReviewMs: 0.5 * 3600000,
          reviewedPRPercentage: 96,
        },
      })
      .mockResolvedValueOnce({
        data: {
          tier: "High",
          deploymentFrequencyPerDay: 0.75,
          leadTimeHours: 12.5,
          mttrHours: 1.1,
          changeFailureRatePercent: 6.4,
          trendBars: [{ period: "M1", df: 0.75, leadHours: 12.5 }],
          tips: ["Use smaller stacked diffs."],
        },
      });

    render(<DoraMetricsDashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("dora-df-value")).toHaveTextContent("2.00 / day");
    });
    expect(screen.getByTestId("dora-ltfc-value")).toHaveTextContent("4.0 hrs");
    expect(screen.getByTestId("dora-tier-badge")).toHaveTextContent("Elite Performer");
    expect(apiClient.get).toHaveBeenCalledWith("/analytics/pr-velocity?window=30d");

    fireEvent.click(screen.getByRole("button", { name: "90d" }));

    await waitFor(() => {
      expect(screen.getByTestId("dora-df-value")).toHaveTextContent("0.75 / day");
    });
    expect(screen.getByTestId("dora-ltfc-value")).toHaveTextContent("12.5 hrs");
    expect(screen.getByText("Use smaller stacked diffs.")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/analytics/pr-velocity?window=90d");
  });

  it("shows error state with retry when backend telemetry fetch fails", async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("Telemetry down"));

    render(<DoraMetricsDashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("dora-error")).toHaveTextContent("Telemetry down");
    });
  });
});
