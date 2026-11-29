"use strict";

// Usa estado, $, num, pct, celda, crearTarjeta, getJSON, nombreEscenario (app.js) y mostrar, dibujar (graficos.js).
const ETQ_CAMBIO = {
  entra: "Entra a la lista",
  sale: "Sale de la lista",
  cambia_posicion: "Cambia de posición",
  solo_datos: "Cambian los datos, misma decisión",
};
const CLASE_CAMBIO = {
  entra: "bg-green-100 text-green-800 border-green-300",
  sale: "bg-red-100 text-red-800 border-red-300",
  cambia_posicion: "bg-blue-100 text-blue-800 border-blue-300",
  solo_datos: "bg-slate-100 text-slate-700 border-slate-300",
};
let compDatos = null;

const posTxt = (v) => (v === null || v === undefined ? "—" : `n.º ${v}`);

function renderComparacion() {
  if (!compDatos) return;
  const id = $("sel-variante").value;
  const v = compDatos.variantes.find((x) => x.escenario === id);
  if (!v) return;
  const b = compDatos.base;
  const a = v.afectadas;
  $("comp-error").classList.add("hidden");

  const tarjetas = [
    { titulo: "Seleccionadas", valor: `${num(b.kpis.seleccionadas)} → ${num(v.kpis.seleccionadas)}`,
      nota: `Base → ${nombreEscenario(id)}` },
    { titulo: "Cumplimiento", valor: `${pct(b.kpis.cumplimiento_pct)} → ${pct(v.kpis.cumplimiento_pct)}`,
      nota: "Seleccionadas sobre evaluadas" },
    { titulo: "Índice de valor medio",
      valor: `${num(b.kpis.indice_valor_medio, 4)} → ${num(v.kpis.indice_valor_medio, 4)}`,
      nota: "De las seleccionadas" },
    { titulo: "Categorías afectadas", valor: num(a.total),
      nota: `Entran ${a.entran} · salen ${a.salen} · cambian de puesto ${a.cambian_posicion}` },
  ];
  $("comp-resumen").replaceChildren(...tarjetas.map(crearTarjeta));

  const info = estado.escenarios.find((e) => e.id_escenario === id);
  const msg = $("comp-mensaje");
  if (a.total === 0 && a.solo_datos === 0) {
    msg.textContent =
      `0 diferencias frente a la base: la decisión se conserva.` +
      (info ? ` El escenario tiene ${num(info.filas_libros)} filas, ${num(info.duplicados)} duplicado(s) y ${num(info.libros_unicos)} libros únicos.` : "");
    msg.classList.remove("hidden");
  } else {
    msg.classList.add("hidden");
  }

  // Gráfico: posición en la lista, base vs. variante
  const filas = v.categorias
    .filter((c) => c.prioridad_base !== null || c.prioridad_var !== null)
    .sort((x, y) => (x.prioridad_var ?? x.prioridad_base) - (y.prioridad_var ?? y.prioridad_base));
  mostrar("graf-comparacion", "vacio-comparacion", filas.length > 0, Math.max(240, filas.length * 38 + 100));
  if (filas.length) {
    dibujar("graf-comparacion", {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { top: 0 },
      grid: { left: 8, right: 24, top: 36, bottom: 40, containLabel: true },
      xAxis: { type: "value", min: 0, minInterval: 1, name: "Posición en la lista (1 = primera)",
               nameLocation: "middle", nameGap: 28 },
      yAxis: { type: "category", data: filas.map((c) => c.categoria), inverse: true, axisLabel: { interval: 0 } },
      series: [
        { name: "Base", type: "bar", itemStyle: { color: "#94a3b8" }, data: filas.map((c) => c.prioridad_base) },
        { name: nombreEscenario(id), type: "bar", itemStyle: { color: "#2563eb" }, data: filas.map((c) => c.prioridad_var) },
      ],
    });
  }

  // Tabla con los valores que explican la diferencia
  $("comp-cuerpo").replaceChildren(
    ...v.categorias.map((c) => {
      const tr = document.createElement("tr");
      tr.className = "border-b border-slate-100";
      tr.append(celda(c.categoria, "font-medium"));
      const td = document.createElement("td");
      td.className = "py-2 pr-3";
      const s = document.createElement("span");
      s.className = `inline-block border rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${CLASE_CAMBIO[c.cambio]}`;
      s.textContent = ETQ_CAMBIO[c.cambio];
      td.append(s);
      tr.append(td);
      tr.append(celda(posTxt(c.prioridad_base), "text-right"));
      tr.append(celda(posTxt(c.prioridad_var), "text-right"));
      tr.append(celda(num(c.precio_base, 4), "text-right"));
      tr.append(celda(num(c.precio_var, 4), "text-right"));
      tr.append(celda(num(c.indice_base, 4), "text-right"));
      tr.append(celda(num(c.indice_var, 4), "text-right pr-0"));
      return tr;
    })
  );
}

async function cargarComparacion() {
  try {
    compDatos = await getJSON("/api/comparacion");
    const sel = $("sel-variante");
    const previa = sel.value;
    sel.replaceChildren(
      ...compDatos.variantes.map((v) => {
        const o = document.createElement("option");
        o.value = v.escenario;
        o.textContent = nombreEscenario(v.escenario);
        return o;
      })
    );
    if (previa) sel.value = previa;
    renderComparacion();
  } catch (err) {
    $("comp-error").textContent = `No se pudo cargar la comparación. ${err.message}`;
    $("comp-error").classList.remove("hidden");
  }
}
