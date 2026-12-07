import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import MentorshipPage from "./page";
import * as mentorshipService from "@/services/mentorship";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/cards/mentor-card", () => ({
  MentorCard: ({ mentor }: { mentor: { name: string } }) => (
    <div data-testid="mentor-card">{mentor.name}</div>
  ),
}));

vi.mock("@/components/modals/request-mentorship-modal", () => ({
  RequestMentorshipModal: () => null,
}));

vi.mock("@/services/mentorship", async () => {
  const actual = await vi.importActual<typeof import("@/services/mentorship")>("@/services/mentorship");
  return {
    ...actual,
    fetchMentors: vi.fn().mockResolvedValue(actual.INITIAL_MENTORS),
  };
});

describe("MentorshipPage (#7588)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("re-fetches mentors when searchQuery or selectedLanguage changes and renders empty state", async () => {
    render(<MentorshipPage />);

    await act(async () => {
      vi.advanceTimersByTime(160);
    });
    expect(mentorshipService.fetchMentors).toHaveBeenCalledWith({
      search: "",
      language: "All",
    });

    fireEvent.change(screen.getByTestId("mentorship-search-input"), {
      target: { value: "systems" },
    });
    fireEvent.click(screen.getByTestId("tech-filter-Rust"));

    await act(async () => {
      vi.advanceTimersByTime(160);
    });
    expect(mentorshipService.fetchMentors).toHaveBeenLastCalledWith({
      search: "systems",
      language: "Rust",
    });

    fireEvent.change(screen.getByTestId("mentorship-search-input"), {
      target: { value: "no-such-mentor-xyz" },
    });
    expect(screen.getByText("No mentors found")).toBeInTheDocument();
  });
});
