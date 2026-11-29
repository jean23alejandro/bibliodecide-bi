"use strict";

// Usa estado, $, num, pct, crearTarjeta y cargar (app.js); mostrar, dibujar y nf (graficos.js).
// Sin código suelto al final: los eventos se registran en registrarEventosSimulador(), llamada desde app.js.
const PASOS_W = [0, 100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];

function indiceW(w) {
  let mejor = 0;
  PASOS_W.forEach((v, i) => {
    if (Math.abs(v - w) < Math.abs(PASOS_W[mejor] - w)) mejor = i;
  });
  return mejor;
}

function etiquetasSliders() {
  $("val-pmax").textContent = `£${num(parseFloat($("rng-pmax").value), 2)}`;
  $("val-wmin").textContent = num(PASOS_W[parseInt($("rng-wmin").value, 10)]);
}

function renderSimulador(kpis, sens) {
  const par = kpis.parametros;
  const orig = kpis.originales;
  const k = kpis.kpis;
  const ref = kpis.referencia;
  const a = kpis.afectadas;
  estado.originales = orig;

  $("rng-pmax").value = par.p_max;
  $("rng-wmin").value = indiceW(par.w_min);
  etiquetasSliders();
  $("orig-pmax").textContent = `£${num(orig.p_max, 2)}`;
  $("orig-wmin").textContent = num(orig.w_min);

  const activo = par.p_max !== orig.p_max || par.w_min !== orig.w_min;
  const est = $("sim-estado");
  est.textContent = activo
    ? `Simulación activa: precio máximo £${num(par.p_max, 2)} y obras mínimas ${num(par.w_min)} (originales: £${num(orig.p_max, 2)} y ${num(orig.w_min)}).`
    : "Usando los umbrales originales del escenario.";
  est.className = `text-sm font-medium ${activo ? "text-blue-700" : "text-slate-600"}`;

  const tarjetas = [
    { titulo: "Seleccionadas", valor: `${num(ref.seleccionadas)} → ${num(k.seleccionadas)}`, nota: "Original → simulado" },
    { titulo: "Cumplimiento", valor: `${pct(ref.cumplimiento_pct)} → ${pct(k.cumplimiento_pct)}`, nota: "Seleccionadas sobre evaluadas" },
    { titulo: "Índice de valor medio", valor: `${num(ref.indice_valor_medio, 4)} → ${num(k.indice_valor_medio, 4)}`, nota: "De las seleccionadas" },
    { titulo: "Categorías afectadas", valor: num(a.total), nota: `Entran ${a.entran} · salen ${a.salen} · cambian de puesto ${a.cambian_posicion}` },
  ];
  $("sim-resumen").replaceChildren(...tarjetas.map(crearTarjeta));

  const nombres = (tipo) => estado.filas.filter((c) => c.cambio === tipo).map((c) => c.categoria);
  const entran = nombres("entra");
  const salen = nombres("sale");
  const partes = [];
  if (entran.length) partes.push(`Entran: ${entran.join(", ")}.`);
  if (salen.length) partes.push(`Salen: ${salen.join(", ")}.`);
  $("sim-cambios").textContent = partes.length
    ? `${partes.join(" ")} (según los filtros activos)`
    : "Ninguna categoría entra ni sale frente a los umbrales originales.";

  renderSensibilidad(sens, par, orig);
}

function renderSensibilidad(d, par, orig) {
  $("sens-nota").textContent =
    `Categorías seleccionadas según el precio máximo, con obras mínimas ${num(d.w_min)} y ${num(d.evaluadas)} evaluadas.`;
  mostrar("graf-sensibilidad", "vacio-sensibilidad", d.puntos.length > 0);
  if (!d.puntos.length) return;
  dibujar("graf-sensibilidad", {
    tooltip: {
      trigger: "axis",
      formatter: (ps) => `Precio máx. £${nf(2).format(ps[0].data[0])}: ${ps[0].data[1]} seleccionadas`,
    },
    grid: { left: 8, right: 24, top: 24, bottom: 40, containLabel: true },
    xAxis: { type: "value", min: 25, max: 50, name: "Precio máximo P_MAX (£)", nameLocation: "middle", nameGap: 28 },
    yAxis: { type: "value", min: 0, minInterval: 1, name: "Seleccionadas", nameLocation: "middle", nameGap: 36 },
    series: [{
      type: "line", step: "end", showSymbol: false, itemStyle: { color: "#16a34a" },
      data: d.puntos.map((p) => [p.p_max, p.seleccionadas]),
      markLine: {
        silent: true, symbol: "none",
        data: [
          { xAxis: orig.p_max, label: { formatter: "Original", position: "insideEndTop" }, lineStyle: { color: "#64748b", type: "dashed" } },
          { xAxis: par.p_max, label: { formatter: "Simulado", position: "insideStartTop" }, lineStyle: { color: "#2563eb" } },
        ],
      },
    }],
  });
}

function registrarEventosSimulador() {
  ["rng-pmax", "rng-wmin"].forEach((id) => $(id).addEventListener("input", etiquetasSliders));
  const aplicar = () => {
    const o = estado.originales;
    if (!o) return;
    const p = parseFloat($("rng-pmax").value);
    const w = PASOS_W[parseInt($("rng-wmin").value, 10)];
    estado.pMax = p === o.p_max ? null : p;
    estado.wMin = w === o.w_min ? null : w;
    cargar();
  };
  ["rng-pmax", "rng-wmin"].forEach((id) => $(id).addEventListener("change", aplicar));
  $("btn-restablecer-sim").addEventListener("click", () => {
    estado.pMax = null;
    estado.wMin = null;
    cargar();
  });
}