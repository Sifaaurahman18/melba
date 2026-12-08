from fastapi.testclient import TestClient

from app.main import app, get_allowed_origins


client = TestClient(app)


def test_cors_includes_configured_deployment_origins(monkeypatch):
    monkeypatch.setenv(
        "MELBA_CORS_ORIGINS",
        "https://melba.example, https://preview.example, http://localhost:5173",
    )

    origins = get_allowed_origins()

    assert "https://melba.example" in origins
    assert "https://preview.example" in origins
    assert origins.count("http://localhost:5173") == 1


def test_health_uses_installed_melba_engine():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["melba_version"] == "0.2.0"


def test_cost_revenue_profit_uses_example_values():
    response = client.post(
        "/api/economics/cost-revenue-profit",
        json={
            "fixed_cost": 2_000_000,
            "variable_cost": 20_000,
            "price": 50_000,
            "quantity": 100,
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["total_cost"] == 4_000_000
    assert result["total_revenue"] == 5_000_000
    assert result["profit"] == 1_000_000


def test_business_pricing_calculates_unit_cost_and_break_even_units():
    response = client.post(
        "/api/economics/business-pricing",
        json={
            "product_name": "Kue",
            "fixed_rent": 2_000,
            "fixed_labor": 0,
            "fixed_utilities": 0,
            "fixed_other": 0,
            "variable_materials": 20,
            "variable_labor": 0,
            "variable_packaging": 0,
            "variable_shipping": 0,
            "variable_other": 0,
            "planned_production_units": 100,
            "selling_price": 100,
        },
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["cost_per_unit"] == 40
    assert result["break_even"]["unit_contribution"] == 80
    assert result["break_even"]["units_exact"] == 25
    assert result["break_even"]["units_to_sell"] == 25
    assert result["break_even"]["revenue_to_break_even"] == 2_500
    assert result["projection"]["profit"] == 6_000


def test_business_pricing_uses_target_sales_for_break_even_price():
    response = client.post(
        "/api/economics/business-pricing",
        json={
            "product_name": "Roti",
            "fixed_rent": 2_000,
            "fixed_labor": 0,
            "fixed_utilities": 0,
            "fixed_other": 0,
            "variable_materials": 20,
            "variable_labor": 0,
            "variable_packaging": 0,
            "variable_shipping": 0,
            "variable_other": 0,
            "planned_production_units": 100,
            "target_sales_units": 50,
        },
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["cost_per_unit"] == 40
    assert result["minimum_price"] == 60
    assert result["price_options"][0]["price"] == 60
    assert result["price_options"][0]["projected_profit"] == 0


def test_business_pricing_allows_omitted_costs_and_includes_equipment_depreciation():
    response = client.post(
        "/api/economics/business-pricing",
        json={
            "product_name": "Minuman",
            "target_market": "Mahasiswa",
            "fixed_equipment": 500,
            "variable_materials": 2_000,
            "planned_production_units": 10,
        },
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["target_market"] == "Mahasiswa"
    assert result["fixed_cost_total"] == 500
    assert result["variable_cost_per_unit"] == 2_000
    assert result["variable_cost_total_at_planned_production"] == 20_000
    assert result["minimum_price"] == 2_050
    assert result["break_even"]["status"] == "price_missing"


def test_business_pricing_distinguishes_markup_from_margin():
    payload = {
        "product_name": "Minuman",
        "fixed_rent": 1_000,
        "fixed_labor": 0,
        "fixed_utilities": 0,
        "fixed_other": 0,
        "variable_materials": 20,
        "variable_labor": 0,
        "variable_packaging": 0,
        "variable_shipping": 0,
        "variable_other": 0,
        "planned_production_units": 100,
        "pricing_target": 25,
    }
    markup = client.post(
        "/api/economics/business-pricing",
        json={**payload, "pricing_method": "markup"},
    )
    margin = client.post(
        "/api/economics/business-pricing",
        json={**payload, "pricing_method": "margin"},
    )
    assert markup.status_code == margin.status_code == 200
    assert markup.json()["pricing_goal"]["suggested_price"] == 37.5
    assert margin.json()["pricing_goal"]["suggested_price"] == 40
    total_profit = client.post(
        "/api/economics/business-pricing",
        json={
            **payload,
            "pricing_method": "total_profit",
            "pricing_target": 2_000,
            "selling_price": 100,
        },
    )
    assert total_profit.status_code == 200
    assert total_profit.json()["pricing_goal"]["suggested_price"] == 50
    assert total_profit.json()["target_profit"]["units_to_sell"] == 38
    invalid_margin = client.post(
        "/api/economics/business-pricing",
        json={**payload, "pricing_method": "margin", "pricing_target": 100},
    )
    assert invalid_margin.status_code == 422
    assert invalid_margin.json()["detail"][0]["msg"].endswith(
        "Target margin harus kurang dari 100%."
    )


def test_business_pricing_flags_unviable_price_and_uses_only_entered_market_data():
    response = client.post(
        "/api/economics/business-pricing",
        json={
            "product_name": "Roti",
            "fixed_rent": 1_000,
            "fixed_labor": 0,
            "fixed_utilities": 0,
            "fixed_other": 0,
            "variable_materials": 30,
            "variable_labor": 0,
            "variable_packaging": 0,
            "variable_shipping": 0,
            "variable_other": 0,
            "planned_production_units": 20,
            "selling_price": 25,
            "acceptable_price_low": 20,
            "acceptable_price_high": 30,
            "scenario_variable_cost_increase_percent": 10,
            "scenario_selling_price_change_percent": 0,
        },
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["break_even"]["status"] == "no_positive_contribution"
    assert result["market_reference"] == {
        "price": 25,
        "source": "kisaran harga yang dianggap terjangkau",
        "below_minimum": True,
    }
    assert result["scenario"]["selling_price"] == 25
    assert result["scenario"]["variable_cost_per_unit"] == 33
    assert result["scenario"]["break_even"]["status"] == "no_positive_contribution"
    assert result["scenario"]["projected_profit"] == -1_160


def test_optimization_compares_stationary_points_and_bounds():
    response = client.post(
        "/api/economics/optimization",
        json={
            "coefficients": [-100, 40, -3],
            "minimum_quantity": 0,
            "maximum_quantity": 20,
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert abs(result["optimal_quantities"][0] - 40 / 6) < 1e-6
    assert abs(result["maximum_profit"] - 100 / 3) < 1e-6
    assert len(result["candidates"]) >= 3


def test_elasticity_zero_quantity_is_a_validation_error():
    response = client.post(
        "/api/economics/elasticity",
        json={"a": 100, "b": 5, "price": 20},
    )
    assert response.status_code == 422
    assert "greater than zero" in response.json()["detail"]


def test_regression_uses_held_out_rows_and_returns_predictable_model():
    csv = (
        "budget,sales\n"
        "0,10\n10,20\n20,30\n30,40\n40,50\n"
        "50,60\n60,70\n70,80\n80,90\n90,100\n"
    )
    response = client.post(
        "/api/regression/analyze",
        files={"file": ("sample.csv", csv, "text/csv")},
        data={
            "x_columns": '["budget"]',
            "y_column": "sales",
            "train_ratio": "0.8",
            "epochs": "300",
            "quadratic_terms": "false",
        },
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["dataset"]["training_rows"] == 8
    assert result["dataset"]["testing_rows"] == 2
    assert set(result["metrics"]) == {"mae", "mse", "rmse", "r2"}
    prediction = client.post(
        "/api/regression/predict",
        json={"model_id": result["model_id"], "rows": [[45]]},
    )
    assert prediction.status_code == 200
    assert len(prediction.json()["predictions"]) == 1


def test_invalid_csv_missing_feature_is_rejected():
    response = client.post(
        "/api/regression/analyze",
        files={"file": ("sample.csv", "budget,sales\n1,\n2,3\n", "text/csv")},
        data={"x_columns": '["budget"]', "y_column": "sales"},
    )
    assert response.status_code == 422
    assert "nilai kosong" in response.json()["detail"]


def _analyze(csv_text: str, **fields):
    data = {"x_columns": '["x"]', "y_column": "y", **fields}
    return client.post(
        "/api/regression/analyze",
        files={"file": ("data.csv", csv_text, "text/csv")},
        data=data,
    )


def _rows(count: int, separator: str = ",") -> str:
    lines = [f"x{separator}y"] + [f"{i}{separator}{i * 2}" for i in range(1, count + 1)]
    return "\n".join(lines) + "\n"


def test_minimum_rows_message_matches_actual_split():
    from app.routers.regression import minimum_rows_for_split

    assert minimum_rows_for_split(0.8) == 6
    assert minimum_rows_for_split(0.75) == 5
    assert minimum_rows_for_split(0.7) == 4
    response = _analyze(_rows(5))
    assert response.status_code == 422
    assert "minimal 6 baris" in response.json()["detail"]
    assert _analyze(_rows(6)).status_code == 200


def test_semicolon_csv_with_decimal_comma_is_accepted():
    csv_text = "x;y\n" + "".join(f"{i},5;{i * 2},0\n" for i in range(1, 13))
    response = _analyze(csv_text)
    assert response.status_code == 200, response.text
    assert response.json()["dataset"]["columns"] == ["x", "y"]


def test_duplicate_header_names_are_rejected():
    csv_text = "x,x,y\n" + "".join(f"{i},{i},{i}\n" for i in range(1, 13))
    response = _analyze(csv_text)
    assert response.status_code == 422
    assert response.json()["detail"] == "Nama kolom CSV harus unik."


def test_blank_cells_in_unselected_text_column_are_allowed():
    csv_text = "produk,x,y\n" + "".join(
        f"{'' if i % 3 else 'Kopi'},{i},{i * 2}\n" for i in range(1, 13)
    )
    assert _analyze(csv_text).status_code == 200


def test_analyze_can_return_predictions_without_server_state():
    first = _analyze(_rows(12), prediction_rows="[[20]]").json()
    second = _analyze(_rows(12), prediction_rows="[[20]]").json()
    assert first["custom_predictions"] == second["custom_predictions"]
    assert len(first["custom_predictions"]) == 1
    assert _analyze(_rows(12), prediction_rows="[[1, 2]]").status_code == 422


def test_stored_models_are_capped():
    from app.routers import regression

    for _ in range(regression.MAX_STORED_MODELS + 5):
        assert _analyze(_rows(8), epochs="5").status_code == 200
    assert len(regression._models) == regression.MAX_STORED_MODELS


def test_optimization_with_equal_bounds_has_single_candidate():
    response = client.post(
        "/api/economics/optimization",
        json={"coefficients": [0, 1], "minimum_quantity": 10, "maximum_quantity": 10},
    )
    result = response.json()
    assert len(result["candidates"]) == 1
    assert result["curve"]["quantities"] == [10.0]


def test_cors_allows_private_network_dev_origin(monkeypatch):
    for origin, allowed in [
        ("http://192.168.1.20:5173", True),
        ("http://localhost:3000", True),
        ("https://evil.example", False),
    ]:
        response = client.options(
            "/api/health",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )
        assert (response.headers.get("access-control-allow-origin") == origin) is allowed
