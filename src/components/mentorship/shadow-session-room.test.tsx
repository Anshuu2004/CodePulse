import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ShadowSessionRoom } from "./shadow-session-room";

describe("ShadowSessionRoom (#7579)", () => {
  it("renders mentor cursor annotation cleanly and supports driver seat handover", () => {
    render(<ShadowSessionRoom />);

    expect(screen.getByText("// Mentor cursor highlighted")).toBeInTheDocument();

    const handoverBtn = screen.getByRole("button", { name: /Driver: MENTOR/i });
    fireEvent.click(handoverBtn);
    expect(screen.getByRole("button", { name: /Driver: APPRENTICE/i })).toBeInTheDocument();
  });
});
