import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminDisputeDashboard from "./dispute-client";
import { apiClient } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    patch: vi.fn(),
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

describe("AdminDisputeDashboard (#7424)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads dispute queue and time-travel snapshot from DisputeService", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: [
          { id: "disp-900", battleId: "battle-77", status: "PENDING" },
        ],
      })
      .mockResolvedValueOnce({
        data: {
          disputeId: "disp-900",
          battleId: "battle-77",
          frames: [
            {
              relativeOffsetMs: 0,
              playerId: "playerA",
              delta: "const sum = 0;",
              latencyAMs: 18,
              latencyBMs: 24,
              serverOutput: "Case 1 pending",
            },
            {
              relativeOffsetMs: 1200,
              playerId: "playerA",
              delta: "return sum;",
              latencyAMs: 290,
              latencyBMs: 31,
              serverOutput: "Runner timeout on A",
            },
          ],
        },
      });

    render(<AdminDisputeDashboard />);

    await waitFor(() => {
      expect(screen.getByTestId("server-test-output")).toHaveTextContent(
        "Case 1 pending",
      );
    });
    expect(apiClient.get).toHaveBeenCalledWith("/disputes/admin/all");
    expect(apiClient.get).toHaveBeenCalledWith("/disputes/disp-900/time-travel");

    fireEvent.change(screen.getByTestId("timeline-scrubber"), {
      target: { value: "1200" },
    });
    expect(screen.getByTestId("server-test-output")).toHaveTextContent(
      "Runner timeout on A",
    );
  });

  it("persists override rulings via PATCH /disputes/admin/:id/resolve", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: [{ id: "disp-901", battleId: "battle-88", status: "PENDING" }],
      })
      .mockResolvedValueOnce({
        data: {
          disputeId: "disp-901",
          frames: [{ relativeOffsetMs: 0, delta: "fn()" }],
        },
      });
    vi.mocked(apiClient.patch).mockResolvedValueOnce({
      data: { id: "disp-901", status: "RESOLVED" },
    });

    render(<AdminDisputeDashboard />);

    await waitFor(() => {
      expect(screen.getByTestId("ruling-INVALIDATE_MATCH")).not.toBeDisabled();
    });

    fireEvent.click(screen.getByTestId("ruling-INVALIDATE_MATCH"));

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        "/disputes/admin/disp-901/resolve",
        expect.objectContaining({
          verdict: "NULLIFY_MATCH",
        }),
      );
      expect(screen.getByTestId("adjudication-ruling-banner")).toHaveTextContent(
        "Recorded Ruling: INVALIDATE_MATCH",
      );
    });
  });

  it("renders error banner when backend disputes fetch fails", async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("Dispute API 503"));

    render(<AdminDisputeDashboard />);

    await waitFor(() => {
      expect(screen.getByTestId("disputes-error")).toHaveTextContent(
        "Dispute API 503",
      );
    });
  });
});
