import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SpectatorReactionStorm } from "./spectator-reaction-storm";

describe("SpectatorReactionStorm (#1055)", () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      fillText: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders container, canvas, and diagnostics HUD", () => {
    render(<SpectatorReactionStorm battleId="battle-1055" />);

    expect(screen.getByTestId("reaction-storm-container")).toBeInTheDocument();
    expect(screen.getByTestId("reaction-storm-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("fps-counter")).toBeInTheDocument();
    expect(screen.getByTestId("particle-counter")).toBeInTheDocument();
  });

  it("renders reaction buttons and invokes onEmitReaction when clicked", () => {
    const onEmitReaction = vi.fn();
    render(
      <SpectatorReactionStorm
        battleId="battle-1055"
        onEmitReaction={onEmitReaction}
      />
    );

    const fireButton = screen.getByTestId("react-btn-🔥");
    expect(fireButton).toBeInTheDocument();

    fireEvent.click(fireButton);
    expect(onEmitReaction).toHaveBeenCalledWith("🔥");
  });

  it("triggers storm bursts cleanly without crashing", () => {
    render(<SpectatorReactionStorm battleId="battle-1055" maxParticles={5000} />);

    const megaStormBtn = screen.getByText("5,000 Mega Storm");
    expect(megaStormBtn).toBeInTheDocument();

    expect(() => fireEvent.click(megaStormBtn)).not.toThrow();
  });

  it("renders safely when 2D canvas context is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    expect(() => render(<SpectatorReactionStorm battleId="battle-1055" />)).not.toThrow();
    expect(screen.getByTestId("reaction-storm-canvas")).toBeInTheDocument();
  });
});
