import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi } from "vitest";
import { GuildConquestMapPage, DEFAULT_CONQUEST_NODES } from "./conquest-map-client";
import { apiClient } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
  },
  extractData: <T,>(res: { data: { data: T } }) => res.data.data,
}));

describe("GuildConquestMapPage (Interactive SVG Hexagonal Map, Zoom, Pan & Territory Selection)", () => {
  it("renders all 16 hexagonal territory nodes and supports zoom, pan, and node selection", () => {
    render(<GuildConquestMapPage nodes={DEFAULT_CONQUEST_NODES} />);

    expect(DEFAULT_CONQUEST_NODES).toHaveLength(16);
    expect(screen.getByTestId("hex-node-ts-citadel")).toBeTruthy();
    expect(screen.getByTestId("hex-node-rust-frontier")).toBeTruthy();
    expect(screen.getByTestId("hex-node-postgres-bastion")).toBeTruthy();

    fireEvent.click(screen.getByTestId("hex-node-rust-frontier"));
    expect(screen.getByTestId("selected-territory-panel").textContent).toContain("Rust Frontier");
    expect(screen.getByTestId("selected-territory-panel").textContent).toContain("ZeroCopy Guild");

    fireEvent.click(screen.getByTestId("map-zoom-in"));
    expect(screen.getByTestId("hex-map-viewport").getAttribute("data-zoom")).toBe("1.2");

    const svg = screen.getByTestId("hex-conquest-svg");
    fireEvent.mouseDown(svg, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(svg, { clientX: 145, clientY: 120 });
    fireEvent.mouseUp(svg);
    expect(screen.getByTestId("hex-map-viewport").getAttribute("data-pan")).toBe("45,20");
  });

  it("loads live territory map nodes from GET /guilds/territories/map when nodes prop is omitted", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          season: 4,
          nodes: [
            {
              nodeKey: "ai-node",
              name: "AI Citadel",
              region: "AI Citadel",
              topicTag: "ai",
              hexQ: 0,
              hexR: 0,
              ownerGuildName: "Neural Guild",
              conquestPoints: 990,
            },
          ],
        },
      },
    } as never);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <GuildConquestMapPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId("hex-node-ai-node")).toBeInTheDocument();
    expect(screen.getByText(/Season 4/)).toBeInTheDocument();
    expect(screen.getByTestId("selected-territory-panel").textContent).toContain("Neural Guild");
  });
});
