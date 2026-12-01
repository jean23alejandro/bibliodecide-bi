# BiblioDecide

Dashboard decisional para priorizar categorías de libros en el ciclo de compra de una biblioteca. Transforma los datos integrados en el reto ETL (Books to Scrape + Open Library) en una aplicación web interactiva con indicadores, gráficos, comparación de escenarios y un simulador de umbrales.

**Autor:** JEAN CARLOS ALEJANDRO DE LA CRUZ
**Video de demostración (5 min):** https://drive.google.com/file/d/1FZaOlLv-gFaicrI0Oho-TOpoyas_JI5s/view?usp=sharing

## Problema, audiencia y objetivo

- **Problema:** con un presupuesto limitado, ¿qué categorías de libros conviene comprar este ciclo, considerando costo, calificación percibida y demanda?
- **Audiencia:** coordinación de adquisiciones de una biblioteca. Alcance táctico; consulta al inicio de cada ciclo de compra (por ejemplo, cada semestre).
- **Objetivo de negocio:** obtener una lista priorizada de categorías, entender qué tan sensible es a los umbrales y ver cómo cambia cuando cambian los datos.

## Capturas

| Vista general | Móvil |
|---|---|
| ![Vista general](screenshots/dashboard-general.jpg) | ![Vista móvil](screenshots/dashboard-movil.jpg) |

| Simulador (P_MAX £36) | Comparación base vs. prueba 1 |
|---|---|
| ![Simulador](screenshots/simulador-p_max-36.jpg) | ![Comparación](screenshots/comparacion-prueba1.jpg) |

| Drill-down a los libros | Sin resultados (calificación 5) |
|---|---|
| ![Drill-down](screenshots/drill-down-spirituality.jpg) | ![Sin resultados](screenshots/tabla_vacia_calif5_seleccionadas.webp) |

## Tecnologías

- **Backend:** Python 3.12, FastAPI, SQLAlchemy, psycopg2.
- **Base de datos:** PostgreSQL (Neon, PostgreSQL 18).
- **Frontend:** HTML, CSS y JavaScript sin compilación; Tailwind CSS y Apache ECharts 5.5.1 desde CDN con versión fija (la interfaz necesita internet).
- No se usa ninguna herramienta de BI (Power BI, Streamlit, Dash, etc.).

## Arquitectura

```
Navegador (HTML + Tailwind + ECharts)  <-->  FastAPI (/api, y sirve el frontend en /)  <-->  PostgreSQL (solo lectura)
```

La conexión se hace solo desde el servidor, en modo de solo lectura. Las credenciales viven en `.env` (ignorado por Git) y nunca llegan al navegador. Los umbrales del simulador viajan como parámetros de consulta y no modifican la base. Detalle en [docs/diseno.md](docs/diseno.md).

## Funcionalidades

- **5 KPI:** categorías evaluadas, seleccionadas, cumplimiento, índice de valor medio y categorías afectadas frente a la referencia.
- **Filtros:** escenario, estado de la categoría y calificación promedio mínima, con identificación visible de los filtros activos y la fecha de carga.
- **Gráficos:** barras ordenadas por índice de valor, dispersión precio vs. obras (eje logarítmico, con umbrales), barras apiladas por motivo de clasificación, comparación de escenarios y curva de sensibilidad.
- **Tabla de detalle** con prioridad, estado, motivo e indicadores de cada categoría.
- **Drill-down y roll-up:** clic en una categoría (tabla, barra o punto) para ver sus libros; «Volver a la vista general» y «Restablecer filtros» regresan a la vista general.
- **Comparación de escenarios:** base contra cada variante, con las categorías que entran, salen o cambian de posición y los valores que lo explican.
- **Simulador:** dos controles (P_MAX y W_MIN) que recalculan KPI, gráficos y tabla, comparan contra los umbrales originales del escenario y se restablecen con un botón.
- **Estados de carga, error y sin resultados**, y diseño responsive.

## Regla de decisión

- Evaluable = no es relleno de la tienda, tiene cobertura en Open Library y al menos 5 libros.
- Seleccionada = evaluable, precio promedio ≤ P_MAX y obras ≥ W_MIN.
- Índice de valor = calificación promedio / precio promedio × 10. Se ordena de mayor a menor y el empate se resuelve por nombre.
- Umbrales originales: P_MAX = £35,00, W_MIN = 5.000 obras. El mínimo de 5 libros es fijo.

## Instalación y ejecución

Requisitos: Python 3.12, Git, PostgreSQL con `psql` y una base de datos PostgreSQL vacía (por ejemplo, un proyecto gratuito en Neon).

```powershell
git clone https://github.com/jean23alejandro/bibliodecide-bi.git
cd bibliodecide-bi
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

En Windows PowerShell, si el `.venv` no se activa, ejecuta una vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### Configuración

Copia la plantilla y escribe tu cadena de conexión en `.env`. No subas ese archivo.

```powershell
Copy-Item .env.example .env
```

### Inicializar la base de datos

`database/datos.sql` crea las tablas `decision_categorias`, `libros_escenario` y `metadatos_carga` y carga los tres escenarios. Ejecútalo sobre una base vacía:

```powershell
psql "TU_CADENA_DE_CONEXION" -f database/datos.sql
```
`TU_CADENA_DE_CONEXION` es la misma cadena que escribes en `.env` (la de tu propia base). No la compartas ni la subas al repositorio.

Resultado esperado: 150 filas en `decision_categorias`, 3.001 en `libros_escenario` y 3 en `metadatos_carga`.

### Ejecutar

```powershell
uvicorn backend.main:app --reload
```

Abre http://127.0.0.1:8000/. La documentación de la API está en http://127.0.0.1:8000/docs.

## Estructura del repositorio

```
backend/      API FastAPI, conexión de solo lectura y regla de decisión en SQL
frontend/     index.html y módulos JS (app, gráficos, detalle, comparación, simulador)
database/     datos.sql (datos y escenarios) y validaciones.sql (SQL independiente)
docs/         diseño, wireframe, KPI, validaciones, hallazgos y evidencias
scripts/      pruebas y generación de evidencias
screenshots/  capturas de pantalla
```

## Documentación complementaria

- [Diseño](docs/diseno.md): problema, arquitectura, justificación de gráficos, OLAP y stack.
- [Wireframe](docs/wireframe.png) ([versión HTML](docs/wireframe.html)).
- [Diccionario de KPI](docs/indicadores.md).
- [Validaciones](docs/validaciones.md): condición, esperado, observado y evidencia (SQL: `database/validaciones.sql`).
- [Hallazgos y recomendación](docs/hallazgos.md).

## Validación

Los cinco KPI se contrastan con SQL independiente. En el escenario base con los umbrales originales: 33 evaluadas, 12 seleccionadas, 36,36 % de cumplimiento y 0,8159 de índice medio. Para reproducir un caso:

```powershell
psql "TU_CADENA_DE_CONEXION" -v esc=base -v p_max=36 -v w_min=5000 -v calif_min=0 -f database/validaciones.sql
```

## Limitaciones

- Books to Scrape es una tienda ficticia: el proyecto demuestra el método, no sirve para comprar libros reales.
- Los datos no tienen dimensión temporal válida, así que no hay líneas temporales.
- Los escenarios son variantes independientes de los datos y no se suman.
- Las categorías de la tienda tienen nombres distintos en Open Library, por lo que el cruce de demanda es aproximado.
- El resultado es muy sensible a P_MAX (ver [hallazgos](docs/hallazgos.md)).