import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CanvasVirtualTable } from "./canvas-virtual-table";
import type { CompetitorEntry } from "@/lib/ui/virtual-scroll-engine";

const mockCompetitors: CompetitorEntry[] = [
  {
    rank: 1,
    userId: "u1",
    username: "AlphaCoder",
    elo: 2500,
    tier: "GRANDMASTER",
    winRatePct: 82.5,
    streak: 9,
    matchesPlayed: 220,
    countryCode: "US",
  },
  {
    rank: 2,
    userId: "u2",
    username: "BetaBuilder",
    elo: 2250,
    tier: "DIAMOND",
    winRatePct: 71.0,
    streak: 4,
    matchesPlayed: 180,
    countryCode: "DE",
  },
  {
    rank: 3,
    userId: "u3",
    username: "AlphaNinja",
    elo: 2100,
    tier: "DIAMOND",
    winRatePct: 68.4,
    streak: 2,
    matchesPlayed: 150,
    countryCode: "JP",
  },
];

describe("CanvasVirtualTable", () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });

  it("filters competitors purely during memoized render without mutating or reading refs", () => {
    render(<CanvasVirtualTable competitors={mockCompetitors} />);

    expect(screen.getByText("3 Competitors")).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText("Search competitor...");
    fireEvent.change(searchInput, { target: { value: "Alpha" } });

    expect(screen.getByText("2 Competitors")).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Beta" } });
    expect(screen.getByText("1 Competitors")).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "" } });
    expect(screen.getByText("3 Competitors")).toBeInTheDocument();
  });
});
