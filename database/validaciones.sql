-- Validación independiente de los KPI de BiblioDecide (solo lectura).
-- Uso: psql <cadena> -v esc=base -v p_max=35 -v w_min=5000 -v calif_min=0 -f database/validaciones.sql
-- Los valores por defecto se definen abajo si no se pasan con -v.
\if :{?esc} \else \set esc base \endif
\if :{?p_max} \else \set p_max 35 \endif
\if :{?w_min} \else \set w_min 5000 \endif
\if :{?calif_min} \else \set calif_min 0 \endif

-- KPI 1 a 4 con umbrales activos
SELECT count(*) FILTER (WHERE NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros) AS kpi1_evaluadas,
       count(*) FILTER (WHERE NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros
                          AND precio_prom <= :p_max AND work_count >= :w_min) AS kpi2_seleccionadas,
       round(100.0 * count(*) FILTER (WHERE NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros
                          AND precio_prom <= :p_max AND work_count >= :w_min)
             / NULLIF(count(*) FILTER (WHERE NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros), 0), 2) AS kpi3_cumplimiento_pct,
       round((avg(calif_prom / precio_prom * 10) FILTER (WHERE NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros
                          AND precio_prom <= :p_max AND work_count >= :w_min))::numeric, 4) AS kpi4_indice_medio
FROM decision_categorias
WHERE id_escenario = :'esc' AND calif_prom >= :calif_min;

-- KPI 5: entran / salen frente a los umbrales originales guardados por el ETL
SELECT count(*) FILTER (WHERE act AND NOT ref) AS entran,
       count(*) FILTER (WHERE ref AND NOT act) AS salen
FROM (SELECT (NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros
              AND precio_prom <= :p_max AND work_count >= :w_min) AS act,
             seleccionada AS ref
      FROM decision_categorias
      WHERE id_escenario = :'esc' AND calif_prom >= :calif_min) t;

-- KPI 5: cambios de posición (seleccionadas en ambas situaciones con distinta posición)
SELECT count(*) AS cambian_posicion
FROM (
  SELECT clave_categoria,
         row_number() OVER (ORDER BY calif_prom/precio_prom DESC, categoria) AS pos_act
  FROM decision_categorias
  WHERE id_escenario = :'esc' AND calif_prom >= :calif_min
    AND NOT es_relleno AND NOT sin_cobertura_b AND n_libros >= n_min_libros
    AND precio_prom <= :p_max AND work_count >= :w_min
) a
JOIN (
  SELECT clave_categoria, prioridad AS pos_ref
  FROM decision_categorias
  WHERE id_escenario = :'esc' AND seleccionada AND calif_prom >= :calif_min
) r USING (clave_categoria)
WHERE a.pos_act <> r.pos_ref;