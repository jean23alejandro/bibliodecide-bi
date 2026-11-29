"""API de BiblioDecide (solo lectura) y servidor del frontend."""
from typing import Literal

from pathlib import Path
from fastapi.staticfiles import StaticFiles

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

ESTADOS = Literal["seleccionada", "evaluada_no_seleccionada", "no_evaluable"]
_ORDEN_ESTADO = {"seleccionada": 0, "evaluada_no_seleccionada": 1, "no_evaluable": 2}


def _estado(f):
    """Estado simplificado de la categoría para el filtro del usuario."""
    if f["seleccionada"]:
        return "seleccionada"
    if f["evaluable"]:
        return "evaluada_no_seleccionada"
    return "no_evaluable"


@app.get("/api/categorias")
def categorias(
    escenario: str = Query("base"),
    p_max: float | None = Query(None, ge=0, le=1000),
    w_min: int | None = Query(None, ge=0),
    calif_min: float = Query(0, ge=0, le=5),
    estado: ESTADOS | None = Query(None),
):
    """Categorías del escenario (sin paginar) con la regla recalculada.

    La prioridad se calcula sobre el escenario completo; calif_min y estado
    solo deciden qué filas se devuelven. Cada fila incluye su posición de
    referencia (umbrales originales del escenario) y el tipo de cambio.
    """
    orig = _parametros_originales(escenario)
    n_min = orig["n_min_libros"]
    p = orig["p_max"] if p_max is None else p_max
    w = orig["w_min"] if w_min is None else w_min

    completo = ejecutar(
        SQL_REGLA, {"esc": escenario, "p_max": p, "w_min": w, "n_min": n_min}
    )
    referencia = ejecutar(
        SQL_REGLA,
        {"esc": escenario, "p_max": orig["p_max"], "w_min": orig["w_min"], "n_min": n_min},
    )
    ref = {f["clave_categoria"]: f for f in referencia}

    salida = []
    for f in completo:
        if f["calif_prom"] < calif_min:
            continue
        est = _estado(f)
        if estado and est != estado:
            continue
        r = ref[f["clave_categoria"]]
        if f["seleccionada"] and not r["seleccionada"]:
            cambio = "entra"
        elif r["seleccionada"] and not f["seleccionada"]:
            cambio = "sale"
        elif f["seleccionada"] and f["prioridad"] != r["prioridad"]:
            cambio = "cambia_posicion"
        else:
            cambio = "igual"
        salida.append({
            "clave_categoria": f["clave_categoria"],
            "categoria": f["categoria"],
            "n_libros": f["n_libros"],
            "precio_prom": round(f["precio_prom"], 4),
            "calif_prom": round(f["calif_prom"], 4),
            "work_count": f["work_count"],
            "indice_valor": round(f["indice_valor"], 4),
            "estado": est,
            "motivo": f["motivo"],
            "cumple_precio": f["cumple_precio"],
            "cumple_demanda": f["cumple_demanda"],
            "prioridad": f["prioridad"],
            "prioridad_ref": r["prioridad"],
            "seleccionada_ref": r["seleccionada"],
            "cambio": cambio,
        })

    salida.sort(key=lambda x: (
        _ORDEN_ESTADO[x["estado"]],
        x["prioridad"] or 0,
        -x["indice_valor"],
        x["categoria"],
    ))
    return {
        "escenario": escenario,
        "parametros": {"p_max": p, "w_min": w, "n_min_libros": n_min, "calif_min": calif_min},
        "originales": {"p_max": orig["p_max"], "w_min": orig["w_min"], "n_min_libros": n_min},
        "filtro_estado": estado,
        "total": len(salida),
        "categorias": salida,
    }


@app.get("/api/categorias/{clave}/libros")
def libros_de_categoria(clave: str, escenario: str = Query("base")):
    """Drill-down: libros de una categoría en un escenario (con marca de duplicado)."""
    _parametros_originales(escenario)  # 404 si el escenario no existe
    cat = ejecutar(
        """
        SELECT categoria FROM decision_categorias
        WHERE id_escenario = :esc AND clave_categoria = :clave
        """,
        {"esc": escenario, "clave": clave},
    )
    if not cat:
        raise HTTPException(
            status_code=404, detail=f"Categoría desconocida en {escenario}: {clave}"
        )
    libros = ejecutar(
        """
        SELECT book_id, ocurrencia, titulo, precio_gbp, calificacion,
               disponibilidad, es_duplicado
        FROM libros_escenario
        WHERE id_escenario = :esc AND clave_categoria = :clave
        ORDER BY precio_gbp DESC, titulo, ocurrencia
        """,
        {"esc": escenario, "clave": clave},
    )
    return {
        "escenario": escenario,
        "clave_categoria": clave,
        "categoria": cat[0]["categoria"],
        "total_filas": len(libros),
        "duplicados": sum(1 for l in libros if l["es_duplicado"]),
        "libros": libros,
    }

