import * as React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { DeterministicReplayArena } from "./deterministic-replay-arena";

describe("DeterministicReplayArena", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders fallback timeline deterministically without calling Date.now() during render", () => {
    const dateNowSpy = vi.spyOn(Date, "now");

    render(<DeterministicReplayArena />);

    expect(dateNowSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/battle-esports-final-88/i)).toBeInTheDocument();
  });
});
