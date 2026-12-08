import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { VoiceDialog } from "./voice-dialog";

describe("VoiceDialog (#7589)", () => {
  it("renders transcript safely when microphone trigger is clicked", () => {
    const onClose = vi.fn();
    render(<VoiceDialog isOpen={true} onClose={onClose} />);

    fireEvent.click(screen.getAllByRole("button")[1]);
    expect(screen.getByText(/How does the battle state machine handle network reconnects\?/i)).toBeInTheDocument();
  });
});
