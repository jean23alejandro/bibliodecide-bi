# Hallazgos y recomendación

Los hallazgos son descriptivos: muestran qué ocurre en los datos y con la regla, no por qué ocurre. Todas las cifras se pueden reproducir en la aplicación con el escenario y los filtros indicados, y están respaldadas por `docs/validaciones.md`.

## Hallazgo 1. La lista depende mucho del precio máximo (P_MAX)

**Situación observada.** Al mover el precio máximo, el número de categorías seleccionadas cambia mucho, mientras que la lista de 12 solo es estable a un precio concreto.

**Indicador que lo sustenta.** KPI 2 (seleccionadas), KPI 5 (afectadas) y curva «Sensibilidad al precio máximo» del simulador.

**Cifras.**

| P_MAX (W_MIN = 5.000) | Seleccionadas | Cumplimiento | Índice medio | Entran / salen / cambian |
|---|---|---|---|---|
| £33 | 3 | 9,09 % | 0,9299 | 0 / 9 / 3 |
| £35 (original) | 12 | 36,36 % | 0,8159 | 0 / 0 / 0 |
| £36 | 15 | 45,45 % | 0,8403 | 3 / 0 / 11 |

- La curva marca 3, 10, 12, 15, 17 y 20 seleccionadas con P_MAX de £33, £34, £35, £36, £38 y £40.
- A £36 entran Poetry, Spirituality y Music.
- A £33 salen 9 categorías, entre ellas Humor, la primera de la lista original (su precio promedio es £33,50).
- Con P_MAX £33 y W_MIN 10.000 quedan 2 seleccionadas (6,06 %, índice 0,9318): salen 10 y cambian de posición 2.
- Entre las 12 originales, las que tienen precio ≤ £33 son Religion (£32,57), Mystery (£31,72) y Business (£32,46). Son las 3 que sobreviven a £33 (cifra derivada de la tabla; coincide con el KPI de 3 seleccionadas).

**Escenario y filtros.** Escenario base, calificación mínima 0, estado «Todas»; solo se mueven los sliders del simulador.

**Limitaciones.**
- El índice medio sube cuando bajan las seleccionadas (0,8159 a 0,9299). Eso es un efecto de quedarse con menos categorías, no una mejora de la calidad de la selección.
- Los precios son los de Books to Scrape, una tienda ficticia con precios en libras.
- Hay solo 33 categorías evaluables.

## Hallazgo 2. Un solo precio modificado reordena la lista; un duplicado limpiado no cambia nada

**Situación observada.** En `prueba1_altera` el precio de un solo libro hace entrar a una categoría y desplaza a las demás. En `prueba2_conserva` un registro duplicado no altera la decisión después de la limpieza.

**Indicador que lo sustenta.** Vista «Comparación de escenarios» (`/api/comparacion`) y drill-down de libros.

**Cifras.**
- **prueba1_altera.** El libro 311 (A New Earth, Spirituality) pasa de £55,65 a £50,65. El precio promedio de Spirituality baja de £35,0983 a £34,2650 (6 libros) y su índice sube de 0,9497 a 0,9728.
  - Spirituality pasa de no seleccionada (precio alto) a la posición 2.
  - Las 11 categorías que estaban detrás bajan exactamente un puesto, con precio e índice idénticos a la base.
  - Seleccionadas 12 a 13, cumplimiento 36,36 % a 39,39 %, índice medio 0,8159 a 0,8279. Afectadas: 12 (entra 1, salen 0, cambian 11).
- **prueba2_conserva.** El escenario tiene 1.001 filas, 1 duplicado (book_id 182, Humor, £55,50, ocurrencia 2) y 1.000 libros únicos.
  - Resultado: 12 seleccionadas, 36,36 %, 0,8159 y 0 diferencias frente a la base.
  - Humor mantiene £33,5010 con 10 libros únicos. Sin deduplicar, su precio promedio sería 35,501, por encima del límite, y saldría de la lista.

**Escenario y filtros.** Comparación base contra cada variante, con los umbrales originales (£35 y 5.000), sin filtros.

**Limitaciones.**
- Las variantes son modificaciones de prueba hechas para el ejercicio, no eventos reales.
- Spirituality estaba a £0,0983 del límite. Un cambio de precio solo reordena la lista cuando la categoría está cerca de un umbral.
- Los escenarios son variantes independientes de los mismos datos y no se suman.

## Hallazgo 3. La categoría con mayor índice de valor queda fuera por demanda

**Situación observada.** Christian Fiction tiene el índice más alto entre las 33 categorías evaluables, pero no está seleccionada.

**Indicador que lo sustenta.** Gráfico «Valor por categoría» y tabla de detalle.

**Cifras (escenario base).**
- Christian Fiction: índice 1,2118, precio promedio £34,39, calificación 4,17, 6 libros y 1.620 obras.
- Su motivo de exclusión es «poca demanda». Cumple el precio (£34,39 ≤ £35) pero no el umbral de 5.000 obras.
- Humor, la primera seleccionada, tiene índice 1,0149, £33,50, calificación 3,40 y 28.059 obras.

**Escenario y filtros.** Escenario base, calificación mínima 0, estado «Todas».

**Limitaciones.**
- `work_count` (obras en Open Library) es un indicador indirecto de demanda. Las categorías de la tienda tienen nombres distintos en Open Library y el cruce es aproximado.
- Con solo 6 libros, el promedio de Christian Fiction es sensible a pocos títulos.
- La calificación es la de la tienda ficticia, no de lectores reales.

## Limitaciones generales

- Books to Scrape es una tienda ficticia: los hallazgos sirven para demostrar el método, no para comprar libros reales.
- No hay dimensión temporal válida, por eso la aplicación no muestra tendencias.
- 17 de las 50 categorías no son evaluables (15 por tener menos de 5 libros y 2 por ser relleno de la tienda). Quedan fuera de los KPI aunque algunas tengan índices altos, y N_MIN_LIBROS es fijo en la aplicación.
- La regla combina solo precio y demanda; no considera presupuesto total, espacio en estantería ni demanda de los usuarios de la biblioteca.
- El análisis es descriptivo: no se atribuye causalidad.

## Acción recomendada

**Acción.** Antes del cierre del ciclo de compra, la coordinación de adquisiciones debe:
1. Definir P_MAX con el presupuesto real del ciclo, y no con el valor original de £35, y presentar la lista como un rango.
2. Revisar a mano Christian Fiction antes de descartarla, por su índice (1,2118) y su calificación (4,17).
3. Confirmar los precios de las categorías cercanas al límite, como Spirituality.

**Quién.** La coordinación de adquisiciones, que es la responsable de los cinco KPI.

**Evidencia que la sustenta.**
- *Rango en lugar de lista cerrada:* las categorías con precio ≤ £33 son solo 3 (Religion, Mystery y Business); el resto de la lista depende del precio máximo elegido (Hallazgo 1).
- *Revisión de Christian Fiction:* es la evaluable con mayor índice y queda fuera solo por demanda (Hallazgo 3).
- *Confirmar precios:* un cambio de £5 en un libro movió a Spirituality de fuera de la lista a la posición 2 (Hallazgo 2).