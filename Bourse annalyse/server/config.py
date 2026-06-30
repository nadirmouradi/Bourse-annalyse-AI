# config.py
# Kanقraw l configuration mn fichier .env bach ma nخبيوش les secrets f l code.
import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # Ila ma kan walou f .env, kanستعملوا SQLite (sahla l développement).
    # F production: postgresql://user:password@localhost:5432/bourse_db
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "sqlite:///bourse.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # L clé dial Groq khassha tji mn .env (machi hardcodée f l code!)
    GROQ_API_KEY = os.getenv("GROQ_API_KEY")

    # Clé l JWT / sessions
    SECRET_KEY = os.getenv("SECRET_KEY", "change-moi-en-production")
