import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FeedItemCard, FeedItem } from "./feed-item-card";

const baseItem: FeedItem = {
  id: "feed-item-7569",
  type: "ACHIEVEMENT",
  title: "Unlocked deterministic feeds",
  createdAt: "2026-05-01T12:00:00.000Z",
  user: {
    id: "usr-1",
    username: "dipak",
    name: "Dipak",
  },
};

describe("FeedItemCard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("initializes reaction counts deterministically from item.id across mounts without Math.random()", () => {
    const mathRandomSpy = vi.spyOn(Math, "random");

    const { container: c1, unmount } = render(<FeedItemCard item={baseItem} />);
    const counts1 = c1.querySelectorAll("button").length;
    const text1 = c1.textContent;
    unmount();

    const { container: c2 } = render(<FeedItemCard item={baseItem} />);
    expect(counts1).toBeGreaterThanOrEqual(3);
    expect(c2.textContent).toBe(text1);
    expect(mathRandomSpy).not.toHaveBeenCalled();
  });

  it("uses explicit item.reactions counts when provided and toggles user reactions", () => {
    render(
      <FeedItemCard
        item={{
          ...baseItem,
          reactions: { clap: 5, fire: 8, rocket: 2 },
        }}
      />,
    );

    const clapBtn = screen.getByText(/👏/).closest("button")!;
    expect(clapBtn).toHaveTextContent("5");

    fireEvent.click(clapBtn);
    expect(clapBtn).toHaveTextContent("6");

    fireEvent.click(clapBtn);
    expect(clapBtn).toHaveTextContent("5");
  });
});
