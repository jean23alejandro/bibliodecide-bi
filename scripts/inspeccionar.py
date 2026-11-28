"""Inspección de la estructura y de los nulos de decision_categorias (solo lectura)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.db import ejecutar


def mostrar(titulo, sql):
    print(f"\n=== {titulo} ===")
    for fila in ejecutar(sql):
        print(fila)


mostrar(
    "Columnas y tipos",
    """
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_name = 'decision_categorias'
    ORDER BY ordinal_position
    """,
)

mostrar(
    "Combinaciones de banderas y nulos (escenario base)",
    """
    SELECT evaluable, es_relleno, sin_cobertura_b,
           count(*) AS filas,
           count(precio_prom) AS con_precio,
           count(calif_prom) AS con_calif,
           count(work_count) AS con_work,
           count(indice_valor) AS con_indice
    FROM decision_categorias
    WHERE id_escenario = 'base'
    GROUP BY 1, 2, 3
    ORDER BY 1, 2, 3
    """,
)

mostrar(
    "Textos de motivo (escenario base)",
    """
    SELECT motivo, count(*) AS filas
    FROM decision_categorias
    WHERE id_escenario = 'base'
    GROUP BY 1
    ORDER BY 2 DESC
    """,
)