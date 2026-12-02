import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { CustomQueryConsole } from "./custom-query-console";

const { executeQueryMock, exportToCsvMock } = vi.hoisted(() => ({
  executeQueryMock: vi.fn(),
  exportToCsvMock: vi.fn(() => "hour_of_day,commit_count\n12,10"),
}));

vi.mock("./duckdb-wasm.service", () => ({
  DuckDbWasmService: {
    getInstance: () => ({
      executeQuery: executeQueryMock,
      exportToCsv: exportToCsvMock,
    }),
  },
}));

describe("CustomQueryConsole", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    executeQueryMock.mockResolvedValue({
      columns: [
        { name: "hour_of_day", type: "NUMBER" },
        { name: "commit_count", type: "NUMBER" },
      ],
      rows: [{ hour_of_day: 12, commit_count: 10 }],
      totalRows: 1,
      executionTimeMs: 4,
      bytesProcessed: 512,
    });
  });

  it("executes the initial preset query once on mount without re-running on input edits", async () => {
    render(<CustomQueryConsole />);

    await waitFor(() => {
      expect(screen.getByText(/4ms across 1 rows/i)).toBeInTheDocument();
    });
    expect(executeQueryMock).toHaveBeenCalledTimes(1);

    const editor = screen.getByPlaceholderText(/Enter analytical SQL query/i);
    fireEvent.change(editor, { target: { value: "SELECT 1;" } });
    expect(executeQueryMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Execute Query/i }));
    await waitFor(() => {
      expect(executeQueryMock).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Execute Query/i })).toBeEnabled();
    });
    expect(executeQueryMock).toHaveBeenLastCalledWith("SELECT 1;");
  });
});
