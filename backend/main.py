"""API de BiblioDecide (solo lectura) y servidor del frontend."""
from fastapi import FastAPI

from backend.db import ejecutar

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