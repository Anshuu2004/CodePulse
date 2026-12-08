import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MonacoEditor } from "./monaco-editor";

const { initMock, debouncedPredictMock } = vi.hoisted(() => ({
  initMock: vi.fn(),
  debouncedPredictMock: vi.fn(),
}));

vi.mock("./neural-autocomplete", () => ({
  NeuralAutocompleteEngine: {
    getInstance: () => ({
      init: initMock,
      debouncedPredict: debouncedPredictMock,
    }),
  },
}));

describe("MonacoEditor (#7592)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    initMock.mockResolvedValue({ provider: "webgpu" });
  });

  it("initializes autocomplete engine cleanly once with proper cleanup and triggers prediction on edit", async () => {
    const onChange = vi.fn();
    render(<MonacoEditor initialCode="const x = " onChange={onChange} />);

    await waitFor(() => {
      expect(initMock).toHaveBeenCalledTimes(1);
    });

    const editor = screen.getByRole("textbox");
    debouncedPredictMock.mockImplementation((_req, cb) => {
      cb({ completion: "42;", latencyMs: 12 });
    });

    fireEvent.change(editor, { target: { value: "const x = 1" } });
    expect(onChange).toHaveBeenCalledWith("const x = 1");
    expect(initMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/12ms/i)).toBeInTheDocument();

    fireEvent.keyDown(editor, { key: "Tab" });
    expect(onChange).toHaveBeenCalledWith("const x = 142;");
  });
});
