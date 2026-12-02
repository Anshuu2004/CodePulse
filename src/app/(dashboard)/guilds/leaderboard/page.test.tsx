import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import GuildLeaderboardPage from "./page";
import type { GuildCreationData } from "@/components/guilds/guild-create-modal";

vi.mock("@/components/guilds/guild-battle-card", () => ({
  GuildBattleCard: () => <div data-testid="guild-battle-card" />,
}));

vi.mock("@/components/guilds/territory-map", () => ({
  TerritoryMap: () => <div data-testid="territory-map" />,
}));

vi.mock("@/components/ui/back-to-top", () => ({
  BackToTop: () => null,
}));

vi.mock("@/components/guilds/guild-create-modal", () => ({
  GuildCreateModal: ({
    isOpen,
    onClose,
    onGuildCreated,
  }: {
    isOpen: boolean;
    onClose: () => void;
    onGuildCreated?: (data: GuildCreationData) => void;
  }) =>
    isOpen ? (
      <div data-testid="mock-guild-modal">
        <button
          type="button"
          onClick={() =>
            onGuildCreated?.({
              name: "TypeScript Titans",
              tag: "tst",
              description: "Static types forever",
              joinPolicy: "open",
              crestShape: "shield",
              crestIcon: "shield",
              crestColor: "#06b6d4",
              bannerGradient: "from-cyan-500 to-blue-600",
            })
          }
        >
          Submit Mock Guild
        </button>
        <button type="button" onClick={onClose}>
          Close Modal
        </button>
      </div>
    ) : null,
}));

describe("GuildLeaderboardPage", () => {
  it("displays empty search state with reset action when no guilds match query", () => {
    render(<GuildLeaderboardPage />);

    const searchInput = screen.getByPlaceholderText("Search clans by name or tag...");
    fireEvent.change(searchInput, { target: { value: "nonexistent-clan" } });

    expect(screen.getByText(/No guilds found matching/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Clear search/i }));
    expect(screen.queryByText(/No guilds found matching/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("OpenSource Avengers").length).toBeGreaterThan(0);
  });

  it("adds newly created guilds from GuildCreateModal onto the leaderboard", () => {
    render(<GuildLeaderboardPage />);

    fireEvent.click(screen.getByTestId("open-create-guild-modal-btn"));
    expect(screen.getByTestId("mock-guild-modal")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Submit Mock Guild" }));

    expect(screen.queryByTestId("mock-guild-modal")).not.toBeInTheDocument();
    expect(screen.getByText("TypeScript Titans")).toBeInTheDocument();
    expect(screen.getByText("TST")).toBeInTheDocument();
    expect(screen.getByText("#6")).toBeInTheDocument();
  });
});
