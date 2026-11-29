"""Prueba de /api/categorias y /api/categorias/{clave}/libros (uvicorn debe estar corriendo)."""
import json
import urllib.error
import urllib.parse
import urllib.request

BASE = "http://127.0.0.1:8000"


def get(ruta, **params):
    q = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    url = f"{BASE}{ruta}" + (f"?{q}" if q else "")
    try:
        with urllib.request.urlopen(url) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def conteo(lista, campo):
    out = {}
    for x in lista:
        out[x[campo]] = out.get(x[campo], 0) + 1
    return dict(sorted(out.items()))


print("== base, sin filtros ==")
st, d = get("/api/categorias", escenario="base")
print(st, "total:", d["total"], "| estados:", conteo(d["categorias"], "estado"))
print("primera fila:", d["categorias"][0]["categoria"], d["categorias"][0]["indice_valor"],
      "prioridad", d["categorias"][0]["prioridad"])

print("\n== base, p_max=36 ==")
st, d = get("/api/categorias", escenario="base", p_max=36)
print(st, "estados:", conteo(d["categorias"], "estado"), "| cambios:", conteo(d["categorias"], "cambio"))

print("\n== base, estado=no_evaluable ==")
st, d = get("/api/categorias", escenario="base", estado="no_evaluable")
print(st, "total:", d["total"], "| motivos:", conteo(d["categorias"], "motivo"))

print("\n== base, calif_min=5 (sin resultados) ==")
st, d = get("/api/categorias", escenario="base", calif_min=5)
print(st, "total:", d["total"])

print("\n== prueba2_conserva: cambios frente a la base ==")
st, d = get("/api/categorias", escenario="prueba2_conserva")
print(st, "estados:", conteo(d["categorias"], "estado"), "| cambios:", conteo(d["categorias"], "cambio"))
humor = next(c for c in d["categorias"] if c["categoria"] == "Humor")
st, l = get(f"/api/categorias/{humor['clave_categoria']}/libros", escenario="prueba2_conserva")
print(st, "Humor:", l["total_filas"], "filas,", l["duplicados"], "duplicado(s)")

print("\n== errores esperados ==")
print(get("/api/categorias", escenario="no_existe")[0], "(404 esperado)")
print(get("/api/categorias/no_existe/libros", escenario="base")[0], "(404 esperado)")
print(get("/api/categorias", escenario="base", estado="otro")[0], "(422 esperado)")