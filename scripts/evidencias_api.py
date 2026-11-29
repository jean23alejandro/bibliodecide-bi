"""Evidencia de la API para los mismos casos que database/validaciones.sql (uvicorn debe estar corriendo)."""
import json
import urllib.parse
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8000"
SALIDA = Path("docs/evidencias/validaciones_api.txt")


def get(ruta, **params):
    q = urllib.parse.urlencode(params)
    with urllib.request.urlopen(f"{BASE}{ruta}?{q}") as r:
        return json.load(r)


CASOS = [
    ("1. base, umbrales originales", dict(escenario="base")),
    ("2. base, P_MAX 36", dict(escenario="base", p_max=36)),
    ("3. base, P_MAX 33", dict(escenario="base", p_max=33)),
    ("4. base, P_MAX 33 y W_MIN 10000", dict(escenario="base", p_max=33, w_min=10000)),
    ("5. prueba1_altera, originales", dict(escenario="prueba1_altera")),
    ("6. prueba2_conserva, originales", dict(escenario="prueba2_conserva")),
    ("7. base, calif_min 5 (sin resultados)", dict(escenario="base", calif_min=5)),
]

lineas = ["Evidencia de la API (/api/kpis, /api/comparacion)"]
for nombre, p in CASOS:
    d = get("/api/kpis", **p)
    k, a = d["kpis"], d["afectadas"]
    lineas.append(f"\n=== {nombre} {p} ===")
    lineas.append(
        f"evaluadas={k['evaluadas']} seleccionadas={k['seleccionadas']} "
        f"cumplimiento_pct={k['cumplimiento_pct']} indice_medio={k['indice_valor_medio']} "
        f"entran={a['entran']} salen={a['salen']} cambian={a['cambian_posicion']}"
    )

c = get("/api/comparacion")
lineas.append("\n=== /api/comparacion: base contra cada variante ===")
for v in c["variantes"]:
    a = v["afectadas"]
    lineas.append(
        f"{v['escenario']}: seleccionadas={v['kpis']['seleccionadas']} entran={a['entran']} "
        f"salen={a['salen']} cambian={a['cambian_posicion']} solo_datos={a['solo_datos']} "
        f"total={a['total']} decision_alterada={v['decision_alterada']}"
    )
    for x in v["categorias"]:
        lineas.append(
            f"   {x['categoria']} | {x['cambio']} | pos {x['prioridad_base']} -> {x['prioridad_var']} | "
            f"precio {x['precio_base']} -> {x['precio_var']} | indice {x['indice_base']} -> {x['indice_var']}"
        )

SALIDA.write_text("\n".join(lineas) + "\n", encoding="utf-8")
print(f"Listo: {SALIDA}")