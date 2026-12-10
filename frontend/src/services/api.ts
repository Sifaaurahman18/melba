// Without VITE_API_URL, use port 8000 on the same host that served the page, so
// the app also works when opened from another device on the local network.
const API_URL =
  import.meta.env.VITE_API_URL ??
  (typeof window !== "undefined" && window.location.hostname
    ? `${window.location.protocol === "https:" ? "https:" : "http:"}//${window.location.hostname}:8000`
    : "http://127.0.0.1:8000");

export interface Formula {
  id: string;
  name: string;
  category: string;
  formula: string;
  definition: string;
  symbols: string[];
  example: string;
  application: string;
}

export type MelbaSolver = "gd" | "sgd" | "adam";

/** A fitted model in MELBA's JSON save format (`MELBA.save` / `MELBA.load`). */
export type MelbaModelDocument = {
  format: "melba-model";
  format_version: number;
  melba_version: string;
  params: Record<string, unknown>;
  state: Record<string, unknown>;
};

export type RegressionMetrics = Record<"mae" | "mse" | "rmse" | "r2", number>;

export interface RegressionResult {
  model: MelbaModelDocument;
  melba_version: string;
  dataset: {
    filename: string;
    rows: number;
    columns: string[];
    feature_columns: string[];
    target_column: string;
    training_rows: number;
    testing_rows: number;
    missing_values: number;
  };
  parameters: Record<string, number | boolean | string>;
  metrics: RegressionMetrics;
  predictions: { row: number; actual: number; predicted: number; residual: number }[];
  training_progress: {
    loss: number[];
    validation_loss: number[];
    epochs_recorded: number;
    iterations: number;
    converged: boolean;
    best_iteration: number | null;
    stopped_early: boolean;
  };
  interpretation: {
    feature_importances: { feature: string; importance: number }[];
    terms: { term: string; coefficient: number }[];
    term_count: number;
  };
  cross_validation: {
    folds: number;
    mean: RegressionMetrics;
    std: RegressionMetrics;
    fold_r2: number[];
    train_r2_mean: number;
  } | null;
  note: string;
}

