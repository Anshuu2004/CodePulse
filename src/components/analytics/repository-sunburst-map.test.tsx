import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RepositorySunburstMap, type SunburstDirectoryNode } from "./repository-sunburst-map";

const sampleRoot: SunburstDirectoryNode = {
  directoryPath: "root",
  name: "src",
  totalDecayedWeight: 100,
  busFactor: 2,
  isCriticalBusFactorRisk: false,
  contributors: [
    { authorId: "a1", authorName: "Alice", ownershipPercent: 60, lastCommitDaysAgo: 2 },
    { authorId: "a2", authorName: "Bob", ownershipPercent: 40, lastCommitDaysAgo: 5 },
  ],
  children: [
    {
      directoryPath: "root/api",
      name: "api",
      totalDecayedWeight: 60,
      busFactor: 1,
      isCriticalBusFactorRisk: true,
      riskReason: "Single maintainer",
      contributors: [
        { authorId: "a1", authorName: "Alice", ownershipPercent: 100, lastCommitDaysAgo: 1 },
      ],
      children: [],
    },
    {
      directoryPath: "root/ui",
      name: "ui",
      totalDecayedWeight: 40,
      busFactor: 2,
      isCriticalBusFactorRisk: false,
      contributors: [
        { authorId: "a2", authorName: "Bob", ownershipPercent: 60, lastCommitDaysAgo: 3 },
      ],
      children: [],
    },
  ],
};

describe("RepositorySunburstMap", () => {
  it("computes sequential deterministic SVG arc paths and supports drilling into child directories", () => {
    render(<RepositorySunburstMap rootNode={sampleRoot} />);

    const paths = screen.getByTestId("ownership-sunburst-svg").querySelectorAll("path");
    expect(paths).toHaveLength(2);

    const firstD = paths[0].getAttribute("d") || "";
    const secondD = paths[1].getAttribute("d") || "";
    expect(firstD).not.toBe(secondD);
    expect(paths[0].getAttribute("fill")).toBe("#ef4444");
    expect(paths[1].getAttribute("fill")).toBe("#818cf8");

    fireEvent.click(paths[0]);
    expect(screen.getAllByText("api").length).toBeGreaterThan(0);
    expect(screen.getByTestId("ownership-sunburst-svg").querySelectorAll("path")).toHaveLength(1);
  });
});
