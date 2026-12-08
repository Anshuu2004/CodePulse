import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import BattlesPage from "./page";

const mockAuthState: {
  data: { username: string } | undefined;
  isLoading: boolean;
} = {
  data: undefined,
  isLoading: true,
};

vi.mock("@/hooks/api/use-auth", () => ({
  useCurrentUser: () => mockAuthState,
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    info: vi.fn(),
    error: vi.fn(),
  }),
}));

vi.mock("@/components/battles/battle-setup", () => ({
  BattleSetup: ({
    initialPlayer1,
    initialPlayer2,
  }: {
    initialPlayer1?: string;
    initialPlayer2?: string;
  }) => (
    <div data-testid="mock-battle-setup">
      {initialPlayer1}:{initialPlayer2}
    </div>
  ),
}));

vi.mock("@/components/battles/battle-intro", () => ({
  BattleIntro: ({
    p1Username,
    p2Username,
  }: {
    p1Username: string;
    p2Username: string;
  }) => (
    <div data-testid="mock-battle-intro">
      {p1Username} vs {p2Username}
    </div>
  ),
}));

vi.mock("@/components/battles/battle-rounds", () => ({
  BattleRounds: () => <div data-testid="mock-battle-rounds" />,
}));

vi.mock("@/components/battles/battle-report", () => ({
  BattleReport: () => <div data-testid="mock-battle-report" />,
}));

vi.mock("@/components/battles/battle-history-list", () => ({
  BattleHistoryList: () => <div data-testid="mock-battle-history" />,
}));

vi.mock("@/components/battles/battle-queue-dialog", () => ({
  BattleQueueDialog: () => null,
}));

vi.mock("@/components/battles/bot-selector", () => ({
  BotSelector: () => <div data-testid="mock-bot-selector" />,
}));

describe("BattlesPage URL parameter initialization (#7403)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.data = undefined;
    mockAuthState.isLoading = true;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ username: "resolved", score: 90 }),
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    window.history.replaceState({}, "", "/battles");
  });

  it("waits for currentUser to resolve instead of falling back to hardcoded username", async () => {
    window.history.replaceState({}, "", "/battles?p2=torvalds");
    const { rerender } = render(<BattlesPage />);

    // Must not start battle with hardcoded fallback while auth query is loading
    await new Promise((r) => setTimeout(r, 25));
    expect(globalThis.fetch).not.toHaveBeenCalled();

    // Now auth resolves with actual signed-in developer
    mockAuthState.data = { username: "octocat" };
    mockAuthState.isLoading = false;
    rerender(<BattlesPage />);

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId("mock-battle-intro")).toHaveTextContent(
        "octocat vs torvalds",
      );
    });
  });

  it("triggers shared p1+p2 battle once without duplicate effect runs", async () => {
    window.history.replaceState({}, "", "/battles?p1=alice&p2=bob");
    mockAuthState.data = { username: "alice" };
    mockAuthState.isLoading = false;

    render(<BattlesPage />);

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/github/developer?username=alice",
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/github/developer?username=bob",
    );
  });
});
