"""API de BiblioDecide (solo lectura) y servidor del frontend."""
from fastapi import FastAPI, HTTPException, Query

from backend.db import ejecutar
from backend.regla import SQL_REGLA

app = FastAPI(
    title="BiblioDecide API",
    description="Datos de decisión de compra de libros por categoría (solo lectura).",
)


@app.get("/api/escenarios")
def listar_escenarios():
    """Escenarios disponibles y fecha de la última carga (hora de Ecuador, ISO 8601)."""
    return ejecutar(
        """
        SELECT id_escenario,
               descripcion,
               filas_libros,
               libros_unicos,
               duplicados,
               to_char(cargado_en AT TIME ZONE 'America/Guayaquil',
                       'YYYY-MM-DD"T"HH24:MI:SS') || '-05:00' AS cargado_en
        FROM metadatos_carga
        ORDER BY CASE id_escenario
                   WHEN 'base' THEN 1
                   WHEN 'prueba1_altera' THEN 2
                   ELSE 3
                 END
        """
    )


def _parametros_originales(escenario: str) -> dict:
    """Umbrales originales guardados por el ETL para el escenario."""
    filas = ejecutar(
        """
        SELECT DISTINCT p_max, w_min, n_min_libros
        FROM decision_categorias
        WHERE id_escenario = :esc
        """,
        {"esc": escenario},
    )
    if not filas:
        raise HTTPException(status_code=404, detail=f"Escenario desconocido: {escenario}")
    if len(filas) > 1:
        raise HTTPException(status_code=500, detail="Parámetros originales no únicos")
    return filas[0]


def _evaluar(escenario, p_max, w_min, n_min, calif_min):
    """Aplica la regla con los umbrales dados y filtra por calificación mínima."""
    filas = ejecutar(
        SQL_REGLA,
        {"esc": escenario, "p_max": p_max, "w_min": w_min, "n_min": n_min},
    )
    return [f for f in filas if f["calif_prom"] >= calif_min]


def _resumen(filas):
    evaluadas = sum(1 for f in filas if f["evaluable"])
    sel = [f for f in filas if f["seleccionada"]]
    return {
        "evaluadas": evaluadas,
        "seleccionadas": len(sel),
        "cumplimiento_pct": round(100 * len(sel) / evaluadas, 2) if evaluadas else None,
        "indice_valor_medio": (
            round(sum(f["indice_valor"] for f in sel) / len(sel), 4) if sel else None
        ),
    }


def _afectadas(actual, referencia):
    """Entran + salen + cambian de posición respecto a la referencia."""
    ref = {f["clave_categoria"]: f for f in referencia}
    entran = salen = cambian = 0
    for f in actual:
        r = ref[f["clave_categoria"]]
        if f["seleccionada"] and not r["seleccionada"]:
            entran += 1
        elif r["seleccionada"] and not f["seleccionada"]:
            salen += 1
        elif f["seleccionada"] and r["seleccionada"] and f["prioridad"] != r["prioridad"]:
            cambian += 1
    return {"entran": entran, "salen": salen, "cambian_posicion": cambian,
            "total": entran + salen + cambian}


@app.get("/api/kpis")
def kpis(
    escenario: str = Query("base"),
    p_max: float | None = Query(None, ge=0, le=1000),
    w_min: int | None = Query(None, ge=0),
    calif_min: float = Query(0, ge=0, le=5),
):
    """Los 5 KPI del escenario con los umbrales indicados (por defecto, los originales).

    La referencia del KPI 5 es el mismo escenario con sus umbrales originales.
    """
    orig = _parametros_originales(escenario)
    n_min = orig["n_min_libros"]
    p = orig["p_max"] if p_max is None else p_max
    w = orig["w_min"] if w_min is None else w_min

    actual = _evaluar(escenario, p, w, n_min, calif_min)
    referencia = _evaluar(escenario, orig["p_max"], orig["w_min"], n_min, calif_min)

    return {
        "escenario": escenario,
        "parametros": {"p_max": p, "w_min": w, "n_min_libros": n_min, "calif_min": calif_min},
        "originales": {"p_max": orig["p_max"], "w_min": orig["w_min"], "n_min_libros": n_min},
        "kpis": _resumen(actual),
        "referencia": _resumen(referencia),
        "afectadas": _afectadas(actual, referencia),
    }