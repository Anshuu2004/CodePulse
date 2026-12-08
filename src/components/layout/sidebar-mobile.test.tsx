import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Sheet, SheetContent, SheetOverlay, SheetPortal, SheetTitle } from "@/components/ui/sheet";

describe("Sheet Monaco Editor Collision Prevention", () => {
  it("renders SheetOverlay with z-[60] and backdrop blur to prevent Monaco collision", () => {
    render(
      <Sheet open={true}>
        <SheetPortal>
          <SheetOverlay data-testid="test-sheet-overlay" />
        </SheetPortal>
      </Sheet>
    );
    const overlay = screen.getByTestId("test-sheet-overlay");
    expect(overlay).toBeInTheDocument();
    expect(overlay.className).toContain("z-[60]");
    expect(overlay.className).toContain("backdrop-blur-md");
  });

  it("renders SheetContent with z-[70] exceeding Monaco Editor z-indices", () => {
    render(
      <Sheet open={true}>
        <SheetContent data-testid="test-sheet-content" side="left">
          <SheetTitle>Mobile Navigation</SheetTitle>
          <div>Mobile Nav Content</div>
        </SheetContent>
      </Sheet>
    );
    const popup = screen.getByTestId("test-sheet-content");
    expect(popup).toBeInTheDocument();
    expect(popup.className).toContain("z-[70]");
  });
});
