import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Sidebar } from "./sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

const mockLogout = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

vi.mock("motion/react", () => {
  const createMotionComponent = (Tag: "div" | "span" | "aside" | "button") => {
    const MotionComp = ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      whileHover: _whileHover,
      whileTap: _whileTap,
      layoutId: _layoutId,
      ...rest
    }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) =>
      React.createElement(Tag, rest, children);
    return MotionComp;
  };
  return {
    motion: {
      div: createMotionComponent("div"),
      span: createMotionComponent("span"),
      aside: createMotionComponent("aside"),
      button: createMotionComponent("button"),
    },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/hooks/api/use-auth", () => ({
  useCurrentUser: () => ({
    data: { username: "octocat", name: "Octo Cat", avatar: null },
    isLoading: false,
  }),
  useLogout: () => ({ mutate: mockLogout }),
}));

describe("Sidebar Log Out accessibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Log Out as a standalone button with no nested anchor tags", () => {
    render(
      <TooltipProvider delay={0}>
        <Sidebar />
      </TooltipProvider>
    );

    const logoutButton = screen.getByRole("button", { name: "Log out of application" });
    expect(logoutButton).toBeInTheDocument();
    expect(logoutButton.tagName).toBe("BUTTON");
    expect(logoutButton.querySelector("a")).toBeNull();
    expect(logoutButton.closest("a")).toBeNull();

    fireEvent.click(logoutButton);
    expect(mockLogout).toHaveBeenCalledOnce();
  });
});
