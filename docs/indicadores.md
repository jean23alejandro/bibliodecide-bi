# Diccionario de KPI de BiblioDecide

**Responsable de todos los indicadores:** Coordinación de adquisiciones.
**Tabla fuente:** `decision_categorias` (una fila = una categoría en un escenario).
**Granularidad:** categoría por escenario (50 categorías por escenario).
**Regla general:** todos los KPI se calculan sobre el escenario activo, con los umbrales activos del simulador y los filtros aplicados.

## KPI 1. Categorías evaluadas
| Campo | Definición |
|---|---|
| Significado | Categorías que cumplen las condiciones mínimas para ser comparadas |
| Fórmula | COUNT(categorías con evaluable = true), con n_libros >= N_MIN_LIBROS |
| Unidad | Número de categorías |
| Granularidad y filtros | Categoría. Escenario, umbral N_MIN_LIBROS y filtros activos |
| Referencia | Escenario base |
| Dirección esperada | Neutral (describe la base del análisis) |
| Interpretación | Cuántas categorías tienen datos suficientes para decidir |
| Acción | Si es bajo, revisar el N_MIN_LIBROS o ampliar la fuente antes de decidir |

## KPI 2. Categorías seleccionadas
| Campo | Definición |
|---|---|
| Significado | Categorías que cumplen la regla de decisión |
| Fórmula | COUNT(evaluable AND precio_prom <= P_MAX AND work_count >= W_MIN) |
| Unidad | Número de categorías |
| Granularidad y filtros | Categoría. Escenario, P_MAX, W_MIN, N_MIN_LIBROS y filtros activos |
| Referencia | Selección con los umbrales originales del escenario |
| Dirección esperada | Depende del presupuesto (más no siempre es mejor) |
| Interpretación | Tamaño de la lista priorizada que se debe financiar |
| Acción | Ajustar los umbrales hasta que la lista sea compatible con el presupuesto |

## KPI 3. Cumplimiento
| Campo | Definición |
|---|---|
| Significado | Proporción de categorías evaluadas que resultan seleccionadas |
| Fórmula | seleccionadas / evaluadas x 100 |
| Unidad | Porcentaje (%) |
| Granularidad y filtros | Categoría. Los mismos que KPI 1 y KPI 2 |
| Referencia | Cumplimiento con los umbrales originales |
| Dirección esperada | Intermedio: cerca de 0 % no discrimina, cerca de 100 % no prioriza |
| Interpretación | Qué tan exigente es la regla |
| Acción | Endurecer o relajar umbrales según la exigencia buscada |

## KPI 4. Índice de valor medio de las seleccionadas
| Campo | Definición |
|---|---|
| Significado | Calidad percibida por unidad de costo de las categorías priorizadas |
| Fórmula | AVG(indice_valor) de las seleccionadas, con indice_valor = calif_prom / precio_prom x 10 |
| Unidad | Puntos de índice (calificación 1-5 por libra esterlina x 10) |
| Granularidad y filtros | Categoría. Escenario, umbrales y filtros activos |
| Referencia | Valor con los umbrales originales |
| Dirección esperada | Más alto es mejor |
| Interpretación | Si al relajar la regla se incorporan categorías de menor valor |
| Acción | Evitar ampliar la lista si el índice medio cae de forma importante |

## KPI 5. Categorías afectadas vs. referencia
| Campo | Definición |
|---|---|
| Significado | Categorías que entran, salen o cambian de posición respecto a la referencia |
| Fórmula | entran + salen + cambian de posición, comparando contra la referencia |
| Unidad | Número de categorías |
| Granularidad y filtros | Categoría. Escenario activo y umbrales activos |
| Referencia | Escenario base si se analiza una variante. Umbrales originales del mismo escenario si se usa el simulador |
| Dirección esperada | Más bajo indica una decisión más estable |
| Interpretación | Qué tan robusta es la decisión ante un cambio de datos o de umbrales |
| Acción | Si es alto, validar los datos que cambiaron antes de comprar |

## Filtros (slice y dice)
| Filtro | Valores | Operación OLAP |
|---|---|---|
| Escenario | base, prueba1_altera, prueba2_conserva | Slice (fija una variante) |
| Estado de la categoría | Seleccionada, evaluable no seleccionada, no evaluable | Dice (restringe por una dimensión) |
| Calificación promedio mínima | 0 a 5 | Dice (restringe por una medida) |
| Selección de una categoría | Una de las 50 | Drill-down (de categoría a libros) |
| Volver a la vista general | Restablece filtros | Roll-up (de libros a categorías) |

Los umbrales P_MAX y W_MIN pertenecen al simulador y no son filtros: no restringen la vista, sino que recalculan la decisión.