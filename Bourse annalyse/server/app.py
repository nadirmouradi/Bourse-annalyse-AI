from flask import Flask, request, jsonify
from flask_cors import CORS
from curl_cffi import requests as c_requests
from groq import Groq
import jwt
import smtplib
import secrets
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from functools import wraps
from datetime import datetime, timedelta
import os
import json

from config import Config
from database import db
from models import (User, Stock, PriceHistory, Portfolio,
                    Watchlist, Analysis, Alert, VerificationCode)
from notation import notation_code
from services.technical import full_analysis as technical_analysis
from services.prediction import predict as ml_predict

app = Flask(__name__)
app.config.from_object(Config)
db.init_app(app)
CORS(app)

# Groq kayقra l clé mn .env (machi hardcodée!)
client = Groq(api_key=app.config["GROQ_API_KEY"]) if app.config.get("GROQ_API_KEY") else None

# Kayصايب l tables ila ma كاينينش (l awwel mرة)
with app.app_context():
    db.create_all()


# ============================================================================
#  HELPERS
# ============================================================================
def make_token(user):
    """JWT dial connexion (valable 7 jours)."""
    payload = {
        "id": user.id,
        "email": user.email,
        "exp": datetime.utcnow() + timedelta(days=7),
    }
    return jwt.encode(payload, app.config["SECRET_KEY"], algorithm="HS256")


def create_code(email, purpose, minutes=15):
    """Kayصايب code 6 chiffres jdid، o kayبطّل l9دام dial nfs l type."""
    VerificationCode.query.filter_by(email=email, purpose=purpose, used=False).update({"used": True})
    code = f"{secrets.randbelow(1000000):06d}"   # ex: 048213
    vc = VerificationCode(
        email=email, code=code, purpose=purpose,
        expires_at=datetime.utcnow() + timedelta(minutes=minutes),
    )
    db.session.add(vc)
    db.session.commit()
    return code


def verify_code(email, code, purpose):
    """Kayتأكد mن l code o kayستهلكو (used=True). Kayرجع (True/False, message)."""
    vc = (VerificationCode.query
          .filter_by(email=email, code=code.strip(), purpose=purpose, used=False)
          .order_by(VerificationCode.id.desc()).first())
    if not vc:
        return False, "Code invalide"
    if vc.expires_at < datetime.utcnow():
        return False, "Code expiré, redemande un nouveau"
    vc.used = True
    db.session.commit()
    return True, "OK"


def peek_code(email, code, purpose):
    """Kayتأكد mن l code BLA ما يستهلكو (l'étape intermédiaire). Kayرجع (True/False, message)."""
    vc = (VerificationCode.query
          .filter_by(email=email, code=code.strip(), purpose=purpose, used=False)
          .order_by(VerificationCode.id.desc()).first())
    if not vc:
        return False, "Code invalide"
    if vc.expires_at < datetime.utcnow():
        return False, "Code expiré, redemande un nouveau"
    return True, "OK"


def _send_email(to_email, subject, html, text):
    """Envoi générique. Ila ma كانش SMTP configuré → kayطبع f console (dev)."""
    host = os.getenv("MAIL_HOST")
    if not host:
        print("=" * 60)
        print(f"[DEV] Email pour {to_email} — {subject}")
        print(text)
        print("=" * 60)
        return
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = os.getenv("MAIL_USER")
    msg["To"] = to_email
    msg.attach(MIMEText(text, "plain"))
    msg.attach(MIMEText(html, "html"))
    try:
        with smtplib.SMTP(host, int(os.getenv("MAIL_PORT", "587"))) as server:
            server.starttls()
            server.login(os.getenv("MAIL_USER"), os.getenv("MAIL_PASSWORD"))
            server.send_message(msg)
        print(f"[OK] Email envoyé à {to_email} ({subject})")
    except Exception as e:
        print("=" * 60)
        print(f"[ERREUR EMAIL] Impossible d'envoyer à {to_email}")
        print(f"Détail SMTP : {e}")
        print(">> MAIL_PASSWORD doit être un APP PASSWORD Gmail (16 caractères), 2-Step Verification activée.")
        print(f">> Contenu (fallback dev) : {text}")
        print("=" * 60)


