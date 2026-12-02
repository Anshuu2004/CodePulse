import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { Progress, ProgressLabel, ProgressValue } from "./progress";

describe("Progress Component (#5722)", () => {
  it("applies smooth width transition duration and reduced-motion override on ProgressIndicator", () => {
    const { container } = render(
      <Progress value={68} max={100}>
        <ProgressLabel>XP Progress</ProgressLabel>
        <ProgressValue />
      </Progress>,
    );

    const indicator = container.querySelector("[data-slot='progress-indicator']");
    expect(indicator).toBeInTheDocument();
    expect(indicator?.className).toContain("transition-[width]");
    expect(indicator?.className).toContain("duration-500");
    expect(indicator?.className).toContain("ease-out");
    expect(indicator?.className).toContain("motion-reduce:transition-none");
  });

  it("renders progressbar role and updates valuenow cleanly", () => {
    const { container, rerender } = render(<Progress value={25} max={100} />);
    const root = container.querySelector("[data-slot='progress']");
    expect(root).toHaveAttribute("aria-valuenow", "25");

    rerender(<Progress value={85} max={100} />);
    expect(root).toHaveAttribute("aria-valuenow", "85");
  });
});
