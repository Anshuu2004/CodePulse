import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import RepositoriesPage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("motion/react", () => {
  const Div = ({
    children,
    initial: _i,
    animate: _a,
    exit: _e,
    transition: _t,
    layout: _l,
    ...rest
  }: React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>) => <div {...rest}>{children}</div>;
  return {
    motion: { div: Div },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});

vi.mock("@/hooks/api/use-auth", () => ({
  useCurrentUser: () => ({
    isLoading: false,
    data: {
      username: "octocat",
      repositories: [
        {
          id: "repo-1",
          name: "codepulse-core",
          fullName: "octocat/codepulse-core",
          description: "Analytics engine",
          language: "TypeScript",
          stars: 85,
          forks: 14,
          commits: 120,
          isFork: false,
          url: "https://github.com/octocat/codepulse-core",
          updatedAt: "2026-12-01T00:00:00Z",
          topics: ["typescript"],
        },
      ],
    },
  }),
}));

vi.mock("@/components/modals/repo-quick-view", () => ({
  RepoQuickView: () => null,
}));

vi.mock("@/components/repositories/copy-clone-command", () => ({
  CopyCloneCommand: () => null,
}));

describe("RepositoriesPage share window security (#7580)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("opens share tweet link with noopener,noreferrer and clears opener reference", () => {
    const mockPopup = { opener: window } as unknown as Window;
    const openSpy = vi.spyOn(window, "open").mockReturnValue(mockPopup);

    try {
      render(<RepositoriesPage />);

      const shareBtn = screen.getByTitle("Share Repo");
      fireEvent.click(shareBtn);

      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(openSpy).toHaveBeenCalledWith(
        expect.stringContaining("https://twitter.com/intent/tweet?text="),
        "_blank",
        "noopener,noreferrer"
      );
      expect(mockPopup.opener).toBeNull();
    } finally {
      openSpy.mockRestore();
    }
  });
});
