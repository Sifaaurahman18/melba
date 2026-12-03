from __future__ import annotations

import math

from app.schemas import BusinessPricingRequest


def _break_even(
    selling_price: float | None,
    variable_cost_per_unit: float,
    fixed_cost_total: float,
    planned_units: int,
) -> dict:
    if selling_price is None:
        return {
            "status": "price_missing",
            "unit_contribution": None,
            "units_exact": None,
            "units_to_sell": None,
            "revenue_exact": None,
            "revenue_to_break_even": None,
            "exceeds_planned_capacity": None,
        }

    contribution = selling_price - variable_cost_per_unit
    if contribution <= 0:
        return {
            "status": "no_positive_contribution",
            "unit_contribution": contribution,
            "units_exact": None,
            "units_to_sell": None,
            "revenue_exact": None,
            "revenue_to_break_even": None,
            "exceeds_planned_capacity": None,
        }

    exact_units = fixed_cost_total / contribution
    units_to_sell = math.ceil(exact_units - 1e-12)
    return {
        "status": "available",
        "unit_contribution": contribution,
        "units_exact": exact_units,
        "units_to_sell": units_to_sell,
        "revenue_exact": exact_units * selling_price,
        "revenue_to_break_even": units_to_sell * selling_price,
        "exceeds_planned_capacity": units_to_sell > planned_units,
    }


