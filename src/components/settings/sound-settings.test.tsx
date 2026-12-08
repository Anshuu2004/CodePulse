import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SoundSettings } from "./sound-settings";
import { SfxSynthesizer } from "../audio/sfx-synthesizer";

describe("SoundSettings", () => {
  it("renders initial config cleanly without accessing ref.current during render and toggles mute", async () => {
    const mockConfig = {
      pack: "retro-8bit" as const,
      masterVolume: 0.8,
      sfxVolume: 0.7,
      isMuted: false,
    };

    const mockSynth = {
      getConfig: vi.fn(() => ({ ...mockConfig })),
      unlockFromUserGesture: vi.fn(async () => undefined),
      setMuted: vi.fn((muted: boolean) => {
        mockConfig.isMuted = muted;
      }),
      setPack: vi.fn(),
      setMasterVolume: vi.fn(),
      setSfxVolume: vi.fn(),
      playKeystroke: vi.fn(),
      playCompileError: vi.fn(),
      playTestPassed: vi.fn(),
      playComboStreak: vi.fn(),
      playVictoryFanfare: vi.fn(),
    } as unknown as SfxSynthesizer;

    const onConfigChange = vi.fn();
    render(<SoundSettings synthesizer={mockSynth} onConfigChange={onConfigChange} />);

    expect(screen.getByText(/Master Active/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Master Active/i }));

    await waitFor(() => {
      expect(mockSynth.setMuted).toHaveBeenCalledWith(true);
      expect(screen.getByText(/Master Muted/i)).toBeInTheDocument();
      expect(onConfigChange).toHaveBeenCalledWith(expect.objectContaining({ isMuted: true }));
    });
  });
});
