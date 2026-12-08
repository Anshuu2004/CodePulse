import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { WebhookDashboardSection } from "./webhook-dashboard";

describe("WebhookDashboardSection", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders initial webhook delivery entries using deterministic timestamps without Date.now()", () => {
    const dateNowSpy = vi.spyOn(Date, "now");

    render(<WebhookDashboardSection />);

    expect(dateNowSpy).not.toHaveBeenCalled();
    expect(screen.getByText("battle.ended")).toBeInTheDocument();
    expect(screen.getByText("badge.awarded")).toBeInTheDocument();
    expect(screen.getByText("pr.reviewed")).toBeInTheDocument();
  });
});
