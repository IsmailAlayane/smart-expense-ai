import pandas as pd

from src.train_evaluation import lag_frame


def test_target_month_is_not_a_feature():
    monthly = pd.DataFrame([
        {"user_id": "a", "period": f"2025-{month:02d}", "total": month * 10}
        for month in range(1, 8)
    ])
    frame = lag_frame(monthly)
    row = frame.iloc[0]
    assert row["period"] == "2025-04"
    assert row["target"] == 40
    assert list(row[["lag_1", "lag_2", "lag_3", "rolling_mean_3"]]) == [30, 20, 10, 20]
    assert row["target"] not in (row["lag_1"], row["lag_2"], row["lag_3"], row["rolling_mean_3"])


if __name__ == "__main__":
    test_target_month_is_not_a_feature()
    print("✓ Test anti-fuite lag_features : SUCCÈS")

