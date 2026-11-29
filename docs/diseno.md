# Diseño de BiblioDecide

## 1. Definición del problema

| Elemento | Definición |
|---|---|
| **Aplicación** | BiblioDecide, dashboard decisional para priorizar categorías de libros |
| **Audiencia** | Coordinación de adquisiciones de una biblioteca |
| **Decisión** | ¿Qué categorías de libros priorizar con un presupuesto limitado, considerando costo, calidad percibida y demanda? |
| **Alcance** | Táctico: reparte el presupuesto de compra entre categorías |
| **Frecuencia** | Al inicio de cada ciclo de compra (por ejemplo, cada semestre) |
| **Datos** | Books to Scrape (precio y calificación) integrado con Open Library (cantidad de obras por tema) |

## 2. Preguntas de negocio

1. ¿Qué categorías cumplen la regla de decisión y en qué orden conviene priorizarlas?
2. ¿Qué tan sensible es la selección a los umbrales de precio y demanda?
3. ¿Cómo cambia la decisión cuando cambian los datos de entrada (escenarios)?
4. ¿Qué libros explican el resultado de una categoría?

## 3. Regla de decisión

Una categoría queda seleccionada si es evaluable, su precio promedio no supera P_MAX y su cantidad de obras alcanza W_MIN. Se ordena por índice de valor (calificación promedio / precio promedio x 10).

## 4. Arquitectura y datos

```
Navegador (HTML + Tailwind + ECharts)  <-->  FastAPI (/api, y sirve el frontend en /)  <-->  PostgreSQL 18 en Neon (solo lectura)
```

- **Conexión:** solo desde el servidor (`backend/db.py`), en modo de solo lectura, con `pool_pre_ping` y `pool_recycle=240` porque Neon se suspende a los 5 minutos. La cadena de conexión vive en `.env` (ignorado por Git) y nunca llega al frontend.
- **Tablas usadas:** `decision_categorias`, `libros_escenario` y `metadatos_carga`.
- **Granularidad:** `decision_categorias` tiene una fila por escenario y categoría (50 por escenario, 150 en total). `libros_escenario` tiene una fila por escenario, libro y ocurrencia (3.001 filas).
- **Sin paginar:** `/api/categorias` devuelve las 50 filas del escenario. Son pocas, y la tabla y los gráficos usan el mismo conjunto.
- **Regla en SQL parametrizada:** `backend/regla.py` recalcula la regla con los umbrales recibidos. No modifica datos.
- **Wireframe:** `docs/wireframe.png` y `docs/wireframe.html`.

| Endpoint | Uso |
|---|---|
| `/api/escenarios` | Escenarios y fecha de la última carga |
| `/api/kpis` | Los 5 KPI con umbrales y filtro de calificación |
| `/api/categorias` | Tabla y gráficos, con filtros de estado y calificación |
| `/api/categorias/{clave}/libros` | Drill-down a los libros de una categoría |
| `/api/comparacion` | Base contra cada variante (entran, salen, cambian de posición) |
| `/api/sensibilidad` | Seleccionadas según P_MAX |

## 5. Justificación de los gráficos

| Gráfico | Pregunta que responde | Por qué este tipo |
|---|---|---|
| Barras ordenadas (índice de valor) | ¿Qué categorías evaluables dan más valor por libra? | Comparar entidades por una medida; el orden se lee de un vistazo. El color separa seleccionadas de no seleccionadas. |
| Dispersión precio vs. obras | ¿Dónde caen las categorías respecto a los umbrales? | Relaciona las dos variables de la regla. El eje de obras es logarítmico porque `work_count` va de decenas a más de un millón. Las líneas dibujan P_MAX y W_MIN. |
| Barra apilada por motivo | ¿Por qué quedan fuera las categorías? | Muestra la composición de las categorías del escenario según su motivo. |
| Comparación de escenarios | ¿Qué cambia respecto a la base? | Barras agrupadas con la posición en la lista, base contra variante. |
| Curva de sensibilidad | ¿Cuánto depende la lista del precio máximo? | Muestra cómo cambian las seleccionadas al mover P_MAX. |

**Sin línea temporal:** los datos no tienen una dimensión temporal válida, y los escenarios son variantes independientes, no períodos.

## 6. Conexión con OLAP

| Operación | Interacción |
|---|---|
| Slice | Selector de escenario |
| Dice | Estado de la categoría y calificación promedio mínima |
| Drill-down | Clic en una categoría (tabla, barra o punto) para ver sus libros |
| Roll-up | «Volver a la vista general» y «Restablecer filtros» |

P_MAX y W_MIN no son filtros: son los parámetros del simulador.

## 7. Justificación del stack

FastAPI + HTML/CSS/JS sin compilación + PostgreSQL.

| Criterio | Justificación |
|---|---|
| Conectividad | SQLAlchemy con psycopg2 conecta con Neon desde el servidor; el navegador solo consume JSON. |
| Facilidad de desarrollo | Sin paso de compilación ni Node. FastAPI valida parámetros y genera `/docs`. |
| Personalización | Interfaz propia con Tailwind y ECharts (eje logarítmico, líneas de umbral). No se usa ninguna herramienta de BI. |
| Mantenibilidad | Dependencias con versión fija (`requirements.txt`). El frontend se divide en módulos: tabla, gráficos, detalle, comparación y simulador. |
| Despliegue | Un solo servicio con `uvicorn`. Docker queda como mejora posible. |

## 8. Prueba de los cinco segundos

Intención de diseño, sin validar todavía con una persona externa:
- **¿Qué ocurre?** El encabezado plantea la pregunta de negocio y muestra el escenario y la fecha de carga. Las tarjetas dicen cuántas categorías se evalúan y cuántas se seleccionan.
- **¿Qué requiere atención?** El cumplimiento, las categorías afectadas y el aviso ámbar cuando no hay resultados.
- **¿Dónde seguir?** Los filtros arriba, el simulador debajo de los KPI y el clic en cualquier categoría para ver sus libros.

## 9. Limitaciones de diseño

- No hay dimensión temporal válida, por lo que no se incluyen líneas temporales.
- Los escenarios son variantes independientes y no se suman.
- **Rendimiento (medido en F12 > Network, segunda carga):** `/api/kpis` 2,83 s, `/api/categorias` 2,83 s, `/api/sensibilidad` 1,80 s y `/api/comparacion` 6,52 s. La base está en Neon (remota), y cada petición ejecuta varias consultas. No se ha medido qué parte corresponde a la red y cuál al cálculo. Una mejora posible es reutilizar resultados entre peticiones.
- Tailwind y ECharts se cargan desde un CDN con versión fija, así que la interfaz necesita internet.