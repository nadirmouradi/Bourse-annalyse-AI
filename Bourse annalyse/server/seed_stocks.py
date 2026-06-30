
from flask import Flask
from config import Config
from database import db
from models import Stock
from notation import notation_code   


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    db.init_app(app)
    return app


def seed():
    app = create_app()
    with app.app_context():
        db.create_all()

        actions = notation_code()   
        ajoutes, existants = 0, 0

        for a in actions:
            isin = a.get("ISIN", "").strip()
            if not isin:
                continue  

            deja = Stock.query.filter_by(isin=isin).first()
            if deja:
                existants += 1
                continue

            stock = Stock(name=a["name"], isin=isin, ticker=a["name"])
            db.session.add(stock)
            ajoutes += 1

        db.session.commit()
        print(f"Seed terminé: {ajoutes} ajoutées, {existants} déjà présentes.")
        print(f"Total actions f database: {Stock.query.count()}")


if __name__ == "__main__":
    seed()