def _evaluar_escenario(escenario):
    """Regla con los umbrales originales del escenario (sin filtros)."""
    orig = _parametros_originales(escenario)
    filas = ejecutar(
        SQL_REGLA,
        {"esc": escenario, "p_max": orig["p_max"], "w_min": orig["w_min"],
         "n_min": orig["n_min_libros"]},
    )
    return orig, filas


def _difiere(a, b):
    if a is None or b is None:
        return a != b
    return abs(a - b) > 1e-9


@app.get("/api/comparacion")
def comparacion():
    """Base contra cada variante (umbrales originales de cada escenario)."""
    orig_b, filas_b = _evaluar_escenario("base")
    base = {f["clave_categoria"]: f for f in filas_b}
    ids = [r["id_escenario"] for r in ejecutar(
        "SELECT DISTINCT id_escenario FROM decision_categorias "
        "WHERE id_escenario <> 'base' ORDER BY id_escenario"
    )]

    variantes = []
    for esc_id in ids:
        orig_v, filas_v = _evaluar_escenario(esc_id)
        cats = []
        n_entran = n_salen = n_cambian = n_datos = 0
        for v in filas_v:
            b = base.get(v["clave_categoria"])
            if b is None:
                continue
            if v["seleccionada"] and not b["seleccionada"]:
                tipo = "entra"; n_entran += 1
            elif b["seleccionada"] and not v["seleccionada"]:
                tipo = "sale"; n_salen += 1
            elif v["seleccionada"] and b["seleccionada"] and v["prioridad"] != b["prioridad"]:
                tipo = "cambia_posicion"; n_cambian += 1
            elif any(_difiere(v[k], b[k]) for k in ("precio_prom", "calif_prom", "work_count", "n_libros")):
                tipo = "solo_datos"; n_datos += 1
            else:
                continue
            cats.append({
                "clave_categoria": v["clave_categoria"],
                "categoria": v["categoria"],
                "cambio": tipo,
                "precio_base": round(b["precio_prom"], 4),
                "precio_var": round(v["precio_prom"], 4),
                "indice_base": round(b["indice_valor"], 4),
                "indice_var": round(v["indice_valor"], 4),
                "prioridad_base": b["prioridad"],
                "prioridad_var": v["prioridad"],
                "n_libros_base": b["n_libros"],
                "n_libros_var": v["n_libros"],
            })
        orden = {"entra": 0, "sale": 1, "cambia_posicion": 2, "solo_datos": 3}
        cats.sort(key=lambda c: (orden[c["cambio"]],
                                 c["prioridad_var"] or c["prioridad_base"] or 999,
                                 c["categoria"]))
        total = n_entran + n_salen + n_cambian
        variantes.append({
            "escenario": esc_id,
            "parametros": {"p_max": orig_v["p_max"], "w_min": orig_v["w_min"],
                           "n_min_libros": orig_v["n_min_libros"]},
            "kpis": _resumen(filas_v),
            "afectadas": {"entran": n_entran, "salen": n_salen,
                          "cambian_posicion": n_cambian, "solo_datos": n_datos,
                          "total": total},
            "decision_alterada": total > 0,
            "categorias": cats,
        })
    return {
        "base": {"escenario": "base",
                 "parametros": {"p_max": orig_b["p_max"], "w_min": orig_b["w_min"],
                                "n_min_libros": orig_b["n_min_libros"]},
                 "kpis": _resumen(filas_b)},
        "variantes": variantes,
    }

@app.get("/api/sensibilidad")
def sensibilidad(
    escenario: str = Query("base"),
    w_min: int | None = Query(None, ge=0),
    calif_min: float = Query(0, ge=0, le=5),
):
    """Seleccionadas según P_MAX (25 a 50, paso 0,5), con W_MIN indicado o el original."""
    orig = _parametros_originales(escenario)
    w = orig["w_min"] if w_min is None else w_min
    filas = _evaluar(escenario, orig["p_max"], w, orig["n_min_libros"], calif_min)
    evaluables = [f for f in filas if f["evaluable"]]
    puntos = []
    for i in range(50, 101):
        p = i / 2
        n = sum(1 for f in evaluables if f["precio_prom"] <= p and f["work_count"] >= w)
        puntos.append({"p_max": p, "seleccionadas": n})
    return {
        "escenario": escenario,
        "w_min": w,
        "p_max_original": orig["p_max"],
        "evaluadas": len(evaluables),
        "puntos": puntos,
    }

FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")