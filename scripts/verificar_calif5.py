"""Verifica qué categorías aparecen con calif_min=5 y contrasta con /api/kpis."""
import json
import urllib.parse
import urllib.request

BASE = "http://127.0.0.1:8000"


def get(ruta, **params):
    q = urllib.parse.urlencode(params)
    with urllib.request.urlopen(f"{BASE}{ruta}?{q}") as r:
        return json.load(r)


d = get("/api/categorias", escenario="base", calif_min=5)
print("total:", d["total"])
for c in d["categorias"]:
    print(c["categoria"], "| n_libros:", c["n_libros"], "| calif:", c["calif_prom"],
          "| estado:", c["estado"], "| motivo:", c["motivo"])

print("\nCon estado=evaluada_no_seleccionada:",
      get("/api/categorias", escenario="base", calif_min=5,
          estado="evaluada_no_seleccionada")["total"])
print("Con estado=seleccionada:",
      get("/api/categorias", escenario="base", calif_min=5, estado="seleccionada")["total"])

k = get("/api/kpis", escenario="base", calif_min=5)
print("\nKPI evaluadas:", k["kpis"]["evaluadas"], "| seleccionadas:", k["kpis"]["seleccionadas"])