def calculate_business_pricing(request: BusinessPricingRequest) -> dict:
    fixed_costs = {
        "rent": request.fixed_rent,
        "labor": request.fixed_labor,
        "utilities": request.fixed_utilities,
        "equipment_depreciation": request.fixed_equipment,
        "other": request.fixed_other,
    }
    variable_costs = {
        "materials": request.variable_materials,
        "production": request.variable_production,
        "labor": request.variable_labor,
        "packaging": request.variable_packaging,
        "shipping": request.variable_shipping,
        "other": request.variable_other,
    }
    fixed_cost_total = sum(fixed_costs.values())
    variable_cost_per_unit = sum(variable_costs.values())
    planned_units = request.planned_production_units
    sales_units = (
        request.target_sales_units
        if request.target_sales_units is not None
        else planned_units
    )
    fixed_cost_per_unit = fixed_cost_total / planned_units
    cost_per_unit = fixed_cost_per_unit + variable_cost_per_unit
    minimum_price = (
        variable_cost_per_unit + fixed_cost_total / sales_units
        if sales_units > 0
        else None
    )

    target_price: float | None = None
    if request.pricing_target is not None:
        if request.pricing_method == "markup":
            target_price = cost_per_unit * (1 + request.pricing_target / 100)
        elif request.pricing_method == "margin":
            target_price = cost_per_unit / (1 - request.pricing_target / 100)
        elif request.pricing_method == "profit_per_unit":
            target_price = cost_per_unit + request.pricing_target
        else:
            target_price = cost_per_unit + request.pricing_target / planned_units

    market_reference: dict | None = None
    if (
        request.acceptable_price_low is not None
        or request.acceptable_price_high is not None
    ):
        prices = [
            price
            for price in (request.acceptable_price_low, request.acceptable_price_high)
            if price is not None
        ]
        reference = sum(prices) / len(prices)
        source = "kisaran harga yang dianggap terjangkau"
    elif request.similar_price_low is not None or request.similar_price_high is not None:
        prices = [
            price
            for price in (request.similar_price_low, request.similar_price_high)
            if price is not None
        ]
        reference = sum(prices) / len(prices)
        source = "kisaran harga produk sejenis yang dimasukkan"
    elif request.competitor_price is not None:
        reference = request.competitor_price
        source = "harga pesaing yang dimasukkan"
    else:
        reference = None
        source = None

    if reference is not None and source is not None:
        market_reference = {
            "price": reference,
            "source": source,
            "below_minimum": (
                reference < minimum_price
                if minimum_price is not None
                else None
            ),
        }

    def projected_profit(
        price: float | None,
        quantity: int,
        unit_variable_cost: float | None = None,
    ) -> float | None:
        if price is None:
            return None
        applied_variable_cost = (
            variable_cost_per_unit
            if unit_variable_cost is None
            else unit_variable_cost
        )
        return (price - applied_variable_cost) * quantity - fixed_cost_total

    target_profit_units: int | None = None
    target_profit_status = "not_requested"
    if request.pricing_method == "total_profit" and request.pricing_target is not None:
        if request.selling_price is None:
            target_profit_status = "selling_price_required"
        elif request.selling_price <= variable_cost_per_unit:
            target_profit_status = "no_positive_contribution"
        else:
            target_profit_status = "available"
            target_profit_units = math.ceil(
                (fixed_cost_total + request.pricing_target)
                / (request.selling_price - variable_cost_per_unit)
                - 1e-12
            )

    scenario_variable_cost = variable_cost_per_unit * (
        1 + (request.scenario_variable_cost_increase_percent or 0) / 100
    )
    scenario_price = request.selling_price
    if (
        scenario_price is not None
        and request.scenario_selling_price_change_percent is not None
    ):
        scenario_price *= 1 + request.scenario_selling_price_change_percent / 100
    scenario_active = (
        request.scenario_variable_cost_increase_percent is not None
        or request.scenario_selling_price_change_percent is not None
    )
    scenario_cost_per_unit = fixed_cost_per_unit + scenario_variable_cost

    quantity_step = max(1, math.ceil(planned_units / 40))
    quantities = list(range(0, planned_units + 1, quantity_step))
    if quantities[-1] != planned_units:
        quantities.append(planned_units)
    curve = [
        {
            "quantity": quantity,
            "profit": projected_profit(request.selling_price, quantity),
            "scenario_profit": (
                projected_profit(scenario_price, quantity, scenario_variable_cost)
                if scenario_active
                else None
            ),
        }
        for quantity in quantities
    ]

    price_options: list[dict] = []

    def add_price_option(name: str, price: float | None) -> None:
        if price is not None:
            price_options.append(
                {
                    "name": name,
                    "price": price,
                    "unit_profit_at_planned_capacity": price - cost_per_unit,
                    "projected_profit": projected_profit(price, sales_units),
                    "below_minimum": (
                        price < minimum_price if minimum_price is not None else False
                    ),
                }
            )

    add_price_option("Harga impas pada target penjualan", minimum_price)
    add_price_option("Harga sesuai target", target_price)
    add_price_option("Acuan pasar dari input", reference)

    scenario_bep = _break_even(
        scenario_price,
        scenario_variable_cost,
        fixed_cost_total,
        planned_units,
    )
    return {
        "product_name": request.product_name.strip(),
        "target_market": request.target_market.strip() if request.target_market else None,
        "fixed_costs": fixed_costs,
        "fixed_cost_total": fixed_cost_total,
        "variable_costs_per_unit": variable_costs,
        "variable_cost_per_unit": variable_cost_per_unit,
        "variable_cost_total_at_planned_production": (
            variable_cost_per_unit * planned_units
        ),
        "variable_cost_total_at_target_sales": variable_cost_per_unit * sales_units,
        "planned_production_units": planned_units,
        "target_sales_units": sales_units,
        "fixed_cost_per_unit": fixed_cost_per_unit,
        "cost_per_unit": cost_per_unit,
        "minimum_price": minimum_price,
        "pricing_goal": {
            "method": request.pricing_method,
            "target": request.pricing_target,
            "suggested_price": target_price,
        },
        "market_reference": market_reference,
        "price_options": price_options,
        "break_even": _break_even(
            request.selling_price,
            variable_cost_per_unit,
            fixed_cost_total,
            planned_units,
        ),
        "target_profit": {
            "status": target_profit_status,
            "units_to_sell": target_profit_units,
            "exceeds_planned_capacity": (
                target_profit_units > planned_units
                if target_profit_units is not None
                else None
            ),
        },
        "projection": {
            "selling_price": request.selling_price,
            "sales_units": sales_units,
            "revenue": (
                request.selling_price * sales_units
                if request.selling_price is not None
                else None
            ),
            "total_cost": (
                fixed_cost_total + variable_cost_per_unit * sales_units
                if request.selling_price is not None
                else None
            ),
            "profit": projected_profit(request.selling_price, sales_units),
            "margin_percent": (
                projected_profit(request.selling_price, sales_units)
                / (request.selling_price * sales_units)
                * 100
                if request.selling_price is not None
                and request.selling_price > 0
                and sales_units > 0
                else None
            ),
        },
        "scenario": {
            "active": scenario_active,
            "variable_cost_increase_percent": request.scenario_variable_cost_increase_percent,
            "selling_price_change_percent": request.scenario_selling_price_change_percent,
            "variable_cost_per_unit": scenario_variable_cost,
            "selling_price": scenario_price,
            "cost_per_unit": scenario_cost_per_unit,
            "projected_profit": projected_profit(
                scenario_price,
                sales_units,
                scenario_variable_cost,
            )
            if scenario_active
            else None,
            "break_even": scenario_bep,
        },
        "curve": curve,
    }
