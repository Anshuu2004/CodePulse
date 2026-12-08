import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import BattlePassPage from "./page";
import { apiClient } from "@/lib/api-client";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/hooks/api/use-auth", () => ({
  useCurrentUser: () => ({
    data: { id: "user_bp_42", username: "dipak_dev" },
    isLoading: false,
  }),
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
  extractData: <T,>(res: { data: { data: T } }) => res.data.data,
}));

const BASE_SNAPSHOT = {
  userId: "user_bp_42",
  seasonNumber: 1,
  seasonTitle: "Season 1: Genesis Compiler",
  totalXp: 1650,
  currentTier: 4,
  maxTier: 50,
  xpForCurrentTier: 1575,
  xpForNextTier: 2150,
  isEliteUnlocked: true,
  claimedFree: [1],
  claimedElite: [1],
  quests: [
    {
      questId: "wq-daily-3",
      title: "Solve 3 Daily Algorithmic Challenges",
      source: "DAILY_CHALLENGE",
      targetCount: 3,
      xpReward: 750,
      progress: 2,
      completed: false,
    },
  ],
  inventory: [
    {
      tier: 1,
      track: "FREE",
      cosmeticCode: "s1_free_t1",
      category: "MONACO_THEME",
      label: "Syntax Pulse Theme v1",
      rarity: "COMMON",
    },
    {
      tier: 1,
      track: "ELITE",
      cosmeticCode: "s1_elite_t1",
      category: "MONACO_THEME",
      label: "Cyber-Neon Editor Theme #1",
      rarity: "RARE",
    },
  ],
};

function renderPage(initialLoading = false) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <BattlePassPage initialLoading={initialLoading} />
    </QueryClientProvider>,
  );
}

describe("BattlePassPage (50-Tier Seasonal Battle Pass Roadmap)", () => {
  let serverSnapshot = structuredClone(BASE_SNAPSHOT);

  beforeEach(() => {
    vi.clearAllMocks();
    serverSnapshot = structuredClone(BASE_SNAPSHOT);
    vi.mocked(apiClient.get).mockImplementation(async () => ({
      data: { success: true, data: structuredClone(serverSnapshot) },
    }) as never);
  });

  it("loads seasonal progress, completes weekly quests via POST /battle-pass/xp, and claims unlocked rewards", async () => {
    vi.mocked(apiClient.post).mockImplementation(async (url: string) => {
      if (url === "/battle-pass/xp") {
        serverSnapshot = {
          ...serverSnapshot,
          totalXp: 2650,
          currentTier: 5,
          quests: [{ ...serverSnapshot.quests[0], progress: 3, completed: true }],
        };
        return { data: { success: true, data: { snapshot: serverSnapshot } } } as never;
      }

      if (url === "/battle-pass/claim") {
        const reward = {
          tier: 2,
          track: "FREE",
          cosmeticCode: "s1_free_t2",
          category: "AVATAR_FRAME",
          label: "Syntax Pulse Theme v2",
          rarity: "COMMON",
        };
        serverSnapshot = {
          ...serverSnapshot,
          claimedFree: [1, 2],
          inventory: [...serverSnapshot.inventory, reward],
        };
        return {
          data: {
            success: true,
            data: { snapshot: serverSnapshot, claimedReward: reward },
          },
        } as never;
      }

      return { data: { success: true, data: null } } as never;
    });

    renderPage();

    expect(await screen.findByText(/Solve 3 Daily Algorithmic Challenges/)).toBeInTheDocument();
    expect(screen.getByTestId("bp-current-tier").textContent).toContain("Tier 4 / 50");

    // Complete weekly quest objective -> persists XP & levels to Tier 5
    const completeBtn = screen.getByRole("button", { name: /Complete Objective/i });
    fireEvent.click(completeBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/battle-pass/xp", {
        userId: "user_bp_42",
        source: "DAILY_CHALLENGE",
        count: 1,
        seasonNumber: 1,
      });
      expect(screen.getByTestId("bp-current-tier").textContent).toContain("Tier 5 / 50");
    });

    // Claim Tier 2 Free reward -> inventory count becomes 3
    const claimFreeButtons = screen.getAllByRole("button", { name: /Claim Free/i });
    fireEvent.click(claimFreeButtons[0]);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/battle-pass/claim", {
        userId: "user_bp_42",
        tier: 2,
        track: "FREE",
        seasonNumber: 1,
      });
      expect(screen.getByTestId("bp-inventory-count").textContent).toContain(
        "Unlocked Cosmetics: 3",
      );
    });
  });

  it("renders animated shimmer skeletons when battle pass tiers are loading", () => {
    renderPage(true);

    const skeletons = screen.getAllByTestId("battle-pass-tier-skeleton");
    expect(skeletons.length).toBe(8);
  });

  it("renders error banner and retries when GET /battle-pass fails", async () => {
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce({
        data: { success: true, data: BASE_SNAPSHOT },
      } as never);

    renderPage();

    expect(await screen.findByTestId("battle-pass-error-state")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Retry"));

    expect(await screen.findByText(/Solve 3 Daily Algorithmic Challenges/)).toBeInTheDocument();
  });
});
