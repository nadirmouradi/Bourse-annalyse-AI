
from datetime import datetime, date
from werkzeug.security import generate_password_hash, check_password_hash
from database import db



class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    nom = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)

    risk_profile = db.Column(db.String(20), default="modere")

    is_verified = db.Column(db.Boolean, default=False)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    portfolios = db.relationship("Portfolio", back_populates="user",
                                 cascade="all, delete-orphan")
    watchlist = db.relationship("Watchlist", back_populates="user",
                                cascade="all, delete-orphan")
    analyses = db.relationship("Analysis", back_populates="user",
                               cascade="all, delete-orphan")
    alerts = db.relationship("Alert", back_populates="user",
                             cascade="all, delete-orphan")

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "nom": self.nom,
            "email": self.email,
            "risk_profile": self.risk_profile,
            "is_verified": self.is_verified,
        }

    def __repr__(self):
        return f"<User {self.email}>"



class Stock(db.Model):
    __tablename__ = "stocks"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    isin = db.Column(db.String(20), unique=True, index=True)
    ticker = db.Column(db.String(20), index=True)
    sector = db.Column(db.String(80))  

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    prices = db.relationship("PriceHistory", back_populates="stock",
                             cascade="all, delete-orphan")
    portfolios = db.relationship("Portfolio", back_populates="stock")
    watchlist = db.relationship("Watchlist", back_populates="stock")
    analyses = db.relationship("Analysis", back_populates="stock")
    predictions = db.relationship("Prediction", back_populates="stock")
    news = db.relationship("NewsSentiment", back_populates="stock")
    alerts = db.relationship("Alert", back_populates="stock")

    def to_dict(self):
        return {"id": self.id, "name": self.name,
                "isin": self.isin, "ticker": self.ticker, "sector": self.sector}

    def __repr__(self):
        return f"<Stock {self.name} ({self.isin})>"



class PriceHistory(db.Model):
    __tablename__ = "price_history"

    id = db.Column(db.Integer, primary_key=True)
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), nullable=False, index=True)

    date = db.Column(db.Date, nullable=False)
    value = db.Column(db.Float, nullable=False)   
    volume = db.Column(db.Float)

    stock = db.relationship("Stock", back_populates="prices")

    __table_args__ = (
        db.UniqueConstraint("stock_id", "date", name="uq_stock_date"),
    )

    def to_dict(self):
        return {"date": self.date.isoformat(), "value": self.value, "volume": self.volume}


class Portfolio(db.Model):
    __tablename__ = "portfolios"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), nullable=False)

    quantity = db.Column(db.Float, nullable=False)
    buy_price = db.Column(db.Float, nullable=False)
    buy_date = db.Column(db.Date, default=date.today)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", back_populates="portfolios")
    stock = db.relationship("Stock", back_populates="portfolios")

    def to_dict(self):
        return {
            "id": self.id,
            "stock": self.stock.to_dict() if self.stock else None,
            "quantity": self.quantity,
            "buy_price": self.buy_price,
            "buy_date": self.buy_date.isoformat() if self.buy_date else None,
        }



class Watchlist(db.Model):
    __tablename__ = "watchlist"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), nullable=False)
    added_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", back_populates="watchlist")
    stock = db.relationship("Stock", back_populates="watchlist")

    __table_args__ = (
        db.UniqueConstraint("user_id", "stock_id", name="uq_user_stock_watch"),
    )



class Analysis(db.Model):
    __tablename__ = "analyses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), index=True)  # nullable
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), nullable=False)

    signal = db.Column(db.String(10))       # ACHAT / VENTE / NEUTRE
    score = db.Column(db.String(10))        # ex: "7/10"
    justification = db.Column(db.Text)
    risque = db.Column(db.String(10))       # bas / moyen / eleve
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", back_populates="analyses")
    stock = db.relationship("Stock", back_populates="analyses")

    def to_dict(self):
        return {
            "id": self.id,
            "stock": self.stock.name if self.stock else None,
            "signal": self.signal,
            "score": self.score,
            "justification": self.justification,
            "risque": self.risque,
            "created_at": self.created_at.isoformat(),
        }



class Prediction(db.Model):
    __tablename__ = "predictions"

    id = db.Column(db.Integer, primary_key=True)
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), nullable=False, index=True)

    predicted_date = db.Column(db.Date, nullable=False)   
    predicted_value = db.Column(db.Float, nullable=False)
    model_name = db.Column(db.String(40))  
    confidence = db.Column(db.Float)        
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    stock = db.relationship("Stock", back_populates="predictions")



class NewsSentiment(db.Model):
    __tablename__ = "news_sentiment"

    id = db.Column(db.Integer, primary_key=True)
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), index=True)

    title = db.Column(db.String(300))
    source = db.Column(db.String(80))
    url = db.Column(db.String(500))
    sentiment = db.Column(db.String(10))      
    published_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    stock = db.relationship("Stock", back_populates="news")



class Alert(db.Model):
    __tablename__ = "alerts"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    stock_id = db.Column(db.Integer, db.ForeignKey("stocks.id"), nullable=False)

    target_price = db.Column(db.Float, nullable=False)
    condition = db.Column(db.String(10))  
    is_active = db.Column(db.Boolean, default=True)
    triggered_at = db.Column(db.DateTime)   
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", back_populates="alerts")
    stock = db.relationship("Stock", back_populates="alerts")



class VerificationCode(db.Model):
    __tablename__ = "verification_codes"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), nullable=False, index=True)
    code = db.Column(db.String(6), nullable=False)
    purpose = db.Column(db.String(20), nullable=False)   # 'signup' wla 'reset'
    expires_at = db.Column(db.DateTime, nullable=False)
    used = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
