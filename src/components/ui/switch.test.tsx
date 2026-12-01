import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Switch } from "./switch";

describe("Switch Component (#5721)", () => {
  it("applies high-visibility focus-visible ring and offset classes for keyboard navigation", () => {
    render(<Switch aria-label="Enable notifications" />);

    const toggle = screen.getByRole("switch", { name: "Enable notifications" });
    expect(toggle).toBeInTheDocument();
    expect(toggle.className).toContain("focus-visible:ring-2");
    expect(toggle.className).toContain("focus-visible:ring-sky-400");
    expect(toggle.className).toContain("focus-visible:ring-offset-2");
    expect(toggle.className).toContain("focus-visible:ring-offset-background");
  });

  it("supports controlled checked state, size variants, and disabled attributes", () => {
    const onCheckedChange = vi.fn();
    const { container, rerender } = render(
      <Switch
        aria-label="Dark mode"
        checked={true}
        size="sm"
        onCheckedChange={onCheckedChange}
      />,
    );

    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveAttribute("data-size", "sm");

    const hiddenInput = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(hiddenInput).toBeInTheDocument();
    fireEvent.click(hiddenInput);
    expect(onCheckedChange).toHaveBeenCalledWith(false, expect.anything());

    rerender(<Switch aria-label="Dark mode" checked={false} disabled />);
    const disabledToggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(disabledToggle).toHaveAttribute("aria-disabled", "true");
    expect(disabledToggle.className).toContain("data-disabled:cursor-not-allowed");
  });
});
