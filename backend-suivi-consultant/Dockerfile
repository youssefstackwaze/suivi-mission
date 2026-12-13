# Image backend FastAPI — Suivi de missions
# Python 3.12 (wheels binaires disponibles pour toutes les dépendances,
# aucune lib système à compiler : psycopg[binary] embarque libpq).
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Dépendances d'abord (cache Docker tant que requirements.txt ne change pas)
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Code applicatif
COPY app ./app

EXPOSE 8000

# Le schéma est créé au démarrage (lifespan de app.main) ; la base doit être
# joignable via DATABASE_URL (service "db" du docker-compose).
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
