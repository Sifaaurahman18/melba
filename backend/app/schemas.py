from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PredictionRequest(StrictModel):
    """Rows to predict with a model in MELBA's JSON save format (from /analyze)."""

    model: dict[str, Any]
    rows: list[list[float]] = Field(min_length=1, max_length=500)


class DemandSupplyRequest(StrictModel):
    a: float = Field(ge=0, allow_inf_nan=False)
    b: float = Field(ge=0, allow_inf_nan=False)
    c: float = Field(ge=0, allow_inf_nan=False)
    d: float = Field(ge=0, allow_inf_nan=False)
    price: float = Field(ge=0, allow_inf_nan=False)


class CostRevenueProfitRequest(StrictModel):
    fixed_cost: float = Field(ge=0, allow_inf_nan=False)
    variable_cost: float = Field(ge=0, allow_inf_nan=False)
    price: float = Field(ge=0, allow_inf_nan=False)
    quantity: float = Field(ge=0, allow_inf_nan=False)


class MarginalRequest(StrictModel):
    function: Literal["cost", "revenue", "profit"]
    coefficients: list[float] = Field(min_length=1, max_length=8)
    quantity: float = Field(ge=0, allow_inf_nan=False)
    price: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class OptimizationRequest(StrictModel):
    coefficients: list[float] = Field(min_length=1, max_length=8)
    minimum_quantity: float = Field(ge=0, allow_inf_nan=False)
    maximum_quantity: float = Field(ge=0, allow_inf_nan=False)

    @field_validator("maximum_quantity")
    @classmethod
    def maximum_must_cover_minimum(cls, value: float, info) -> float:
        minimum = info.data.get("minimum_quantity")
        if minimum is not None and value < minimum:
            raise ValueError("maximum_quantity must be at least minimum_quantity.")
        return value


class ElasticityRequest(StrictModel):
    a: float = Field(ge=0, allow_inf_nan=False)
    b: float = Field(ge=0, allow_inf_nan=False)
    price: float = Field(ge=0, allow_inf_nan=False)


class BusinessPricingRequest(StrictModel):
    product_name: str = Field(min_length=1, max_length=120)
    target_market: str | None = Field(default=None, max_length=120)
    fixed_rent: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    fixed_labor: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    fixed_utilities: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    fixed_equipment: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    fixed_other: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    variable_materials: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    variable_production: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    variable_labor: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    variable_packaging: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    variable_shipping: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    variable_other: float = Field(default=0, ge=0, le=1e15, allow_inf_nan=False)
    planned_production_units: int = Field(ge=1, le=1_000_000)
    target_sales_units: int | None = Field(default=None, ge=0, le=1_000_000)
    selling_price: float | None = Field(default=None, ge=0, le=1e15, allow_inf_nan=False)
    pricing_method: Literal["markup", "margin", "profit_per_unit", "total_profit"] = "markup"
    pricing_target: float | None = Field(default=None, ge=0, le=1e21, allow_inf_nan=False)
    similar_price_low: float | None = Field(default=None, ge=0, le=1e15, allow_inf_nan=False)
    similar_price_high: float | None = Field(default=None, ge=0, le=1e15, allow_inf_nan=False)
    acceptable_price_low: float | None = Field(default=None, ge=0, le=1e15, allow_inf_nan=False)
    acceptable_price_high: float | None = Field(default=None, ge=0, le=1e15, allow_inf_nan=False)
    competitor_price: float | None = Field(default=None, ge=0, le=1e15, allow_inf_nan=False)
    scenario_variable_cost_increase_percent: float | None = Field(
        default=None, ge=0, le=1000, allow_inf_nan=False
    )
    scenario_selling_price_change_percent: float | None = Field(
        default=None, ge=-99, le=1000, allow_inf_nan=False
    )

    @model_validator(mode="after")
    def validate_ranges_and_margin(self) -> BusinessPricingRequest:
        if not self.product_name.strip():
            raise ValueError("Nama produk tidak boleh kosong.")
        if self.target_market is not None and not self.target_market.strip():
            raise ValueError("Target pasar tidak boleh hanya berisi spasi.")
        for low_name, high_name in (
            ("similar_price_low", "similar_price_high"),
            ("acceptable_price_low", "acceptable_price_high"),
        ):
            low = getattr(self, low_name)
            high = getattr(self, high_name)
            if low is not None and high is not None and high < low:
                label = "harga produk sejenis" if low_name == "similar_price_low" else "harga terjangkau"
                raise ValueError(f"Batas atas {label} tidak boleh lebih rendah daripada batas bawah.")
        if (
            self.pricing_method == "margin"
            and self.pricing_target is not None
            and self.pricing_target >= 100
        ):
            raise ValueError("Target margin harus kurang dari 100%.")
        return self
