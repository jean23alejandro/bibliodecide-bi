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

## 4. Limitaciones de diseño

- No hay dimensión temporal válida, por lo que no se incluyen líneas temporales.
- Los escenarios son variantes independientes y no se suman.