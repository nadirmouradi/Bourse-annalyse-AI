# services/prediction.py
# ============================================================================
#  Service de Prédiction ML — compare plusieurs modèles, retient le meilleur.
#  Modèles: Ridge Regression, Gradient Boosting, Holt-Winters (si disponible).
# ============================================================================
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error


def _build_features(prices, n_lags=10):
    """Construit les features à partir de l'historique (lags + rolling stats)."""
    df = pd.DataFrame({"price": prices})
    for i in range(1, n_lags + 1):
        df[f"lag_{i}"] = df["price"].shift(i)
    df["rolling_mean_5"] = df["price"].shift(1).rolling(5).mean()
    df["rolling_mean_10"] = df["price"].shift(1).rolling(10).mean()
    df["rolling_std_5"] = df["price"].shift(1).rolling(5).std()
    df["pct_change"] = df["price"].pct_change().shift(1)
    df.dropna(inplace=True)
    X = df.drop("price", axis=1).values
    y = df["price"].values
    return X, y, df.index.tolist()


def _forecast_sklearn(model, scaler, last_prices, n_lags, days):
    """Prédiction récursive avec un modèle sklearn."""
    history = list(last_prices[-max(n_lags + 15, 30):])
    forecast = []
    for _ in range(days):
        row = []
        for i in range(1, n_lags + 1):
            row.append(history[-i])
        # rolling_mean_5, rolling_mean_10, rolling_std_5, pct_change
        recent5 = history[-5:]
        recent10 = history[-10:] if len(history) >= 10 else history
        row.append(np.mean(recent5))
        row.append(np.mean(recent10))
        row.append(np.std(recent5) if len(recent5) > 1 else 0)
        pct = (history[-1] - history[-2]) / history[-2] if len(history) >= 2 and history[-2] != 0 else 0
        row.append(pct)
        X_pred = scaler.transform([row])
        pred = float(model.predict(X_pred)[0])
        forecast.append(round(pred, 2))
        history.append(pred)
    return forecast


def predict(prices_list, days_ahead=7):
    """
    Prédiction multi-modèle.
    prices_list: [{date, valeur/value/cours}, ...] (chronologique)
    days_ahead: nombre de jours à prédire
    """
    # Extraire les valeurs
    values = []
    dates = []
    for p in prices_list:
        raw = p.get("valeur") or p.get("value") or p.get("cours")
        if raw is None:
            continue
        try:
            v = float(str(raw).replace(",", "."))
            values.append(v)
            dates.append(p.get("date", ""))
        except (ValueError, TypeError):
            continue

    if len(values) < 40:
        return {"error": f"Pas assez de données ({len(values)} points, min 40 requis pour une prédiction fiable)"}

    prices = np.array(values, dtype=float)
    n_lags = 10
    X, y, idx = _build_features(prices, n_lags)

    if len(X) < 20:
        return {"error": "Pas assez de données après feature engineering"}

    # Train/test split (80/20)
    split = int(len(X) * 0.8)
    X_train, X_test = X[:split], X[split:]
    y_train, y_test = y[:split], y[split:]

    # Normalisation
    scaler = StandardScaler()
    X_train_sc = scaler.fit_transform(X_train)
    X_test_sc = scaler.transform(X_test)

    # ─── Modèles sklearn ────────────────────────
    sklearn_models = {
        "Ridge Regression": Ridge(alpha=1.0),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=100, max_depth=3, learning_rate=0.1, random_state=42
        ),
    }

    results = {}
    best_model = None
    best_scaler = scaler
    best_rmse = float("inf")
    best_name = ""
    best_type = "sklearn"

    for name, model in sklearn_models.items():
        model.fit(X_train_sc, y_train)
        preds = model.predict(X_test_sc)
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        mae = float(mean_absolute_error(y_test, preds))
        results[name] = {"rmse": round(rmse, 2), "mae": round(mae, 2)}
        if rmse < best_rmse:
            best_rmse = rmse
            best_model = model
            best_name = name
            best_type = "sklearn"

    # ─── Holt-Winters (si statsmodels installé) ──
    try:
        from statsmodels.tsa.holtwinters import ExponentialSmoothing

        train_vals = prices[:split + n_lags + 4]  # align roughly
        test_vals = prices[split + n_lags + 4:]
        if len(train_vals) > 10 and len(test_vals) > 0:
            hw = ExponentialSmoothing(train_vals, trend="add", seasonal=None).fit(
                optimized=True, use_brute=False
            )
            hw_preds = hw.forecast(len(test_vals))
            hw_rmse = float(np.sqrt(mean_squared_error(test_vals, hw_preds[:len(test_vals)])))
            hw_mae = float(mean_absolute_error(test_vals, hw_preds[:len(test_vals)]))
            results["Holt-Winters"] = {"rmse": round(hw_rmse, 2), "mae": round(hw_mae, 2)}
            if hw_rmse < best_rmse:
                best_rmse = hw_rmse
                best_name = "Holt-Winters"
                best_type = "hw"
    except Exception:
        pass  # statsmodels pas installé ou erreur → on continue sans

    # ─── Forecast avec le meilleur modèle ────────
    if best_type == "hw":
        try:
            hw_full = ExponentialSmoothing(prices, trend="add", seasonal=None).fit(
                optimized=True, use_brute=False
            )
            forecast = [round(float(v), 2) for v in hw_full.forecast(days_ahead)]
        except Exception:
            forecast = []
    else:
        # Re-entraîner sur toutes les données
        X_full_sc = scaler.fit_transform(X)
        best_model.fit(X_full_sc, y)
        forecast = _forecast_sklearn(best_model, scaler, prices, n_lags, days_ahead)

    # ─── Résultats ───────────────────────────────
    current = round(float(prices[-1]), 2)
    if forecast:
        predicted_final = forecast[-1]
        variation = round(((predicted_final - current) / current) * 100, 2)
        trend = "HAUSSIER" if variation > 1 else "BAISSIER" if variation < -1 else "STABLE"
    else:
        predicted_final = None
        variation = 0
        trend = "INCONNU"

    return {
        "best_model": best_name,
        "best_rmse": round(best_rmse, 2),
        "models": results,
        "forecast": forecast,
        "current_price": current,
        "predicted_price": predicted_final,
        "variation_pct": variation,
        "trend": trend,
        "days_ahead": days_ahead,
        "data_points_used": len(values),
    }
