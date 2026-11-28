"""Compara la regla recalculada (backend/regla.py) con las columnas guardadas por el ETL."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.db import ejecutar
from backend.regla import SQL_REGLA

print("=== Parámetros originales guardados (distintos por escenario) ===")
originales = ejecutar(
    """
    SELECT id_escenario, p_max, w_min, n_min_libros, count(*) AS filas
    FROM decision_categorias GROUP BY 1, 2, 3, 4 ORDER BY 1
    """
)
for f in originales:
    print(f)

if len({(f["p_max"], f["w_min"], f["n_min_libros"]) for f in originales}) != 1:
    sys.exit("Los parámetros originales no son únicos: revisar antes de seguir.")

p = {"esc": None, "p_max": originales[0]["p_max"],
     "w_min": originales[0]["w_min"], "n_min": originales[0]["n_min_libros"]}

JOIN = f"""
WITH r AS ({SQL_REGLA})
SELECT r.id_escenario, r.categoria,
       r.evaluable AS r_ev, d.evaluable AS d_ev,
       r.seleccionada AS r_sel, d.seleccionada AS d_sel,
       r.prioridad AS r_pri, d.prioridad AS d_pri,
       r.motivo AS r_mot, d.motivo AS d_mot,
       r.cumple_precio AS r_cp, d.cumple_precio AS d_cp,
       r.cumple_demanda AS r_cd, d.cumple_demanda AS d_cd,
       r.indice_valor AS r_idx, d.indice_valor AS d_idx
FROM r JOIN decision_categorias d
  ON d.id_escenario = r.id_escenario AND d.clave_categoria = r.clave_categoria
"""

print("\n=== Diferencias por escenario (esperado: todo 0) ===")
for f in ejecutar(
    f"""
    WITH j AS ({JOIN})
    SELECT id_escenario, count(*) AS filas,
      count(*) FILTER (WHERE r_ev  IS DISTINCT FROM d_ev)  AS dif_evaluable,
      count(*) FILTER (WHERE r_sel IS DISTINCT FROM d_sel) AS dif_seleccionada,
      count(*) FILTER (WHERE r_pri IS DISTINCT FROM d_pri) AS dif_prioridad,
      count(*) FILTER (WHERE r_mot IS DISTINCT FROM d_mot) AS dif_motivo,
      count(*) FILTER (WHERE r_cp  IS DISTINCT FROM d_cp)  AS dif_cumple_precio,
      count(*) FILTER (WHERE r_cd  IS DISTINCT FROM d_cd)  AS dif_cumple_demanda,
      count(*) FILTER (WHERE abs(r_idx - d_idx) > 1e-9)    AS dif_indice
    FROM j GROUP BY 1 ORDER BY 1
    """,
    p,
):
    print(f)

print("\n=== Ejemplos de filas con diferencia (máx. 10) ===")
ej = ejecutar(
    f"""
    WITH j AS ({JOIN})
    SELECT * FROM j
    WHERE r_ev IS DISTINCT FROM d_ev OR r_sel IS DISTINCT FROM d_sel
       OR r_pri IS DISTINCT FROM d_pri OR r_mot IS DISTINCT FROM d_mot
       OR r_cp IS DISTINCT FROM d_cp OR r_cd IS DISTINCT FROM d_cd
       OR abs(r_idx - d_idx) > 1e-9
    LIMIT 10
    """,
    p,
)
print("(ninguna)" if not ej else "")
for f in ej:
    print(f)