export interface BusinessPricingResult {
  product_name: string;
  target_market: string | null;
  fixed_costs: Record<string, number>;
  fixed_cost_total: number;
  variable_costs_per_unit: Record<string, number>;
  variable_cost_per_unit: number;
  variable_cost_total_at_planned_production: number;
  variable_cost_total_at_target_sales: number;
  planned_production_units: number;
  target_sales_units: number;
  fixed_cost_per_unit: number;
  cost_per_unit: number;
  minimum_price: number | null;
  pricing_goal: {
    method: "markup" | "margin" | "profit_per_unit" | "total_profit";
    target: number | null;
    suggested_price: number | null;
  };
  market_reference: {
    price: number;
    source: string;
    below_minimum: boolean | null;
  } | null;
  price_options: {
    name: string;
    price: number;
    unit_profit_at_planned_capacity: number;
    projected_profit: number | null;
    below_minimum: boolean;
  }[];
  break_even: {
    status: "price_missing" | "no_positive_contribution" | "available";
    unit_contribution: number | null;
    units_exact: number | null;
    units_to_sell: number | null;
    revenue_exact: number | null;
    revenue_to_break_even: number | null;
    exceeds_planned_capacity: boolean | null;
  };
  target_profit: {
    status: "not_requested" | "selling_price_required" | "no_positive_contribution" | "available";
    units_to_sell: number | null;
    exceeds_planned_capacity: boolean | null;
  };
  projection: {
    selling_price: number | null;
    sales_units: number;
    revenue: number | null;
    total_cost: number | null;
    profit: number | null;
    margin_percent: number | null;
  };
  scenario: {
    active: boolean;
    variable_cost_increase_percent: number | null;
    selling_price_change_percent: number | null;
    variable_cost_per_unit: number;
    selling_price: number | null;
    cost_per_unit: number;
    projected_profit: number | null;
    break_even: BusinessPricingResult["break_even"];
  };
  curve: {
    quantity: number;
    profit: number | null;
    scenario_profit: number | null;
  }[];
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const detailTranslations: Record<string, string> = {
  "Demand quantity must be greater than zero to calculate price elasticity.":
    "Kuantitas permintaan harus lebih besar dari nol untuk menghitung elastisitas harga.",
  "maximum_quantity must be at least minimum_quantity.":
    "Produksi maksimum harus sama dengan atau lebih besar dari produksi minimum.",
};

function apiErrorMessage(body: unknown, status: number): string {
  const detail =
    typeof body === "object" && body !== null && "detail" in body
      ? body.detail
      : undefined;

  if (Array.isArray(detail)) {
    const customMessage = detail
      .flatMap((item) =>
        typeof item === "object" && item !== null && "msg" in item && typeof item.msg === "string"
          ? [item.msg]
          : [],
      )
      .find((message) => message.startsWith("Value error, "));
    if (customMessage) {
      const message = customMessage.replace("Value error, ", "");
      return detailTranslations[message] ?? message;
    }
    const fields = [
      ...new Set(
        detail.flatMap((item) => {
          if (typeof item !== "object" || item === null || !("loc" in item) || !Array.isArray(item.loc)) {
            return [];
          }
          return item.loc.filter(
            (part: unknown): part is string =>
              typeof part === "string" && !["body", "query", "path"].includes(part),
          );
        }),
      ),
    ];
    const fieldLabels: Record<string, string> = {
      product_name: "nama produk",
      target_market: "target pasar",
      fixed_rent: "biaya sewa",
      fixed_labor: "gaji tetap",
      fixed_utilities: "biaya utilitas",
      fixed_equipment: "penyusutan peralatan",
      fixed_other: "biaya tetap lainnya",
      variable_materials: "bahan baku per unit",
      variable_production: "biaya produksi per unit",
      variable_labor: "upah borongan per unit",
      variable_packaging: "kemasan per unit",
      variable_shipping: "pengiriman per unit",
      variable_other: "biaya variabel lainnya",
      planned_production_units: "rencana produksi",
      target_sales_units: "target penjualan",
      selling_price: "harga jual",
      pricing_method: "metode target harga",
      pricing_target: "nilai target harga",
      similar_price_low: "harga produk sejenis terendah",
      similar_price_high: "harga produk sejenis tertinggi",
      acceptable_price_low: "harga terjangkau terendah",
      acceptable_price_high: "harga terjangkau tertinggi",
      competitor_price: "harga pesaing",
      scenario_variable_cost_increase_percent: "perubahan biaya variabel",
      scenario_selling_price_change_percent: "perubahan harga jual",
      a: "intersep permintaan (a)",
      b: "koefisien permintaan (b)",
      c: "intersep penawaran (c)",
      d: "koefisien penawaran (d)",
      price: "harga",
      fixed_cost: "biaya tetap",
      variable_cost: "biaya variabel per unit",
      quantity: "kuantitas",
      coefficients: "koefisien polinomial",
      minimum_quantity: "produksi minimum",
      maximum_quantity: "produksi maksimum",
    };
    const fieldContext = fields.length
      ? ` pada: ${fields.map((field) => fieldLabels[field] ?? field).join(", ")}`
      : "";
    return `Data masukan tidak valid${fieldContext}. Periksa kembali nilai yang dimasukkan.`;
  }
  if (typeof detail === "string") {
    return detailTranslations[detail] ?? detail;
  }
  return `Permintaan gagal (${status}).`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, init);
  } catch (error) {
    if (error instanceof Error) {
      throw new ApiError(`Backend tidak dapat dihubungi di ${API_URL}. Pastikan API aktif; server yang baru bangun dari mode tidur bisa butuh sekitar satu menit.`, 0);
    }
    throw new ApiError(`Backend tidak dapat dihubungi di ${API_URL}.`, 0);
  }
  const body: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(apiErrorMessage(body, response.status), response.status);
  }
  return body as T;
}

export function getHealth() {
  return request<{ status: string; engine: string; melba_version: string }>("/api/health");
}

export function getFormulas() {
  return request<Formula[]>("/api/formulas");
}

export function analyzeCsv(file: File, fields: Record<string, string | number | boolean>) {
  const data = new FormData();
  data.append("file", file);
  Object.entries(fields).forEach(([key, value]) => data.append(key, String(value)));
  return request<RegressionResult>("/api/regression/analyze", { method: "POST", body: data });
}

export function predict(model: MelbaModelDocument, rows: number[][]) {
  return request<{ predictions: number[]; feature_columns: string[] }>("/api/regression/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, rows }),
  });
}

/** MELBA's bundled 1,000-row synthetic business sales table, as CSV text. */
export async function getSampleDataset(): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/regression/sample-dataset`);
  } catch {
    throw new ApiError(`Backend tidak dapat dihubungi di ${API_URL}.`, 0);
  }
  if (!response.ok) throw new ApiError(`Dataset contoh gagal dimuat (${response.status}).`, response.status);
  return response.text();
}

export function postEconomics<T>(endpoint: string, payload: object) {
  return request<T>(`/api/economics/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
