import { describe, expect, it, vi } from "vitest";

const custom = vi.fn();
const dismiss = vi.fn();
vi.mock("react-hot-toast", () => ({
  default: { custom: (...args) => custom(...args), dismiss: (...a) => dismiss(...a) },
}));

const { withProgressToast } = await import("./progressToast.js");

describe("withProgressToast", () => {
  it("ignores progress reported after the task has settled", async () => {
    // Promise.all rejects on the first failure while its other promises keep running and reporting.
    let reportLate;
    const task = (report) => {
      reportLate = report;
      return Promise.reject(new Error("Project is missing images/x.png"));
    };

    await expect(withProgressToast("load", task)).rejects.toThrow("missing");

    custom.mockClear();
    reportLate({ current: 32, total: 52, message: "Loading images..." });
    expect(custom).not.toHaveBeenCalled();
  });

  it("still shows progress while the task is running", async () => {
    await withProgressToast("load", async (report) => {
      report({ current: 1, total: 2, message: "Loading images..." });
    });
    expect(custom).toHaveBeenCalled();
    expect(dismiss).toHaveBeenCalledWith("load");
  });
});
