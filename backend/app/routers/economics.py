from __future__ import annotations

from fastapi import APIRouter, HTTPException
from melba.economics import (
    CostFunction,
    DemandFunction,
    Elasticity,
    PolynomialFunction,
    ProfitFunction,
    RevenueFunction,
    SupplyFunction,
    marginal_cost,
    marginal_profit,
    marginal_revenue,
    optimize_profit,
)
import numpy as np

from app.schemas import (
    CostRevenueProfitRequest,
    BusinessPricingRequest,
    DemandSupplyRequest,
    ElasticityRequest,
    MarginalRequest,
    OptimizationRequest,
)
from app.services.business_pricing import calculate_business_pricing

router = APIRouter(prefix="/api/economics", tags=["Economic mathematics"])


def _float(value: object) -> float:
    return float(value)


@router.post("/business-pricing")
def business_pricing(request: BusinessPricingRequest) -> dict:
    return calculate_business_pricing(request)


@router.post("/demand-supply")
def demand_supply(request: DemandSupplyRequest) -> dict:
    demand = DemandFunction(a=request.a, b=request.b)
    supply = SupplyFunction(c=request.c, d=request.d)
    quantity_demanded = _float(demand.calculate(request.price))
    quantity_supplied = _float(supply.calculate(request.price))

    denominator = request.b + request.d
    equilibrium: dict | None = None
    equilibrium_status = "no_nonnegative_equilibrium"
    if denominator > 0:
        price_star = (request.a - request.c) / denominator
        quantity_star = _float(demand.calculate(price_star)) if price_star >= 0 else -1
        if price_star >= 0 and quantity_star >= 0:
            equilibrium = {"price": price_star, "quantity": quantity_star}
            equilibrium_status = "available"
    elif request.a == request.c:
        equilibrium_status = "coincident_curves"

    price_limit = max(request.price * 1.5, request.a / request.b if request.b else 0, 1)
    prices = np.linspace(0, price_limit, 41)
    return {
        "input": request.model_dump(),
        "quantity_demanded": quantity_demanded,
        "quantity_supplied": _float(supply.calculate(request.price)),
        "equilibrium": equilibrium,
        "equilibrium_status": equilibrium_status,
        "curve": {
            "prices": prices.tolist(),
            "demand": np.asarray(demand.calculate(prices), dtype=float).tolist(),
            "supply": np.asarray(supply.calculate(prices), dtype=float).tolist(),
        },
        "notes": (
            ["Kuantitas negatif berada di luar rentang ekonomi yang bermakna; nilai linear tidak dipotong."]
            if quantity_demanded < 0
            else []
        ),
    }


@router.post("/cost-revenue-profit")
def cost_revenue_profit(request: CostRevenueProfitRequest) -> dict:
    cost_function = CostFunction(
        fixed_cost=request.fixed_cost,
        variable_cost=request.variable_cost,
    )
    revenue_function = RevenueFunction()
    total_cost = _float(cost_function.calculate(request.quantity))
    total_variable_cost = request.variable_cost * request.quantity
    total_revenue = _float(
        revenue_function.calculate(request.price, request.quantity)
    )
    profit = _float(ProfitFunction().calculate(total_revenue, total_cost))
    quantities = np.linspace(0, max(request.quantity * 1.25, 1), 41)
    costs = np.asarray(cost_function.calculate(quantities), dtype=float)
    revenues = np.asarray(
        revenue_function.calculate(request.price, quantities), dtype=float
    )
    return {
        "input": request.model_dump(),
        "fixed_cost": request.fixed_cost,
        "variable_cost_total": total_variable_cost,
        "total_cost": total_cost,
        "total_revenue": total_revenue,
        "profit": profit,
        "status": "profit" if profit > 0 else "break_even" if profit == 0 else "loss",
        "curve": {
            "quantities": quantities.tolist(),
            "cost": costs.tolist(),
            "revenue": revenues.tolist(),
        },
    }


@router.post("/marginal")
def marginal(request: MarginalRequest) -> dict:
    function = PolynomialFunction(request.coefficients)
    if request.function == "cost":
        marginal_value = marginal_cost(function, request.quantity)
        name = "Marginal Cost"
    elif request.function == "revenue":
        marginal_value = marginal_revenue(function, request.quantity)
        name = "Marginal Revenue"
    else:
        marginal_value = marginal_profit(function, request.quantity)
        name = "Marginal Profit"
    derivative = function.derivative()
    upper_quantity = max(request.quantity * 1.5, request.quantity + 10, 1)
    quantities = np.linspace(0, upper_quantity, 61)
    return {
        "function": request.function,
        "coefficients": list(function.coefficients),
        "degree": function.degree,
        "quantity": request.quantity,
        "function_value": _float(function.calculate(request.quantity)),
        "derivative_coefficients": list(derivative.coefficients),
        "derivative_at_quantity": _float(marginal_value),
        "second_derivative_at_quantity": _float(
            function.derivative_at(request.quantity, order=2)
        ),
        "marginal_name": name,
        "interpretation": f"{name} pada Q={request.quantity:g} adalah {_float(marginal_value):g} per unit tambahan.",
        "price_note": (
            "Fungsi pendapatan di sini sudah ditulis terhadap jumlah produksi (Q), jadi tidak memerlukan harga terpisah."
            if request.function == "revenue"
            else None
        ),
        "curve": {
            "quantities": quantities.tolist(),
            "function": np.asarray(
                function.calculate(quantities), dtype=float
            ).tolist(),
            "marginal": np.asarray(
                derivative.calculate(quantities), dtype=float
            ).tolist(),
        },
    }


@router.post("/optimization")
def optimization(request: OptimizationRequest) -> dict:
    function = PolynomialFunction(request.coefficients)
    result = optimize_profit(
        function,
        bounds=(request.minimum_quantity, request.maximum_quantity),
    )
    candidates = [
        {
            "quantity": quantity,
            "profit": _float(function.calculate(quantity)),
            "kind": "boundary",
        }
        for quantity in dict.fromkeys(
            (request.minimum_quantity, request.maximum_quantity)
        )
    ]
    candidates.extend(
        {
            "quantity": point.quantity,
            "profit": point.profit,
            "kind": point.classification,
        }
        for point in result.critical_points
    )
    quantities = np.linspace(
        request.minimum_quantity,
        request.maximum_quantity,
        81 if request.maximum_quantity > request.minimum_quantity else 1,
    )
    return {
        "bounds": list(result.bounds),
        "maximum_profit": result.maximum_profit,
        "optimal_quantities": list(result.optimal_quantities),
        "critical_points": [
            {
                "quantity": point.quantity,
                "profit": point.profit,
                "second_derivative": point.second_derivative,
                "classification": point.classification,
            }
            for point in result.critical_points
        ],
        "candidates": candidates,
        "flat_objective": result.flat_objective,
        "curve": {
            "quantities": quantities.tolist(),
            "profit": np.asarray(function.calculate(quantities), dtype=float).tolist(),
        },
    }


@router.post("/elasticity")
def elasticity(request: ElasticityRequest) -> dict:
    demand = DemandFunction(a=request.a, b=request.b)
    try:
        result = Elasticity.price_demand(demand, request.price)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    quantity = _float(result.quantity)
    category = str(result.category)
    return {
        "price": request.price,
        "quantity": quantity,
        "derivative": _float(result.derivative),
        "elasticity": _float(result.elasticity),
        "magnitude": abs(_float(result.elasticity)),
        "category": category,
        "interpretation": str(result.interpretation),
        "formula": "E = (dQ/dP) × (P/Q)",
    }
