import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DeveloperAvatar } from "./developer-avatar";

describe("DeveloperAvatar", () => {
  it("renders optimized Next Image with explicit dimensions", () => {
    render(
      <DeveloperAvatar
        username="octocat"
        name="Mona Octocat"
        avatarUrl="https://avatars.githubusercontent.com/u/583231?v=4"
        size={48}
        className="w-12 h-12 rounded-full"
      />,
    );

    const img = screen.getByRole("img", { name: "octocat" });
    expect(img).toHaveAttribute("width", "48");
    expect(img).toHaveAttribute("height", "48");
  });

  it("renders initials fallback when avatar fails to load", () => {
    render(
      <DeveloperAvatar
        username="brokenuser"
        name="Ada Lovelace"
        avatarUrl="https://avatars.githubusercontent.com/u/invalid"
        size={48}
      />,
    );

    const img = screen.getByRole("img", { name: "brokenuser" });
    fireEvent.error(img);

    const fallback = screen.getByTestId("avatar-fallback-brokenuser");
    expect(fallback).toHaveTextContent("AL");
    expect(fallback).toHaveAttribute("aria-label", "brokenuser");
  });
});
