"""Regla de decisión de BiblioDecide, recalculada en SQL con parámetros.

evaluable   = no relleno AND con cobertura AND n_libros >= n_min
seleccionada = evaluable AND precio_prom <= p_max AND work_count >= w_min
indice_valor = calif_prom / precio_prom * 10
prioridad    = posición entre las seleccionadas (indice_valor desc, categoria asc)

Parámetros: :esc (NULL = todos los escenarios), :p_max, :w_min, :n_min.
Solo lee decision_categorias; nunca escribe.
"""

SQL_REGLA = """
WITH calc AS (
    SELECT d.id_escenario, d.clave_categoria, d.categoria,
           d.n_libros, d.precio_prom, d.calif_prom, d.work_count,
           d.es_relleno, d.sin_cobertura_b,
           (NOT d.es_relleno AND NOT d.sin_cobertura_b
              AND d.n_libros >= :n_min) AS evaluable,
           (d.precio_prom <= :p_max) AS cumple_precio,
           (d.work_count >= :w_min) AS cumple_demanda,
           d.calif_prom / d.precio_prom * 10 AS indice_valor
    FROM decision_categorias d
    WHERE CAST(:esc AS text) IS NULL OR d.id_escenario = :esc
),
sel AS (
    SELECT *,
           (evaluable AND cumple_precio AND cumple_demanda) AS seleccionada
    FROM calc
)
SELECT id_escenario, clave_categoria, categoria, n_libros, precio_prom,
       calif_prom, work_count, es_relleno, sin_cobertura_b,
       evaluable, cumple_precio, cumple_demanda, seleccionada, indice_valor,
       CASE WHEN seleccionada THEN
            row_number() OVER (PARTITION BY id_escenario, seleccionada
                               ORDER BY indice_valor DESC, categoria)
       END AS prioridad,
       CASE
         WHEN es_relleno THEN 'relleno de la tienda'
         WHEN sin_cobertura_b THEN 'sin cobertura'
         WHEN n_libros < :n_min THEN 'pocos libros'
         WHEN NOT cumple_precio AND NOT cumple_demanda THEN 'precio alto y poca demanda'
         WHEN NOT cumple_precio THEN 'precio alto'
         WHEN NOT cumple_demanda THEN 'poca demanda'
         ELSE 'seleccionada'
       END AS motivo
FROM sel
"""