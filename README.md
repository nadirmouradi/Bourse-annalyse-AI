# 📊 Bourse Analyse

**Plateforme Intelligente d'Aide à la Décision pour l'Investissement en Bourse du Maroc**

Application web gratuite et trilingue (FR/AR/EN) qui permet à tout investisseur d'analyser les actions de la Bourse de Casablanca (BVC) grâce à l'Intelligence Artificielle, aux indicateurs techniques et à la théorie moderne du portefeuille de Markowitz.

---

## 🎯 Aperçu

La Bourse de Casablanca compte plus de 74 sociétés cotées, mais l'investisseur individuel marocain dispose de très peu d'outils accessibles pour analyser ces actions — les solutions professionnelles comme Bloomberg Terminal coûtent jusqu'à 24 000$/an. **Bourse Analyse** répond à ce problème en centralisant trois niveaux d'analyse complémentaires, une optimisation de portefeuille automatisée, et une interface entièrement gratuite.

---

## ✨ Fonctionnalités

### 🔐 Authentification
- Inscription sécurisée avec vérification par code OTP envoyé par email
- Connexion par token JWT (7 jours)
- Réinitialisation de mot de passe en plusieurs étapes

### 📈 Dashboard
- Indices MASI & MSI20 en temps réel
- Top 5 hausses / Top 5 baisses du jour
- Commentaire de marché généré par IA (Market Pulse)

### 🔍 Étude d'Action — 3 niveaux d'analyse
- **Analyse IA** : Rapport expert généré par LLaMA 3.3 70B (via Groq) — signal, score de confiance, forces et risques
- **Analyse Technique** : RSI, MACD, Bandes de Bollinger, Moyennes Mobiles avec score composite
- **Prédiction ML** : Comparaison automatique de 3 modèles (Ridge Regression, Gradient Boosting, Holt-Winters) avec sélection du meilleur par RMSE
- Export des données historiques en Excel

### 💼 Portefeuille — Théorie de Markowitz
- Optimisation d'allocation par algorithme SLSQP (scipy)
- Calcul du rendement attendu, de la volatilité et du ratio de Sharpe
- Visualisation de la frontière efficiente
- Sauvegarde et suivi de plusieurs scénarios de portefeuille

---

## 🛠️ Stack Technique

| Côté | Technologies |
|---|---|
| **Frontend** | React 18, Vite, TailwindCSS, Recharts |
| **Backend** | Flask, Python 3, SQLAlchemy |
| **Base de données** | SQLite (développement) / PostgreSQL (production) |
| **Intelligence Artificielle** | LLaMA 3.3 70B via Groq API |
| **Machine Learning** | scikit-learn (Ridge, Gradient Boosting), statsmodels (Holt-Winters) |
| **Optimisation** | scipy (SLSQP — Markowitz) |
| **Données financières** | medias24.com, casablanca-bourse.com (via curl_cffi) |
| **Authentification** | JWT, bcrypt, SMTP (envoi OTP) |

---

## 📁 Structure du projet

```
Bourse/
├── client/          # Frontend React
│   ├── src/
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── api.js
│   └── package.json
│
└── server/          # Backend Flask
    ├── services/    # Modules d'analyse (technical, prediction, markowitz)
    ├── app.py       # Point d'entrée + routes API
    ├── models.py    # Modèles SQLAlchemy
    ├── database.py
    └── requirements.txt
```

---

## 🚀 Installation

### Prérequis
- Node.js 18+
- Python 3.10+

### Backend
```bash
cd server
pip install -r requirements.txt
cp env.example .env   # puis renseigner les variables (API keys, SMTP...)
python app.py
```

### Frontend
```bash
cd client
npm install
npm run dev
```

---

## 🔑 Variables d'environnement

Créer un fichier `.env` dans `server/` à partir de `env.example` :

```
GROQ_API_KEY=
SMTP_USER=
SMTP_PASSWORD=
SECRET_KEY=
DATABASE_URL=
```

---

## 📚 Contexte académique

Projet de Fin d'Études — Master IICIA (Ingénierie Informatique, Cybersécurité & IA)
Université Ibn Tofaïl — Faculté des Sciences de Kénitra

**Réalisé par :** Nadir Mouradi
**Encadré par :** Pr. Jalal Laassiri
**Année universitaire :** 2025 — 2026

---

## ⚠️ Avertissement

Cette plateforme est un outil d'aide à la décision basé sur des données historiques et des modèles statistiques. Les analyses fournies (signaux IA, prédictions ML, optimisation de portefeuille) ne constituent en aucun cas un conseil financier professionnel. Les performances passées ne garantissent pas les résultats futurs.
