import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardBreadcrumbs } from "./breadcrumbs";

vi.mock("next/navigation", () => ({
  usePathname: () => "/battles/room-42",
}));

describe("DashboardBreadcrumbs & BreadcrumbSeparator (#5723)", () => {
  it("aligns chevron separators with inline-flex centering and preserves presentation semantics", () => {
    const { container } = render(<DashboardBreadcrumbs />);

    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Battles")).toBeInTheDocument();
    expect(screen.getByText("room-42")).toBeInTheDocument();

    const separators = container.querySelectorAll("[data-slot='breadcrumb-separator']");
    expect(separators).toHaveLength(2);
    separators.forEach((sep) => {
      expect(sep).toHaveAttribute("role", "presentation");
      expect(sep).toHaveAttribute("aria-hidden", "true");
      expect(sep.className).toContain("inline-flex");
      expect(sep.className).toContain("items-center");
      expect(sep.className).toContain("self-center");
      expect(sep.className).toContain("leading-none");
    });
  });
});
