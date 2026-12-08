import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { SoundSettingsCard } from "./sound-settings-card";
import { audioManager } from "@/lib/audio-manager";

describe("SoundSettingsCard AudioContext & Autoplay Sync", () => {
  beforeAll(() => {
    if (typeof window !== "undefined" && typeof window.PointerEvent === "undefined") {
      class MockPointerEvent extends MouseEvent {
        pointerId = 1;
        pointerType = "mouse";
      }
      Object.defineProperty(window, "PointerEvent", {
        configurable: true,
        writable: true,
        value: MockPointerEvent,
      });
      Object.defineProperty(globalThis, "PointerEvent", {
        configurable: true,
        writable: true,
        value: MockPointerEvent,
      });
    }
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    audioManager.setEnabled(false);
  });

  it("synchronizes toggle state and invokes resumeContext on enable", async () => {
    const resumeSpy = vi.spyOn(audioManager, "resumeContext").mockResolvedValue(true);
    const setEnabledSpy = vi.spyOn(audioManager, "setEnabled");
    vi.spyOn(audioManager, "playPreviewChime").mockImplementation(() => {});

    render(<SoundSettingsCard />);

    const switchBtn = screen.getByRole("switch", { name: /enable battle sound effects/i });
    expect(switchBtn).toBeInTheDocument();

    fireEvent.click(switchBtn);

    await waitFor(() => {
      expect(setEnabledSpy).toHaveBeenCalledWith(true);
      expect(resumeSpy).toHaveBeenCalledTimes(1);
    });
  });

  it("handles suspended audio context state safely", async () => {
    vi.spyOn(audioManager, "resumeContext").mockResolvedValue(false);
    vi.spyOn(audioManager, "isSuspended").mockReturnValue(true);

    render(<SoundSettingsCard />);

    const switchBtn = screen.getByRole("switch", { name: /enable battle sound effects/i });
    fireEvent.click(switchBtn);

    await waitFor(() => {
      expect(audioManager.resumeContext).toHaveBeenCalledTimes(1);
      expect(
        screen.getByRole("button", { name: /Autoplay Blocked/i }),
      ).toBeInTheDocument();
    });
  });
});
