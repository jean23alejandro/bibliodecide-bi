"use strict";

const COLOR_ESTADO = {
  seleccionada: "#16a34a",
  evaluada_no_seleccionada: "#d97706",
};
const ETQ_ESTADO = {
  seleccionada: "Seleccionada",
  evaluada_no_seleccionada: "Evaluada, no seleccionada",
  no_evaluable: "No evaluable",
};
const ORDEN_MOTIVO = [
  "seleccionada", "poca demanda", "precio alto", "precio alto y poca demanda",
  "pocos libros", "sin cobertura", "relleno de la tienda",
];
const COLOR_MOTIVO = {
  "seleccionada": "#16a34a",
  "poca demanda": "#b45309",
  "precio alto": "#ea580c",
  "precio alto y poca demanda": "#b91c1c",
  "pocos libros": "#64748b",
  "sin cobertura": "#334155",
  "relleno de la tienda": "#1e293b",
};

const instancias = {};
let evBarras = [];
const gid = (id) => document.getElementById(id);
const nf = (d) => new Intl.NumberFormat("es-EC", { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function graficoEn(idDiv) {
  if (!instancias[idDiv]) {
    const ch = echarts.init(gid(idDiv));
    if (idDiv === "graf-barras") {
      ch.on("click", (p) => {
        const c = evBarras[p.dataIndex];
        if (c) abrirCategoria(c.clave_categoria);
      });
    }
    if (idDiv === "graf-dispersion") {
      ch.on("click", (p) => {
        if (p.data && p.data.c) abrirCategoria(p.data.c.clave_categoria);
      });
    }
    instancias[idDiv] = ch;
  }
  return instancias[idDiv];
}

// Muestra el gráfico o el mensaje de vacío (el div se muestra ANTES de iniciar ECharts)
function mostrar(idDiv, idVacio, hay, alto) {
  gid(idDiv).classList.toggle("hidden", !hay);
  gid(idVacio).classList.toggle("hidden", hay);
  if (hay && alto) gid(idDiv).style.height = `${alto}px`;
  if (!hay && instancias[idDiv]) instancias[idDiv].clear();
}

function dibujar(idDiv, opcion) {
  const ch = graficoEn(idDiv);
  ch.setOption(opcion, true);
  ch.resize();
}

function tooltipCategoria(c) {
  return (
    `<strong>${esc(c.categoria)}</strong><br>` +
    `Estado: ${ETQ_ESTADO[c.estado]}<br>` +
    `Motivo: ${esc(c.motivo)}<br>` +
    `Índice de valor: ${nf(4).format(c.indice_valor)}<br>` +
    `Precio prom.: £${nf(2).format(c.precio_prom)}<br>` +
    `Calificación: ${nf(2).format(c.calif_prom)}<br>` +
    `Obras: ${nf(0).format(c.work_count)}<br>` +
    `Libros: ${nf(0).format(c.n_libros)}`
  );
}

// ---------- 1. Barras ordenadas por índice de valor ----------
function renderBarras(filas) {
  const ev = filas
    .filter((c) => c.estado !== "no_evaluable")
    .sort((a, b) => b.indice_valor - a.indice_valor || a.categoria.localeCompare(b.categoria));
    evBarras = ev;
  mostrar("graf-barras", "vacio-barras", ev.length > 0, Math.max(320, ev.length * 24 + 90));
  if (!ev.length) return;

  const serie = (est) => ({
    name: ETQ_ESTADO[est],
    type: "bar",
    stack: "indice",
    itemStyle: { color: COLOR_ESTADO[est] },
    data: ev.map((c) => (c.estado === est ? c.indice_valor : null)),
  });
  dibujar("graf-barras", {
    tooltip: { trigger: "item", formatter: (p) => tooltipCategoria(ev[p.dataIndex]) },
    legend: { top: 0 },
    grid: { left: 8, right: 24, top: 36, bottom: 40, containLabel: true },
    xAxis: {
      type: "value", min: 0, name: "Índice de valor (calificación / precio × 10)",
      nameLocation: "middle", nameGap: 28,
    },
    yAxis: { type: "category", data: ev.map((c) => c.categoria), inverse: true, axisLabel: { interval: 0 } },
    series: [serie("seleccionada"), serie("evaluada_no_seleccionada")],
  });
}

// ---------- 2. Dispersión precio vs. obras (eje Y logarítmico) con umbrales ----------
function renderDispersion(filas, par) {
  const ev = filas.filter((c) => c.estado !== "no_evaluable" && c.work_count > 0);
  mostrar("graf-dispersion", "vacio-dispersion", ev.length > 0);
  if (!ev.length) return;
// Los ejes siempre incluyen los umbrales, aunque queden fuera de los datos
  const precios = ev.map((c) => c.precio_prom).concat(par.p_max);
  const obras = ev.map((c) => c.work_count).concat(par.w_min);
  const xMin = Math.floor(Math.min(...precios)) - 1;
  const xMax = Math.ceil(Math.max(...precios)) + 1;
  const yMin = 10 ** Math.floor(Math.log10(Math.min(...obras)));
  const yMax = 10 ** Math.ceil(Math.log10(Math.max(...obras)));

  const serie = (est) => ({
    name: ETQ_ESTADO[est],
    type: "scatter",
    symbolSize: 12,
    itemStyle: { color: COLOR_ESTADO[est], opacity: 0.85 },
    data: ev.filter((c) => c.estado === est).map((c) => ({ value: [c.precio_prom, c.work_count], c })),
  });
  const umbrales = {
    name: "Umbrales", type: "scatter", data: [], silent: true,
    markLine: {
      silent: true, symbol: "none",
      lineStyle: { type: "dashed", color: "#334155" },
        data: [
        { xAxis: par.p_max, label: { position: "end", formatter: `Precio máx. £${nf(2).format(par.p_max)}` } },
        { yAxis: par.w_min, label: { position: "insideEndTop", formatter: `Obras mín. ${nf(0).format(par.w_min)}` } },
      ],
    },
  };
  dibujar("graf-dispersion", {
    tooltip: { trigger: "item", formatter: (p) => (p.data && p.data.c ? tooltipCategoria(p.data.c) : "") },
    legend: { top: 0, data: [ETQ_ESTADO.seleccionada, ETQ_ESTADO.evaluada_no_seleccionada] },
    grid: { left: 8, right: 24, top: 64, bottom: 40, containLabel: true },
    xAxis: { type: "value", min: xMin, max: xMax, name: "Precio promedio (£)", nameLocation: "middle", nameGap: 28 },
    yAxis: { type: "log", min: yMin, max: yMax, name: "Obras (work_count, escala log)", nameLocation: "middle", nameGap: 58 },
    series: [serie("seleccionada"), serie("evaluada_no_seleccionada"), umbrales],
  });
}

// ---------- 3. Barra apilada por motivo de clasificación ----------
function renderMotivos(filas) {
  mostrar("graf-motivos", "vacio-motivos", filas.length > 0);
  gid("total-motivos").textContent = filas.length ? `(${nf(0).format(filas.length)} categorías)` : "";
  if (!filas.length) return;

  const conteo = {};
  filas.forEach((c) => { conteo[c.motivo] = (conteo[c.motivo] || 0) + 1; });
  const motivos = ORDEN_MOTIVO.filter((m) => conteo[m]);
  dibujar("graf-motivos", {
    tooltip: {
      trigger: "item",
      formatter: (p) =>
        `${esc(p.seriesName)}: ${p.value} categorías (${nf(1).format((100 * p.value) / filas.length)} %)`,
    },
    legend: { bottom: 0 },
    grid: { left: 8, right: 16, top: 8, bottom: 84, containLabel: true },
    xAxis: { type: "value", name: "Número de categorías", nameLocation: "middle", nameGap: 26 },
    yAxis: { type: "category", data: ["Categorías"], show: false },
    series: motivos.map((m) => ({
      name: m, type: "bar", stack: "total", data: [conteo[m]],
      itemStyle: { color: COLOR_MOTIVO[m] },
      label: { show: true, color: "#fff", formatter: "{c}" },
    })),
  });
}

// ---------- API pública del módulo ----------
function renderGraficos(cats, kpis) {
  const filas = cats.categorias;
  renderBarras(filas);
  renderDispersion(filas, kpis.parametros);
  renderMotivos(filas);
}

function limpiarGraficos() {
     [["graf-barras", "vacio-barras"], ["graf-dispersion", "vacio-dispersion"], ["graf-motivos", "vacio-motivos"], ["graf-sensibilidad", "vacio-sensibilidad"]]    .forEach(([d, v]) => {
      gid(d).classList.add("hidden");
      gid(v).classList.add("hidden");
      if (instancias[d]) instancias[d].clear();
    });
  gid("total-motivos").textContent = "";
}

window.addEventListener("resize", () => Object.values(instancias).forEach((c) => c.resize()));