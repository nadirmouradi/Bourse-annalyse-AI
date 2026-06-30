# services/technical.py
# ============================================================================
#  Service d'Analyse Technique — calculs RÉELS (pas d'IA, mathématiques pures)
#  RSI, MACD, SMA, EMA, Bollinger Bands + interprétation des signaux.
# ============================================================================
import pandas as pd
import numpy as np


def compute_rsi(prices, period=14):
    """RSI (Relative Strength Index) — 0-100. >70 = surachat, <30 = survente."""
    s = pd.Series(prices)
    delta = s.diff()
    gain = delta.clip(lower=0).rolling(window=period, min_periods=period).mean()
    loss = (-delta.clip(upper=0)).rolling(window=period, min_periods=period).mean()
    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))
    return round(float(rsi.iloc[-1]), 2) if not rsi.dropna().empty else None


def compute_sma(prices, period):
    """Simple Moving Average (moyenne mobile simple)."""
    s = pd.Series(prices)
    if len(s) < period:
        return None
    return round(float(s.rolling(window=period).mean().iloc[-1]), 2)


def compute_ema(prices, period):
    """Exponential Moving Average (moyenne mobile exponentielle)."""
    s = pd.Series(prices)
    ema = s.ewm(span=period, adjust=False).mean()
    return round(float(ema.iloc[-1]), 2)


def compute_macd(prices, fast=12, slow=26, signal_period=9):
    """MACD — trend-following momentum indicator."""
    s = pd.Series(prices)
    ema_fast = s.ewm(span=fast, adjust=False).mean()
    ema_slow = s.ewm(span=slow, adjust=False).mean()
    macd_line = ema_fast - ema_slow
    signal_line = macd_line.ewm(span=signal_period, adjust=False).mean()
    histogram = macd_line - signal_line

    # Historique (derniers 30 points pour graphe)
    n = min(30, len(macd_line.dropna()))
    return {
        "macd": round(float(macd_line.iloc[-1]), 4),
        "signal": round(float(signal_line.iloc[-1]), 4),
        "histogram": round(float(histogram.iloc[-1]), 4),
        "history": {
            "macd": [round(float(v), 4) for v in macd_line.iloc[-n:]],
            "signal": [round(float(v), 4) for v in signal_line.iloc[-n:]],
            "histogram": [round(float(v), 4) for v in histogram.iloc[-n:]],
        },
    }


def compute_bollinger(prices, period=20, std_dev=2):
    """Bandes de Bollinger — mesure de la volatilité."""
    s = pd.Series(prices)
    if len(s) < period:
        return None
    sma = s.rolling(window=period).mean()
    std = s.rolling(window=period).std()
    upper = sma + std_dev * std
    lower = sma - std_dev * std
    return {
        "upper": round(float(upper.iloc[-1]), 2),
        "middle": round(float(sma.iloc[-1]), 2),
        "lower": round(float(lower.iloc[-1]), 2),
        "current": round(float(prices[-1]), 2),
    }


def interpret_signals(rsi, macd, sma20, sma50, bollinger, current):
    """Interprète les indicateurs et retourne des signaux clairs."""
    signals = []
    score = 0  # -10 (très baissier) à +10 (très haussier)

    # RSI
    if rsi is not None:
        if rsi > 70:
            signals.append({"indicator": "RSI", "value": rsi, "signal": "SURACHAT",
                            "detail": f"RSI = {rsi} (au-dessus de 70 — risque de correction)"})
            score -= 2
        elif rsi < 30:
            signals.append({"indicator": "RSI", "value": rsi, "signal": "SURVENTE",
                            "detail": f"RSI = {rsi} (en dessous de 30 — opportunité potentielle)"})
            score += 2
        else:
            signals.append({"indicator": "RSI", "value": rsi, "signal": "NEUTRE",
                            "detail": f"RSI = {rsi} (zone neutre)"})

    # MACD
    if macd:
        if macd["histogram"] > 0:
            signals.append({"indicator": "MACD", "value": macd["histogram"], "signal": "HAUSSIER",
                            "detail": f"Histogramme positif ({macd['histogram']}) — momentum haussier"})
            score += 2
        else:
            signals.append({"indicator": "MACD", "value": macd["histogram"], "signal": "BAISSIER",
                            "detail": f"Histogramme négatif ({macd['histogram']}) — momentum baissier"})
            score -= 2

    # Croisement des moyennes mobiles
    if sma20 is not None and sma50 is not None:
        if sma20 > sma50:
            signals.append({"indicator": "MM 20/50", "value": None, "signal": "HAUSSIER",
                            "detail": f"MM20 ({sma20}) au-dessus de MM50 ({sma50}) — tendance haussière"})
            score += 1.5
        else:
            signals.append({"indicator": "MM 20/50", "value": None, "signal": "BAISSIER",
                            "detail": f"MM20 ({sma20}) en dessous de MM50 ({sma50}) — tendance baissière"})
            score -= 1.5

    # Bollinger Bands
    if bollinger:
        if current >= bollinger["upper"]:
            signals.append({"indicator": "Bollinger", "value": None, "signal": "SURACHAT",
                            "detail": f"Prix ({current}) au-dessus de la bande supérieure ({bollinger['upper']})"})
            score -= 1
        elif current <= bollinger["lower"]:
            signals.append({"indicator": "Bollinger", "value": None, "signal": "SURVENTE",
                            "detail": f"Prix ({current}) en dessous de la bande inférieure ({bollinger['lower']})"})
            score += 1
        else:
            signals.append({"indicator": "Bollinger", "value": None, "signal": "NEUTRE",
                            "detail": f"Prix ({current}) dans les bandes ({bollinger['lower']} – {bollinger['upper']})"})

    # Score global
    score = max(-10, min(10, score))
    if score >= 3:
        overall = "ACHAT"
    elif score <= -3:
        overall = "VENTE"
    else:
        overall = "NEUTRE"

    return {
        "signals": signals,
        "score": round(score, 1),
        "score_max": 10,
        "overall_signal": overall,
    }


def full_analysis(prices_list):
    """
    Analyse technique complète.
    prices_list: [{date, valeur/value/cours}, ...] (chronologique, du plus ancien au plus récent)
    """
    # Extraire les valeurs numériques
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

    if len(values) < 26:
        return {"error": f"Pas assez de données ({len(values)} points, min 26 requis)"}

    current = values[-1]
    rsi = compute_rsi(values)
    macd = compute_macd(values)
    sma20 = compute_sma(values, 20)
    sma50 = compute_sma(values, 50)
    ema12 = compute_ema(values, 12)
    ema26 = compute_ema(values, 26)
    bollinger = compute_bollinger(values)

    interpretation = interpret_signals(rsi, macd, sma20, sma50, bollinger, current)

    return {
        "current_price": current,
        "indicators": {
            "rsi": rsi,
            "macd": macd,
            "sma_20": sma20,
            "sma_50": sma50,
            "ema_12": ema12,
            "ema_26": ema26,
            "bollinger": bollinger,
        },
        **interpretation,
        "data_points": len(values),
    }
