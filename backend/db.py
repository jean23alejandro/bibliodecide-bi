"""Conexión a PostgreSQL (Neon) para BiblioDecide.

- La cadena de conexión se lee del archivo .env (nunca va al frontend ni al repositorio).
- pool_pre_ping y pool_recycle evitan errores cuando Neon suspende la base (~5 min).
- Todas las consultas se ejecutan en modo solo lectura: ninguna simulación
  puede modificar los datos almacenados.
"""
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    raise RuntimeError("Falta DATABASE_URL en el archivo .env")

# SQLAlchemy 2.x usa por defecto psycopg (v3) con "postgresql://".
# Aquí está instalado psycopg2, así que se fuerza ese driver.
if DB_URL.startswith("postgresql://"):
    DB_URL = DB_URL.replace("postgresql://", "postgresql+psycopg2://", 1)

engine = create_engine(DB_URL, pool_pre_ping=True, pool_recycle=240)


def ejecutar(sql: str, params: dict | None = None) -> list[dict]:
    """Ejecuta una consulta parametrizada en modo solo lectura y devuelve filas como diccionarios."""
    with engine.connect().execution_options(postgresql_readonly=True) as conn:
        resultado = conn.execute(text(sql), params or {})
        return [dict(fila._mapping) for fila in resultado]