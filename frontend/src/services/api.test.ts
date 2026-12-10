import { afterEach, describe, expect, it, vi } from "vitest";
import { getFormulas } from "./api";

describe("API error messages", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a localized message for FastAPI validation errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ detail: [{ loc: ["body", "quantity"], msg: "Field required" }] }),
      }),
    );

    await expect(getFormulas()).rejects.toMatchObject({
      message: "Data masukan tidak valid pada: kuantitas. Periksa kembali nilai yang dimasukkan.",
      status: 422,
    });
  });

  it("translates known MELBA validation messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          detail: "Demand quantity must be greater than zero to calculate price elasticity.",
        }),
      }),
    );

    await expect(getFormulas()).rejects.toMatchObject({
      message: "Kuantitas permintaan harus lebih besar dari nol untuk menghitung elastisitas harga.",
      status: 422,
    });
  });

  it("shows a localized business-pricing validation message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          detail: [{ loc: ["body"], msg: "Value error, Target margin harus kurang dari 100%." }],
        }),
      }),
    );

    await expect(getFormulas()).rejects.toMatchObject({
      message: "Target margin harus kurang dari 100%.",
      status: 422,
    });
  });
});
