import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { sanitizeOAuthNextPath, updateSession } from "./middleware";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));

describe("updateSession OAuth redirect sanitization (#7438)", () => {
  it("sanitizes unsafe open-redirect values to /dashboard", () => {
    expect(sanitizeOAuthNextPath(null)).toBe("/dashboard");
    expect(sanitizeOAuthNextPath("https://evil.example/phish")).toBe("/dashboard");
    expect(sanitizeOAuthNextPath("//evil.example/phish")).toBe("/dashboard");
    expect(sanitizeOAuthNextPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeOAuthNextPath("/battles?mode=1v1")).toBe("/battles?mode=1v1");
  });

  it("rewrites malicious next parameter to /dashboard during OAuth code forwarding", async () => {
    const req = new NextRequest(
      "http://localhost:3000/?code=abc123&next=//evil.example/steal"
    );
    const res = await updateSession(req);
    const location = res.headers.get("location");
    expect(res.status).toBe(307);
    expect(location).toBeTruthy();

    const parsed = new URL(location!);
    expect(parsed.pathname).toBe("/auth/callback");
    expect(parsed.searchParams.get("code")).toBe("abc123");
    expect(parsed.searchParams.get("next")).toBe("/dashboard");
  });

  it("preserves safe relative next paths when forwarding OAuth code", async () => {
    const req = new NextRequest(
      "http://localhost:3000/login?code=xyz789&next=/analytics/dora"
    );
    const res = await updateSession(req);
    const parsed = new URL(res.headers.get("location")!);
    expect(parsed.searchParams.get("next")).toBe("/analytics/dora");
  });
});
