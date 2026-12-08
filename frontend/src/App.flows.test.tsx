import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import * as api from "./services/api";

vi.mock("./services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./services/api")>();
  return {
    ...actual,
    getHealth: vi.fn().mockResolvedValue({ status: "ok", engine: "MELBA", melba_version: "0.2.0" }),
    postEconomics: vi.fn(),
    analyzeCsv: vi.fn(),
    predict: vi.fn(),
  };
});

const mocked = vi.mocked(api);

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

function uploadCsv(container: HTMLElement, text: string, name = "data.csv") {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [new File([text], name, { type: "text/csv" })] } });
}

const trainedResult: api.RegressionResult = {
  model_id: "model-1",
  dataset: { filename: "data.csv", rows: 12, columns: ["x", "y"], feature_columns: ["x"], target_column: "y", training_rows: 9, testing_rows: 3, missing_values: 0 },
  parameters: {},
  metrics: { mae: 1, mse: 1, rmse: 1, r2: 0.9 },
  predictions: [{ row: 1, actual: 2, predicted: 2.1, residual: -0.1 }],
  training_progress: { loss: [1, 0.5], iterations: 2, converged: true },
  note: "Evaluasi.",
};

beforeEach(() => vi.clearAllMocks());

describe("Kalkulator ekonomi", () => {
  it("tidak crash ketika tab diganti saat perhitungan masih berjalan", async () => {
    let resolve: (value: unknown) => void = () => {};
    mocked.postEconomics.mockImplementation(() => new Promise((res) => { resolve = res; }));
    renderAt("/app/economics");

    fireEvent.click(screen.getByRole("button", { name: /Hitung dengan MELBA/i }));
    fireEvent.click(screen.getByText("Biaya, pendapatan & profit"));
    resolve({ quantity_demanded: 80, quantity_supplied: 50, equilibrium: null, equilibrium_status: "available", curve: { prices: [0, 1], demand: [1, 2], supply: [1, 2] } });

    await waitFor(() => expect(screen.getByText("Menunggu parameter")).toBeInTheDocument());
    expect(screen.queryByText(/kesalahan saat menampilkan/i)).not.toBeInTheDocument();
  });
});

describe("Regression Studio", () => {
  const csv = "produk,x,y\n" + Array.from({ length: 12 }, (_, i) => `Kopi,${i + 1},${(i + 1) * 2}`).join("\n");

  it("menampilkan panduan data dan template CSV", () => {
    renderAt("/app/regression");
    expect(screen.getByText("Data apa yang bisa diunggah?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unduh template CSV/i })).toBeInTheDocument();
  });

  it("menonaktifkan kolom teks sebagai fitur dan target", async () => {
    const { container } = renderAt("/app/regression");
    uploadCsv(container, csv);
    const produk = await screen.findByRole("checkbox", { name: /produk/ });
    expect(produk).toBeDisabled();
    const options = Array.from(container.querySelectorAll("#target-select option")).map((option) => option.textContent);
    expect(options).not.toContain("produk");
  });

  it("memperingatkan dan memblokir pelatihan jika baris terlalu sedikit", async () => {
    const { container } = renderAt("/app/regression");
    uploadCsv(container, "x,y\n1,2\n2,4\n3,6\n4,8\n5,10");
    expect(await screen.findByText(/diperlukan minimal 6 baris/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Latih model/ })).toBeDisabled();
  });

  it("melatih ulang otomatis bila model hilang dari server saat prediksi", async () => {
    mocked.analyzeCsv
      .mockResolvedValueOnce(trainedResult)
      .mockResolvedValueOnce({ ...trainedResult, model_id: "model-2", custom_predictions: [42] });
    mocked.predict.mockRejectedValue(new api.ApiError("Model tidak ditemukan", 404));
    const { container } = renderAt("/app/regression");
    uploadCsv(container, csv);
    fireEvent.click(await screen.findByRole("button", { name: /Latih model/ }));
    await waitFor(() => expect(mocked.analyzeCsv).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByRole("button", { name: /Prediksi dengan MELBA/ }));

    expect(await screen.findByText("42")).toBeInTheDocument();
    expect(mocked.analyzeCsv).toHaveBeenLastCalledWith(expect.any(File), expect.objectContaining({ prediction_rows: "[[0]]" }));
  });
});
