import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CodebaseTopography3D, { computeBlastRadius } from "./CodebaseTopography3D";

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="r3f-canvas">{children}</div>
  ),
  useFrame: vi.fn(),
}));

vi.mock("@react-three/drei", () => ({
  Grid: () => <div data-testid="drei-grid" />,
  Line: () => <div data-testid="drei-line" />,
  OrbitControls: () => <div data-testid="drei-orbit" />,
}));

const sampleGraph = {
  stats: { totalModules: 2, totalEdges: 1, avgComplexity: 12 },
  nodes: [
    {
      id: "src/core/auth.ts",
      position: { x: 4, y: 2, z: -6 },
      footprint: 3,
      elevation: 4,
      cyclomaticComplexity: 15,
      coveragePct: 88,
      hasTestFailure: false,
      activeDeveloper: null,
      exports: ["verifyToken"],
    },
    {
      id: "src/app/login.ts",
      position: { x: 10, y: 1, z: 2 },
      footprint: 2,
      elevation: 2,
      cyclomaticComplexity: 8,
      coveragePct: 75,
      hasTestFailure: false,
      activeDeveloper: null,
      exports: [],
    },
  ],
  edges: [{ source: "src/app/login.ts", target: "src/core/auth.ts" }],
};

describe("CodebaseTopography3D", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn(async () => new Response(JSON.stringify(sampleGraph), { status: 200 }));
  });

  it("computes downstream blast radius via reverse dependency traversal", () => {
    const impacts = computeBlastRadius("src/core/auth.ts", sampleGraph.edges);
    expect(impacts.get("src/core/auth.ts")?.hop).toBe(0);
    expect(impacts.get("src/app/login.ts")?.hop).toBe(1);
    expect(impacts.size).toBe(2);
  });

  it("selects and resets blast epicenter using pure derived state without reading refs during render", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <CodebaseTopography3D />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("CodePulse 3D Topography")).toBeInTheDocument();
    });

    const meshes = container.querySelectorAll("mesh");
    expect(meshes).toHaveLength(2);

    fireEvent.click(meshes[0]);
    expect(screen.getByText("Interface Blast Radius")).toBeInTheDocument();
    expect(screen.getByText("src/core/auth.ts")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    expect(screen.queryByText("Interface Blast Radius")).not.toBeInTheDocument();
  });
});
