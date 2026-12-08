import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { HorizontalScrollContainer } from "./horizontal-scroll-container";

describe("HorizontalScrollContainer", () => {
  it("renders accessible scrollable region and mobile scroll indicator", () => {
    render(
      <HorizontalScrollContainer ariaLabel="Commit punchcard chart">
        <div className="min-w-[600px]">Wide chart content</div>
      </HorizontalScrollContainer>,
    );

    const region = screen.getByRole("region", {
      name: "Commit punchcard chart",
    });
    expect(region).toHaveAttribute("tabIndex", "0");
    expect(region.className).toContain("overflow-x-auto");
    expect(region.className).toContain("w-full");
    expect(screen.getByTestId("horizontal-scroll-hint")).toHaveTextContent(
      /Scroll horizontally/i,
    );
    expect(screen.getByText("Wide chart content")).toBeInTheDocument();
  });
});