def send_code_email(to_email, code, purpose):
    """Kayصيفط code 6 chiffres (signup wla reset) b email HTML."""
    if purpose == "signup":
        subject = "Confirme ton email - Bourse Analyse"
        title = "Bienvenue sur Bourse Analyse 👋"
        line = "Voici ton code pour confirmer ton adresse email :"
    else:
        subject = "Code de réinitialisation - Bourse Analyse"
        title = "Réinitialisation du mot de passe"
        line = "Voici ton code pour réinitialiser ton mot de passe :"

    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 32px; background:#f9fafb; border-radius:16px;">
      <h2 style="color:#111827; margin-bottom:8px;">{title}</h2>
      <p style="color:#6b7280; font-size:14px; line-height:1.6;">{line}</p>
      <div style="font-size:34px; font-weight:bold; letter-spacing:10px; color:#f97316;
                  background:#fff; border:1px solid #fed7aa; border-radius:14px;
                  text-align:center; padding:18px 0; margin:20px 0;">
        {code}
      </div>
      <p style="color:#9ca3af; font-size:12px;">Ce code expire dans 15 minutes. Si tu n'as rien demandé, ignore cet email.</p>
    </div>
    """
    text = f"{line} {code} (expire dans 15 minutes)"
    _send_email(to_email, subject, html, text)


def token_required(f):
    """Décorateur: kayحمي les endpoints li khassهom user connecté."""
    @wraps(f)
    def wrapper(*args, **kwargs):
        auth = request.headers.get("Authorization", "")
        token = auth.replace("Bearer ", "").strip()
        if not token:
            return jsonify({"error": "Token manquant"}), 401
        try:
            data = jwt.decode(token, app.config["SECRET_KEY"], algorithms=["HS256"])
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Token expiré, reconnecte-toi"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Token invalide"}), 401
        user = db.session.get(User, data["id"])
        if not user:
            return jsonify({"error": "Utilisateur introuvable"}), 401
        request.current_user = user
        return f(*args, **kwargs)
    return wrapper


def _parse_date(s):
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m-%dT%H:%M:%S", "%d-%m-%Y"):
        try:
            return datetime.strptime(str(s)[:19], fmt).date()
        except Exception:
            continue
    return None


def _cache_history(stock, history):
    """Kayخزن les prix li scrapina f price_history (cache)."""
    saved = 0
    for d in history:
        dt = _parse_date(d.get("date"))
        raw_val = d.get("valeur") or d.get("value") or d.get("cours")
        if dt is None or raw_val is None:
            continue
        try:
            val = float(str(raw_val).replace(",", "."))
        except Exception:
            continue
        exists = PriceHistory.query.filter_by(stock_id=stock.id, date=dt).first()
        if exists:
            continue
        db.session.add(PriceHistory(stock_id=stock.id, date=dt, value=val))
        saved += 1
    if saved:
        db.session.commit()
    return saved


def get_stock_data(isin_code, from_date, to_date):
    base_url = "https://medias24.com/content/api"
    full_url = f"{base_url}?method=getPriceHistory&ISIN={isin_code}&format=json&from={from_date}&to={to_date}"
    print(f"URL de scraping : {full_url}")
    try:
        response = c_requests.get(full_url, impersonate="chrome120", timeout=15)
        if response.status_code == 200 and response.text.strip():
            data = response.json()
            if "result" in data and data["result"]:
                return data["result"]
        else:
            print(f"Erreur HTTP : {response.status_code}")
    except Exception as e:
        print(f"Erreur scraping : {e}")
    return None


# ============================================================================
#  AUTH
# ============================================================================
@app.route("/api/register", methods=["POST"])
def register():
    data = request.json or {}
    nom = (data.get("nom") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not nom or not email or not password:
        return jsonify({"error": "nom, email et mot de passe requis"}), 400
    if len(password) < 8:
        return jsonify({"error": "Le mot de passe doit contenir au moins 8 caractères"}), 400

    existing = User.query.filter_by(email=email).first()
    if existing:
        if existing.is_verified:
            return jsonify({"error": "Email déjà utilisé"}), 409
        # Compte existe mais pas encore vérifié → on renvoie un nouveau code
        code = create_code(email, "signup")
        send_code_email(email, code, "signup")
        return jsonify({
            "message": "Ce compte existe mais n'est pas vérifié. Un nouveau code a été envoyé.",
            "email": email, "needs_verification": True,
        }), 200

    user = User(nom=nom, email=email, risk_profile=data.get("risk_profile", "modere"), is_verified=False)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    code = create_code(email, "signup")
    send_code_email(email, code, "signup")
    return jsonify({
        "message": "Compte créé. Vérifie ton email avec le code envoyé.",
        "email": email, "needs_verification": True,
    }), 201


@app.route("/api/verify-email", methods=["POST"])
def verify_email():
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    code = data.get("code") or ""

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "Utilisateur introuvable"}), 404
    if user.is_verified:
        return jsonify({"message": "Email déjà vérifié", "user": user.to_dict(), "token": make_token(user)})

    ok, msg = verify_code(email, code, "signup")
    if not ok:
        return jsonify({"error": msg}), 400

    user.is_verified = True
    db.session.commit()
    # Daba l user déclaré → kayدخل direct (token)
    return jsonify({"message": "Email vérifié !", "user": user.to_dict(), "token": make_token(user)})


@app.route("/api/resend-code", methods=["POST"])
def resend_code():
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    purpose = data.get("purpose", "signup")
    user = User.query.filter_by(email=email).first()
    if user:
        code = create_code(email, purpose)
        send_code_email(email, code, purpose)
    return jsonify({"message": "Si cet email existe, un nouveau code a été envoyé."})


@app.route("/api/login", methods=["POST"])
def login():
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Email ou mot de passe incorrect"}), 401

    # Email khass ykون vérifié 9بل ما yدخل
    if not user.is_verified:
        code = create_code(email, "signup")
        send_code_email(email, code, "signup")
        return jsonify({
            "error": "Email non vérifié. Un nouveau code a été envoyé.",
            "needs_verification": True, "email": email,
        }), 403

    return jsonify({"user": user.to_dict(), "token": make_token(user)})


@app.route("/api/forgot-password", methods=["POST"])
def forgot_password():
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first()

    # On répond pareil dans tous les cas (sécurité: ma نكشفوش chkون 3ندو compte).
    if user:
        code = create_code(email, "reset")
        send_code_email(email, code, "reset")

    return jsonify({"message": "Si cet email existe, un code de réinitialisation a été envoyé."})


@app.route("/api/verify-reset-code", methods=["POST"])
def verify_reset_code():
    """Étape intermédiaire: kayتأكد mن l code (بلا ما يستهلكو) 9بل screen dial l mot de passe."""
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    code = data.get("code") or ""
    ok, msg = peek_code(email, code, "reset")
    if not ok:
        return jsonify({"error": msg}), 400
    return jsonify({"valid": True})


@app.route("/api/reset-password", methods=["POST"])
def reset_password():
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    code = data.get("code") or ""
    new_password = data.get("password") or ""

    if not email or not code or not new_password:
        return jsonify({"error": "Email, code et nouveau mot de passe requis"}), 400
    if len(new_password) < 8:
        return jsonify({"error": "Le mot de passe doit contenir au moins 8 caractères"}), 400

    user = User.query.filter_by(email=email).first()
    ok, msg = verify_code(email, code, "reset")
    if not user or not ok:
        return jsonify({"error": msg if user else "Code invalide"}), 400

    user.set_password(new_password)
    db.session.commit()
    return jsonify({"message": "Mot de passe réinitialisé avec succès. Connecte-toi."})


# ============================================================================
#  PROFILE + NOTIFICATIONS
# ============================================================================
@app.route("/api/profile", methods=["GET", "PUT"])
@token_required
def profile():
    user = request.current_user
    if request.method == "PUT":
        data = request.json or {}
        if data.get("nom"):
            user.nom = data["nom"].strip()
        if data.get("risk_profile") in ("prudent", "modere", "agressif"):
            user.risk_profile = data["risk_profile"]
        db.session.commit()
    # Stats
    nb_analyses = Analysis.query.filter_by(user_id=user.id).count()
    nb_positions = Portfolio.query.filter_by(user_id=user.id).count()
    nb_watchlist = Watchlist.query.filter_by(user_id=user.id).count()
    return jsonify({
        **user.to_dict(),
        "stats": {"analyses": nb_analyses, "positions": nb_positions, "watchlist": nb_watchlist},
    })


@app.route("/api/change-password", methods=["POST"])
@token_required
def change_password():
    data = request.json or {}
    old_pw = data.get("old_password", "")
    new_pw = data.get("new_password", "")
    if not old_pw or not new_pw:
        return jsonify({"error": "Ancien et nouveau mot de passe requis"}), 400
    if len(new_pw) < 8:
        return jsonify({"error": "Le nouveau mot de passe doit contenir au moins 8 caractères"}), 400
    user = request.current_user
    if not user.check_password(old_pw):
        return jsonify({"error": "Ancien mot de passe incorrect"}), 401
    user.set_password(new_pw)
    db.session.commit()
    return jsonify({"message": "Mot de passe modifié avec succès"})


@app.route("/api/my-analyses", methods=["GET"])
@token_required
def my_analyses():
    user = request.current_user
    items = (Analysis.query.filter_by(user_id=user.id)
             .order_by(Analysis.created_at.desc()).limit(50).all())
    return jsonify([a.to_dict() for a in items])


@app.route("/api/notifications", methods=["GET"])
@token_required
def notifications():
    user = request.current_user
    analyses = (Analysis.query.filter_by(user_id=user.id)
                .order_by(Analysis.created_at.desc()).limit(10).all())
    notifs = []
    for a in analyses:
        notifs.append({
            "type": "analysis",
            "title": f"Analyse de {a.stock.name}" if a.stock else "Analyse",
            "detail": f"Signal: {a.signal} · Score: {a.score}",
            "signal": a.signal,
            "date": a.created_at.isoformat(),
        })
    return jsonify(notifs)


# ============================================================================
#  STOCKS  (mn database, m3a fallback l notation.py)
# ============================================================================
@app.route("/api/stocks", methods=["GET"])
def get_stocks_list():
    stocks = Stock.query.order_by(Stock.name).all()
    if stocks:
        # نفس l shape li kayستناه l frontend: name + ISIN
        return jsonify([{"name": s.name, "ISIN": s.isin, "ticker": s.ticker} for s in stocks])
    return jsonify(notation_code())


# ============================================================================
#  HISTORY  (1: cache → 2: scraping → 3: kayخزن f cache)
# ============================================================================
@app.route("/api/history", methods=["POST"])
def get_history():
    data = request.json or {}
    isin = data.get("isin")
    start = data.get("start_date")
    end = data.get("end_date")

    stock = Stock.query.filter_by(isin=isin).first()
    start_d, end_d = _parse_date(start), _parse_date(end)

    # 1) Kanقلبو f cache l'awwel
    if stock and start_d and end_d:
        cached = (PriceHistory.query
                  .filter(PriceHistory.stock_id == stock.id,
                          PriceHistory.date >= start_d,
                          PriceHistory.date <= end_d)
                  .order_by(PriceHistory.date.desc()).all())
        if cached:
            print(f"CACHE HIT: {len(cached)} lignes mn database (bla scraping)")
            return jsonify([{"date": p.date.isoformat(), "valeur": p.value} for p in cached])

    # 2) Ila ma كاينش f cache → scraping
    print(f"CACHE MISS: scraping {isin} ({start} -> {end})")
    history = get_stock_data(isin, start, end)
    if not history:
        return jsonify({"error": f"Aucune donnée pour l'ISIN {isin}"}), 404

    # 3) Kanخزنوه f cache l darbat jaya
    if stock:
        n = _cache_history(stock, history)
        print(f"CACHE SAVE: {n} nouvelles lignes خزناهم")
    return jsonify(history)


# ============================================================================
#  ANALYZE  (IA + kayخزن l résultat f database)
# ============================================================================
@app.route("/api/analyze", methods=["POST"])
@token_required
def analyze_data():
    try:
        if client is None:
            return jsonify({"error": "GROQ_API_KEY غير مضبوطة f .env"}), 500

        data = request.json or {}
        history = data.get("history", [])
        stock_name = data.get("stock_name", "L'action")
        isin = data.get("isin")

        if not history:
            return jsonify({"error": "No data"}), 400

        recent = history[:25]
        data_text = "\n".join([f"Date: {d['date']}, Prix: {d.get('valeur') or d.get('value') or d.get('cours')}" for d in recent])

        prompt = f"""
        Analyze {stock_name} (Casablanca Stock Exchange).
        Prices: {data_text}
        Return ONLY a JSON object. No markdown, no intro.
        Structure:
        {{
          "signal": "ACHAT" or "VENTE" or "NEUTRE",
          "score": "X/10",
          "justification": "short sentence",
          "points_positifs": ["point1", "point2"],
          "points_negatifs": ["point1", "point2"],
          "risque": "bas" or "moyen" or "élevé"
        }}
        """

        completion = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
        )
        raw = completion.choices[0].message.content.strip()
        if "```json" in raw:
            raw = raw.split("```json")[1].split("```")[0].strip()
        elif "```" in raw:
            raw = raw.split("```")[1].split("```")[0].strip()

        analysis_json = json.loads(raw)

        # Kanخزنو l'analyse f database (مربوطة b l user connecté)
        stock = Stock.query.filter_by(isin=isin).first() if isin else None
        if stock:
            db.session.add(Analysis(
                user_id=request.current_user.id,
                stock_id=stock.id,
                signal=analysis_json.get("signal"),
                score=analysis_json.get("score"),
                justification=analysis_json.get("justification"),
                risque=analysis_json.get("risque"),
            ))
            db.session.commit()

        return jsonify(analysis_json)
    except Exception as e:
        print(f"ERROR ANALYZE: {e}")
        return jsonify({"error": str(e)}), 500


# ============================================================================
#  TECHNICAL ANALYSIS  (calculs réels: RSI, MACD, SMA, Bollinger)
# ============================================================================
@app.route("/api/technical", methods=["POST"])
def technical():
    try:
        data = request.json or {}
        history = data.get("history", [])
        if not history:
            return jsonify({"error": "Historique requis"}), 400
        result = technical_analysis(history)
        if "error" in result:
            return jsonify(result), 400
        return jsonify(result)
    except Exception as e:
        print(f"ERROR TECHNICAL: {e}")
        return jsonify({"error": str(e)}), 500


# ============================================================================
#  ML PREDICTION  (multi-modèle: Ridge, Gradient Boosting, Holt-Winters)
# ============================================================================
@app.route("/api/predict", methods=["POST"])
def predict():
    try:
        data = request.json or {}
        history = data.get("history", [])
        days = data.get("days", 7)
        if not history:
            return jsonify({"error": "Historique requis"}), 400
        result = ml_predict(history, days_ahead=min(int(days), 30))
        if "error" in result:
            return jsonify(result), 400
        return jsonify(result)
    except Exception as e:
        print(f"ERROR PREDICT: {e}")
        return jsonify({"error": str(e)}), 500


# ============================================================================
#  PORTFOLIO  (persistant — protégé b token)
# ============================================================================
@app.route("/api/portfolio", methods=["GET"])
@token_required
def get_portfolio():
    user = request.current_user
    positions = Portfolio.query.filter_by(user_id=user.id).all()
    return jsonify([p.to_dict() for p in positions])


@app.route("/api/portfolio", methods=["POST"])
@token_required
def add_portfolio():
    user = request.current_user
    data = request.json or {}
    isin = data.get("isin")
    stock = Stock.query.filter_by(isin=isin).first()
    if not stock:
        return jsonify({"error": "Action introuvable"}), 404

    pos = Portfolio(
        user_id=user.id,
        stock_id=stock.id,
        quantity=float(data.get("quantity", 0)),
        buy_price=float(data.get("buy_price", 0)),
    )
    db.session.add(pos)
    db.session.commit()
    return jsonify(pos.to_dict()), 201


@app.route("/api/portfolio/<int:pos_id>", methods=["DELETE"])
@token_required
def delete_portfolio(pos_id):
    user = request.current_user
    pos = Portfolio.query.filter_by(id=pos_id, user_id=user.id).first()
    if not pos:
        return jsonify({"error": "Position introuvable"}), 404
    db.session.delete(pos)
    db.session.commit()
    return jsonify({"deleted": pos_id})


# ============================================================================
#  WATCHLIST  (protégé)
# ============================================================================
@app.route("/api/watchlist", methods=["GET"])
@token_required
def get_watchlist():
    user = request.current_user
    items = Watchlist.query.filter_by(user_id=user.id).all()
    return jsonify([w.stock.to_dict() for w in items if w.stock])


@app.route("/api/watchlist", methods=["POST"])
@token_required
def add_watchlist():
    user = request.current_user
    data = request.json or {}
    stock = Stock.query.filter_by(isin=data.get("isin")).first()
    if not stock:
        return jsonify({"error": "Action introuvable"}), 404
    if Watchlist.query.filter_by(user_id=user.id, stock_id=stock.id).first():
        return jsonify({"error": "Déjà f watchlist"}), 409
    db.session.add(Watchlist(user_id=user.id, stock_id=stock.id))
    db.session.commit()
    return jsonify(stock.to_dict()), 201


@app.route("/api/watchlist/<isin>", methods=["DELETE"])
@token_required
def remove_watchlist(isin):
    user = request.current_user
    stock = Stock.query.filter_by(isin=isin).first()
    if not stock:
        return jsonify({"error": "Action introuvable"}), 404
    w = Watchlist.query.filter_by(user_id=user.id, stock_id=stock.id).first()
    if not w:
        return jsonify({"error": "Pas dans la watchlist"}), 404
    db.session.delete(w)
    db.session.commit()
    return jsonify({"deleted": isin})


# ============================================================================
#  ALERTS  (protégé)
# ============================================================================
@app.route("/api/alerts", methods=["GET", "POST"])
@token_required
def alerts():
    user = request.current_user
    if request.method == "POST":
        data = request.json or {}
        stock = Stock.query.filter_by(isin=data.get("isin")).first()
        if not stock:
            return jsonify({"error": "Action introuvable"}), 404
        a = Alert(
            user_id=user.id,
            stock_id=stock.id,
            target_price=float(data.get("target_price", 0)),
            condition=data.get("condition", "above"),
        )
        db.session.add(a)
        db.session.commit()
        return jsonify({"id": a.id, "ok": True}), 201

    items = Alert.query.filter_by(user_id=user.id, is_active=True).all()
    return jsonify([{"id": a.id, "stock": a.stock.name if a.stock else None,
                     "target_price": a.target_price, "condition": a.condition} for a in items])


# ============================================================================
#  DASHBOARD + PORTFOLIO PRICES  (scraping live — بحال قبل)
# ============================================================================
@app.route("/api/dashboard-summary", methods=["GET"])
def get_dashboard_summary():
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://www.casablanca-bourse.com/",
    }
    try:
        url_ind = "https://www.casablanca-bourse.com/api/proxy/fr/api/bourse/dashboard/data?indices[0]=512335&indices[1]=512343"
        url_tick = "https://www.casablanca-bourse.com/api/proxy/fr/api/bourse/dashboard/ticker?marche=59&class[0]=25"

        r_ind = c_requests.get(url_ind, headers=headers, impersonate="chrome120", verify=False)
        r_tick = c_requests.get(url_tick, headers=headers, impersonate="chrome120", verify=False)
        if r_ind.status_code != 200 or r_tick.status_code != 200:
            return jsonify({"error": "Bourse Casablanca bloquée"}), 403

        indices_raw = r_ind.json().get("data", {}).get("indices", [])
        masi_obj = next((i for i in indices_raw if i.get("index_code") == "MASI"), {})
        masi20_obj = next((i for i in indices_raw if i.get("index_code") == "MSI20"), {})
        stocks_raw = r_tick.json().get("data", {}).get("values", [])

        clean_stocks = []

        def extract_price(stock_dict):
            """Extract real price from BVC API - field_cours_courant is the live price."""
            # Ordered priority: cours_courant (live) → last_traded → cours_ajuste → opening → closing
            price_fields = [
                "field_cours_courant",      # ← PRIMARY: live current price
                "field_last_traded_price",  # last traded
                "field_cours_ajuste",       # adjusted price
                "field_dynamic_reference_price",
                "field_opening_price",
                "field_closing_price",
                "field_static_reference_price",
            ]
            for k in price_fields:
                v = stock_dict.get(k)
                if v in (None, "", "None", [], 0, "0", "0.0000000000", "-"):
                    continue
                try:
                    val = float(str(v).replace(",", ".").replace("\xa0", "").replace(" ", "").strip())
                    if val > 0:
                        return val
                except (ValueError, TypeError):
                    continue
            return 0

        for s in stocks_raw:
            try:
                price = extract_price(s)
                clean_stocks.append({
                    "ticker": s.get("ticker"),
                    "name": s.get("label"),
                    "price": round(price, 2),
                    "change": float(str(s.get("field_var_veille", "0")).replace(",", ".")),
                })
            except Exception:
                continue

        gainers = sorted(clean_stocks, key=lambda x: x["change"], reverse=True)[:5]
        losers = sorted(clean_stocks, key=lambda x: x["change"])[:5]
        up = len([s for s in clean_stocks if s["change"] > 0])
        down = len([s for s in clean_stocks if s["change"] < 0])

        return jsonify({
            "masi": {"val": masi_obj.get("field_index_value", "---"), "var": masi_obj.get("field_var_veille", "0")},
            "masi20": {"val": masi20_obj.get("field_index_value", "---"), "var": masi20_obj.get("field_var_veille", "0")},
            "stats": {"up": up, "down": down},
            "gainers": gainers, "losers": losers,
        })
    except Exception as e:
        print(f"ERROR DASHBOARD: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/portfolio-prices", methods=["POST"])
def get_portfolio_prices():
    try:
        data = request.json or {}
        requested = data.get("tickers", [])
        if not requested:
            return jsonify({}), 200

        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Referer": "https://www.casablanca-bourse.com/",
        }
        url_tick = "https://www.casablanca-bourse.com/api/proxy/fr/api/bourse/dashboard/ticker?marche=59&class[0]=25"
        r = c_requests.get(url_tick, headers=headers, impersonate="chrome120", verify=False)
        if r.status_code != 200:
            return jsonify({"error": "Impossible de récupérer les prix"}), 503

        stocks_raw = r.json().get("data", {}).get("values", [])
        result = {}
        # Build lowercase lookup: our DB tickers are full names (e.g. "Aradei Capital")
        # but Casablanca Bourse uses codes (e.g. "ARD") — match against both
        req_lower = {r.lower(): r for r in requested}
        for s in stocks_raw:
            ticker = s.get("ticker", "")
            label = s.get("label", "")
            # Try to match this API stock against one of our requested names
            matched = None
            if ticker in requested:
                matched = ticker
            elif label in requested:
                matched = label
            elif ticker.lower() in req_lower:
                matched = req_lower[ticker.lower()]
            elif label.lower() in req_lower:
                matched = req_lower[label.lower()]

            if matched and matched not in result:
                try:
                    # Same priority as dashboard: cours_courant = live price
                    price_fields = ["field_cours_courant", "field_last_traded_price",
                                    "field_cours_ajuste", "field_dynamic_reference_price",
                                    "field_opening_price", "field_closing_price",
                                    "field_static_reference_price"]
                    price = None
                    for k in price_fields:
                        v = s.get(k)
                        if v in (None, "", "None", [], 0, "0", "0.0000000000", "-"):
                            continue
                        try:
                            val = float(str(v).replace(",", ".").replace("\xa0", "").replace(" ", "").strip())
                            if val > 0:
                                price = val
                                break
                        except (ValueError, TypeError):
                            continue
                    result[matched] = {
                        "price": price,
                        "change": float(str(s.get("field_var_veille", "0")).replace(",", ".")),
                        "name": label or ticker,
                    }
                except Exception:
                    continue
        for ticker in requested:
            if ticker not in result:
                result[ticker] = {"price": None, "change": None, "name": ticker}
        return jsonify(result)
    except Exception as e:
        print(f"ERROR PORTFOLIO PRICES: {e}")
        return jsonify({"error": str(e)}), 500


# ══════════════════════════════════════════════════════════
# MARKOWITZ PORTFOLIO OPTIMIZATION
# ══════════════════════════════════════════════════════════
@app.route("/api/optimize-portfolio", methods=["POST"])
@token_required
def optimize_portfolio_endpoint():
    try:
        data = request.json
        tickers = data.get("tickers", [])
        amount = float(data.get("amount", 100000))

        if len(tickers) < 2:
            return jsonify({"error": "Sélectionnez au moins 2 actions"}), 400
        if amount <= 0:
            return jsonify({"error": "Le montant doit être positif"}), 400

        price_data = {}
        for ticker in tickers:
            stock = Stock.query.filter(
                (Stock.ticker == ticker) | (Stock.name == ticker)
            ).first()
            if not stock:
                continue
            history = PriceHistory.query.filter_by(stock_id=stock.id)\
                .order_by(PriceHistory.date.asc()).all()
            if len(history) < 30:
                continue
            price_data[ticker] = [float(h.value) for h in history]

        if len(price_data) < 2:
            return jsonify({
                "error": f"Données insuffisantes ({len(price_data)} action(s) avec historique). "
                         f"Lancez d'abord une analyse dans 'Étude d'Action' pour chaque action afin de charger l'historique."
            }), 400

        from services.markowitz import optimize_portfolio
        result = optimize_portfolio(price_data)

        for item in result["optimal"]["allocation"]:
            item["amount"] = round(amount * item["weight"] / 100, 2)
            item["shares"] = int(amount * item["weight"] / 100 / item["last_price"]) if item["last_price"] > 0 else 0

        result["investment_amount"] = amount
        result["tickers_requested"] = tickers
        result["tickers_used"] = list(price_data.keys())
        return jsonify(result)

    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        print(f"ERROR optimize-portfolio: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Erreur d'optimisation: {str(e)}"}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)