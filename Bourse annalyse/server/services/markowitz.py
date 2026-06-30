# server/services/markowitz.py
"""
Modern Portfolio Theory — Markowitz Optimization
Calculates optimal portfolio weights to maximize risk-adjusted returns.

Key concepts:
- Expected return: mean of historical daily returns, annualized
- Risk (volatility): std deviation of portfolio returns, annualized
- Sharpe Ratio: (return - risk_free_rate) / volatility
- Efficient Frontier: set of optimal portfolios for each risk level
"""

import numpy as np
from scipy.optimize import minimize

# Risk-free rate (Morocco T-bills ~3% annually)
RISK_FREE_RATE = 0.03
TRADING_DAYS = 252


def optimize_portfolio(price_data_dict, num_frontier_points=30):
    """
    Main optimization function.
    
    Args:
        price_data_dict: dict of { ticker: [list of closing prices, oldest first] }
        num_frontier_points: number of points on efficient frontier
    
    Returns:
        dict with optimal_weights, expected_return, volatility, sharpe_ratio,
        frontier points, individual stock stats, correlation matrix
    """
    tickers = list(price_data_dict.keys())
    n = len(tickers)
    
    if n < 2:
        raise ValueError("Need at least 2 stocks for portfolio optimization")
    
    # ─── 1. Calculate daily returns for each stock ─────────────
    # Align all price series to the same length (use the shortest)
    min_len = min(len(prices) for prices in price_data_dict.values())
    if min_len < 30:
        raise ValueError(f"Need at least 30 price points, got {min_len}")
    
    # Build price matrix (rows = days, cols = stocks)
    price_matrix = np.zeros((min_len, n))
    for i, ticker in enumerate(tickers):
        prices = price_data_dict[ticker][-min_len:]  # take last min_len prices
        price_matrix[:, i] = prices
    
    # Daily returns: (P_t - P_{t-1}) / P_{t-1}
    returns_matrix = np.diff(price_matrix, axis=0) / price_matrix[:-1]
    
    # Remove any NaN or infinite values
    returns_matrix = np.nan_to_num(returns_matrix, nan=0.0, posinf=0.0, neginf=0.0)
    
    # ─── 2. Calculate mean returns and covariance ──────────────
    mean_daily_returns = np.mean(returns_matrix, axis=0)
    cov_matrix = np.cov(returns_matrix, rowvar=False)
    
    # Annualize
    annual_returns = mean_daily_returns * TRADING_DAYS
    annual_cov = cov_matrix * TRADING_DAYS
    
    # ─── 3. Individual stock statistics ────────────────────────
    individual_stats = []
    for i, ticker in enumerate(tickers):
        vol = np.sqrt(annual_cov[i, i])
        individual_stats.append({
            "ticker": ticker,
            "annual_return": round(float(annual_returns[i]) * 100, 2),  # in %
            "annual_volatility": round(float(vol) * 100, 2),  # in %
            "sharpe": round(float((annual_returns[i] - RISK_FREE_RATE) / vol), 3) if vol > 0 else 0,
            "last_price": float(price_matrix[-1, i]),
        })
    
    # ─── 4. Portfolio performance functions ─────────────────────
    def portfolio_return(weights):
        return np.dot(weights, annual_returns)
    
    def portfolio_volatility(weights):
        return np.sqrt(np.dot(weights.T, np.dot(annual_cov, weights)))
    
    def neg_sharpe_ratio(weights):
        ret = portfolio_return(weights)
        vol = portfolio_volatility(weights)
        if vol == 0:
            return 0
        return -(ret - RISK_FREE_RATE) / vol
    
    # ─── 5. Constraints and bounds ─────────────────────────────
    # Sum of weights = 1
    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1}]
    # Each weight between 0 and 1 (no short selling)
    bounds = tuple((0.0, 1.0) for _ in range(n))
    # Initial guess: equal weights
    init_weights = np.array([1.0 / n] * n)
    
    # ─── 6. Find Maximum Sharpe Ratio Portfolio ────────────────
    result_sharpe = minimize(
        neg_sharpe_ratio,
        init_weights,
        method="SLSQP",
        bounds=bounds,
        constraints=constraints,
        options={"maxiter": 1000, "ftol": 1e-12}
    )
    
    optimal_weights = result_sharpe.x
    opt_return = portfolio_return(optimal_weights)
    opt_volatility = portfolio_volatility(optimal_weights)
    opt_sharpe = (opt_return - RISK_FREE_RATE) / opt_volatility if opt_volatility > 0 else 0
    
    # ─── 7. Find Minimum Variance Portfolio ────────────────────
    result_min_var = minimize(
        portfolio_volatility,
        init_weights,
        method="SLSQP",
        bounds=bounds,
        constraints=constraints
    )
    min_var_weights = result_min_var.x
    min_var_return = portfolio_return(min_var_weights)
    min_var_volatility = portfolio_volatility(min_var_weights)
    
    # ─── 8. Generate Efficient Frontier ────────────────────────
    target_returns = np.linspace(
        max(min_var_return, min(annual_returns)),
        max(annual_returns),
        num_frontier_points
    )
    
    frontier = []
    for target_ret in target_returns:
        constraints_ef = [
            {"type": "eq", "fun": lambda w: np.sum(w) - 1},
            {"type": "eq", "fun": lambda w, tr=target_ret: portfolio_return(w) - tr},
        ]
        try:
            result_ef = minimize(
                portfolio_volatility,
                init_weights,
                method="SLSQP",
                bounds=bounds,
                constraints=constraints_ef,
                options={"maxiter": 500}
            )
            if result_ef.success:
                vol = portfolio_volatility(result_ef.x)
                frontier.append({
                    "return": round(float(target_ret) * 100, 2),
                    "volatility": round(float(vol) * 100, 2),
                })
        except Exception:
            continue
    
    # ─── 9. Correlation matrix ─────────────────────────────────
    corr_matrix = np.corrcoef(returns_matrix, rowvar=False)
    correlation = {}
    for i, t1 in enumerate(tickers):
        correlation[t1] = {}
        for j, t2 in enumerate(tickers):
            correlation[t1][t2] = round(float(corr_matrix[i, j]), 3)
    
    # ─── 10. Build result ──────────────────────────────────────
    # Filter out near-zero weights (< 0.1%)
    allocation = []
    for i, ticker in enumerate(tickers):
        w = float(optimal_weights[i])
        if w >= 0.001:  # at least 0.1%
            allocation.append({
                "ticker": ticker,
                "weight": round(w * 100, 2),  # percentage
                "last_price": float(price_matrix[-1, i]),
            })
    
    # Sort by weight descending
    allocation.sort(key=lambda x: x["weight"], reverse=True)
    
    return {
        "optimal": {
            "allocation": allocation,
            "expected_return": round(float(opt_return) * 100, 2),
            "volatility": round(float(opt_volatility) * 100, 2),
            "sharpe_ratio": round(float(opt_sharpe), 3),
        },
        "min_variance": {
            "expected_return": round(float(min_var_return) * 100, 2),
            "volatility": round(float(min_var_volatility) * 100, 2),
            "weights": {
                tickers[i]: round(float(min_var_weights[i]) * 100, 2)
                for i in range(n) if min_var_weights[i] >= 0.001
            },
        },
        "frontier": frontier,
        "individual_stats": individual_stats,
        "correlation": correlation,
        "data_points": min_len,
        "risk_free_rate": RISK_FREE_RATE * 100,
    }
