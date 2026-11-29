# Validación de resultados

Compara lo que muestra la aplicación con SQL independiente y con lo esperado del ETL.

- **Evidencia SQL:** `database/validaciones.sql`, ejecutado con `scripts/evidencias_sql.ps1` → `docs/evidencias/validaciones_sql.txt`.
- **Evidencia API:** `scripts/evidencias_api.py` → `docs/evidencias/validaciones_api.txt`.
- `validaciones.sql` no usa `backend/regla.py`. Es una consulta escrita aparte sobre `decision_categorias`.
- En el SQL y en el KPI 5, la referencia es el mismo escenario con sus umbrales originales. Por eso vale 0 con umbrales originales.

## 7.1 Los cinco indicadores contra SQL independiente

| # | Caso | KPI 1 evaluadas | KPI 2 seleccionadas | KPI 3 cumplimiento | KPI 4 índice medio | KPI 5 entran / salen / cambian | Resultado |
|---|---|---|---|---|---|---|---|
| 1 | base, P_MAX 35, W_MIN 5.000 | 33 | 12 | 36,36 % | 0,8159 | 0 / 0 / 0 | SQL = API |
| 2 | base, P_MAX 36 | 33 | 15 | 45,45 % | 0,8403 | 3 / 0 / 11 | SQL = API |
| 3 | base, P_MAX 33 | 33 | 3 | 9,09 % | 0,9299 | 0 / 9 / 3 | SQL = API |

Condición: la regla es evaluable AND precio_prom ≤ P_MAX AND work_count ≥ W_MIN. Esperado: el valor del SQL. Observado: el valor de la API.

## 7.2 Tres escenarios contra lo esperado del ETL

| Escenario | Esperado (ETL) | Observado (SQL y API) | Resultado |
|---|---|---|---|
| base | 12 seleccionadas | 12 / 36,36 % / 0,8159 | Coincide |
| prueba1_altera | 13 seleccionadas; Spirituality entra en la posición 2 (índice 0,9728); 11 categorías bajan un puesto | 13 / 39,39 % / 0,8279. `/api/comparacion`: entra 1, salen 0, cambian 11, total 12. Spirituality: posición — → 2, precio 35,0983 → 34,2650, índice 0,9497 → 0,9728 | Coincide |
| prueba2_conserva | 12 seleccionadas, 0 diferencias frente a la base | 12 / 36,36 % / 0,8159. `/api/comparacion`: entran 0, salen 0, cambian 0, solo_datos 0, decision_alterada = False | Coincide |

Las 11 categorías que cambian de posición en prueba1 (Religion a Psychology) bajan exactamente un puesto, con precio e índice idénticos a la base.

Duplicado de prueba2: la interfaz muestra 1.001 filas, 1 duplicado y 1.000 libros únicos. En Humor aparece 1 fila duplicada (ocurrencia 2, book_id 182).

## 7.3 Simulador contra SQL equivalente

| Caso | Parámetros | SQL | API | Resultado |
|---|---|---|---|---|
| 2 | P_MAX 36 | 15 / 45,45 % / 0,8403; 3 / 0 / 11 | igual | Coincide |
| 3 | P_MAX 33 | 3 / 9,09 % / 0,9299; 0 / 9 / 3 | igual | Coincide |
| 4 | P_MAX 33 y W_MIN 10.000 | 2 / 6,06 % / 0,9318; 0 / 10 / 2 | igual | Coincide |

Curva de sensibilidad (base, W_MIN 5.000): la interfaz marca 12 seleccionadas en £35, 15 en £36 y 3 en £33, coherente con los KPI. Los umbrales viajan como parámetros de consulta y la conexión es de solo lectura (un DELETE falla con «cannot execute DELETE in a read-only transaction»).

## 7.4 Filtros y visualizaciones

| Acción | Esperado | Observado | Resultado |
|---|---|---|---|
| Base, estado «Seleccionadas» | 12 filas; los KPI no cambian | 12 filas; KPI 33 / 12 / 36,36 % / 0,8159 | Coincide |
| Base, estado «No evaluables» | 17 filas (15 «pocos libros», 2 «relleno de la tienda») | 17 filas con esos motivos; barras y dispersión en estado vacío | Coincide |
| Base, sin filtros, gráfico de motivos | 12 / 5 / 8 / 8 / 15 / 2 | igual (seleccionada, poca demanda, precio alto, precio alto y poca demanda, pocos libros, relleno) | Coincide |
| Prueba 1, estado «Seleccionadas» | 13 filas; Spirituality en la posición 2 | 13 seleccionadas; Spirituality n.º 2, índice 0,9728, £34,27 y 48.746 obras | Coincide |
| Drill-down Spirituality en Prueba 1 | «A New Earth» a £50,65 | 6 filas, 0 duplicados; promedio £34,2650 = tabla (✔) | Coincide |
| Roll-up | «Volver a la vista general» cierra el panel | Cierra y quita el resaltado | Coincide |

## 7.5 Selección sin resultados

| Acción | Esperado | Observado |
|---|---|---|
| Base, calificación mínima 5 | 0 evaluadas; cumplimiento e índice «n/d» | KPI 0 / 0 / n/d / n/d; aviso ámbar bajo los KPI. SQL caso 7: 0 evaluadas, valores nulos |
| Misma selección, estado «Todas» | Solo categorías no evaluables | 3 filas (Adult Fiction, Erotica, Novels; 1 libro, calificación 5,0, «pocos libros») y aviso sobre la tabla |
| Calificación 5 + «Seleccionadas» | Estado vacío | Tabla vacía con mensaje; barras y dispersión vacías |

## Evidencias visuales

- `screenshots/kpi_sin_resultados_calif5.webp`
- `screenshots/tabla_vacia_calif5_seleccionadas.webp`

## Limitaciones de la validación

- Con `calif_min` alto, la API calcula la prioridad sobre el escenario completo y `validaciones.sql` numera después del filtro. Los cambios de posición pueden diferir. Con `calif_min = 0` coinciden, y todos los casos validados usan 0 (salvo el caso 7, sin resultados).
- La comparación base contra variantes se valida con `/api/comparacion` y lo esperado del ETL, no con una consulta SQL cruzada.