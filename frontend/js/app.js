"use strict";

const NOMBRES_ESCENARIO = {
  base: "Base",
  prueba1_altera: "Prueba 1 · cambio que altera la decisión",
  prueba2_conserva: "Prueba 2 · cambio que conserva la decisión",
};

const ETIQUETA_ESTADO = {
  seleccionada: "Seleccionada",
  evaluada_no_seleccionada: "Evaluada, no seleccionada",
  no_evaluable: "No evaluable",
};

const CLASE_ESTADO = {
  seleccionada: "bg-green-100 text-green-800 border-green-300",
  evaluada_no_seleccionada: "bg-amber-100 text-amber-800 border-amber-300",
  no_evaluable: "bg-slate-100 text-slate-700 border-slate-300",
};

const estado = {
  escenario: "base",
  califMin: 0,
  estadoCat: "",
  escenarios: [],
  peticion: 0,
  categoriaSel: null,
  peticionLibros: 0,
  filas: [],
  escenarioFilas: null,
  libros: null,
  pMax: null,
  wMin: null,
  originales: null,
};

const $ = (id) => document.getElementById(id);

// ---------- Formato ----------
const formato = (d) =>
  new Intl.NumberFormat("es-EC", { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v, d = 0) => (v === null || v === undefined ? "n/d" : formato(d).format(v));
const pct = (v) => (v === null || v === undefined ? "n/d" : `${num(v, 2)} %`);
const nombreEscenario = (id) => NOMBRES_ESCENARIO[id] || id;

function formatearFecha(iso) {
  // "2026-11-26T19:39:41-05:00" -> "26/11/2026 19:39 (hora de Ecuador)"
  const [fecha, hora] = iso.split("T");
  const [a, m, d] = fecha.split("-");
  return `${d}/${m}/${a} ${hora.slice(0, 5)} (hora de Ecuador)`;
}

// ---------- Acceso a la API ----------
async function getJSON(ruta, params = {}) {
  const q = new URLSearchParams(params).toString();
  const resp = await fetch(ruta + (q ? `?${q}` : ""));
  if (!resp.ok) {
    let detalle = resp.statusText;
    try {
      const j = await resp.json();
      detalle = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
    } catch (_) { /* respuesta sin JSON */ }
    throw new Error(`${resp.status}: ${detalle}`);
  }
  return resp.json();
}

// ---------- Componentes ----------
function crearTarjeta({ titulo, valor, nota }) {
  const art = document.createElement("article");
  art.className = "bg-white rounded-lg border border-slate-200 p-4";
  const t = document.createElement("h2");
  t.className = "text-sm font-medium text-slate-600";
  t.textContent = titulo;
  const v = document.createElement("p");
  v.className = "text-3xl font-semibold mt-1 text-slate-900";
  v.textContent = valor;
  const n = document.createElement("p");
  n.className = "text-xs text-slate-500 mt-2";
  n.textContent = nota;
  art.append(t, v, n);
  return art;
}

function crearChip(texto) {
  const s = document.createElement("span");
  s.className = "bg-slate-100 border border-slate-300 rounded-full px-3 py-0.5 text-slate-700";
  s.textContent = texto;
  return s;
}

function celda(texto, clase = "") {
  const td = document.createElement("td");
  td.className = `py-2 pr-3 ${clase}`.trim();
  td.textContent = texto;
  return td;
}

function textoCambio(c) {
  if (c.cambio === "entra") return "Entra";
  if (c.cambio === "sale") return `Sale (era n.º ${c.prioridad_ref})`;
  if (c.cambio === "cambia_posicion") return `n.º ${c.prioridad_ref} → n.º ${c.prioridad}`;
  return "—";
}

function crearFila(c, conCambio) {
  const tr = document.createElement("tr");
  tr.className = "border-b border-slate-100 cursor-pointer hover:bg-slate-50";
  tr.dataset.clave = c.clave_categoria;
  tr.addEventListener("click", () => abrirCategoria(c.clave_categoria));

  tr.append(celda(c.prioridad === null ? "—" : String(c.prioridad), "font-semibold"));

  const tdCat = document.createElement("td");
  tdCat.className = "py-2 pr-3";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "font-medium text-left text-blue-700 underline decoration-dotted hover:text-blue-900";
  btn.textContent = c.categoria;
  btn.title = "Ver los libros de esta categoría";
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    abrirCategoria(c.clave_categoria);
  });
  tdCat.append(btn);
  tr.append(tdCat);

  const tdEstado = document.createElement("td");
  tdEstado.className = "py-2 pr-3";
  const badge = document.createElement("span");
  badge.className = `inline-block border rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${CLASE_ESTADO[c.estado]}`;
  badge.textContent = ETIQUETA_ESTADO[c.estado];
  tdEstado.append(badge);
  tr.append(tdEstado);

  tr.append(celda(c.motivo));
  tr.append(celda(num(c.precio_prom, 2), "text-right"));
  tr.append(celda(num(c.calif_prom, 2), "text-right"));
  tr.append(celda(num(c.work_count), "text-right"));
  tr.append(celda(num(c.n_libros), "text-right"));
  tr.append(celda(num(c.indice_valor, 4), "text-right"));
  if (conCambio) tr.append(celda(textoCambio(c), "pr-0"));
  return tr;
}

// ---------- Estados de la pantalla ----------
function mostrarCarga() {
  const cont = $("kpis");
  cont.replaceChildren();
  for (let i = 0; i < 5; i++) {
    const s = document.createElement("div");
    s.className = "bg-white rounded-lg border border-slate-200 p-4 h-28 animate-pulse";
    cont.append(s);
  }
  const tr = document.createElement("tr");
  const td = celda("Cargando…", "text-slate-500");
  td.colSpan = 10;
  tr.append(td);
  $("tabla-cuerpo").replaceChildren(tr);
  $("aviso-vacio").classList.add("hidden");
  $("aviso-tabla").classList.add("hidden");
  $("tabla-vacia").classList.add("hidden");
  $("error").classList.add("hidden");
}

function mostrarError(err) {
  limpiarGraficos();
  $("kpis").replaceChildren();
  $("tabla-cuerpo").replaceChildren();
  $("conteo-tabla").textContent = "";
  $("aviso-vacio").classList.add("hidden");
  $("aviso-tabla").classList.add("hidden");
  $("tabla-vacia").classList.add("hidden");
  $("error-detalle").textContent = err.message;
  $("error").classList.remove("hidden");
}

function renderKpis(d) {
  const k = d.kpis;
  const a = d.afectadas;
  const p = d.parametros;
  const tarjetas = [
    {
      titulo: "Categorías evaluadas",
      valor: num(k.evaluadas),
      nota: `Con cobertura, sin relleno y al menos ${p.n_min_libros} libros`,
    },
    {
      titulo: "Categorías seleccionadas",
      valor: num(k.seleccionadas),
      nota: `Precio ≤ £${num(p.p_max, 2)} y ≥ ${num(p.w_min)} obras`,
    },
    {
      titulo: "Cumplimiento",
      valor: pct(k.cumplimiento_pct),
      nota: "Seleccionadas sobre evaluadas",
    },
    {
      titulo: "Índice de valor medio",
      valor: num(k.indice_valor_medio, 4),
      nota: "Calificación / precio × 10 (mayor es mejor)",
    },
    {
      titulo: "Afectadas vs. referencia",
      valor: num(a.total),
      nota: `Entran ${a.entran} · salen ${a.salen} · cambian de puesto ${a.cambian_posicion}`,
    },
  ];
  $("kpis").replaceChildren(...tarjetas.map(crearTarjeta));
  $("aviso-vacio").classList.toggle("hidden", k.evaluadas !== 0);
  $("error").classList.add("hidden");
}

function renderTabla(d, kpis) {
  const filas = d.categorias;
  estado.filas = filas;
  estado.escenarioFilas = d.escenario;

  const conCambio = filas.some((c) => c.cambio !== "igual");
  $("th-cambio").classList.toggle("hidden", !conCambio);
  $("tabla-cuerpo").replaceChildren(...filas.map((c) => crearFila(c, conCambio)));
  $("conteo-tabla").textContent = `${num(filas.length)} categorías mostradas`;
  $("tabla-vacia").classList.toggle("hidden", filas.length !== 0);
  // Aviso de la tabla: hay filas, pero los KPI dicen 0 evaluadas
  $("aviso-tabla").classList.toggle("hidden", !(filas.length > 0 && kpis.kpis.evaluadas === 0));
  resaltarFila();
  pintarVerificacion();
}

function renderEncabezado() {
  $("escenario-activo").textContent = nombreEscenario(estado.escenario);
  const info = estado.escenarios.find((e) => e.id_escenario === estado.escenario);
  $("ultima-actualizacion").textContent = info ? formatearFecha(info.cargado_en) : "n/d";

  const chips = [crearChip(`Escenario: ${nombreEscenario(estado.escenario)}`)];
  if (estado.califMin > 0) chips.push(crearChip(`Calificación ≥ ${num(estado.califMin, 1)}`));
  if (estado.estadoCat) chips.push(crearChip(`Estado: ${ETIQUETA_ESTADO[estado.estadoCat]}`));
  if (estado.pMax !== null || estado.wMin !== null) {
    const partes = [];
    if (estado.pMax !== null) partes.push(`P_MAX £${num(estado.pMax, 2)}`);
    if (estado.wMin !== null) partes.push(`obras mín. ${num(estado.wMin)}`);
    chips.push(crearChip(`Simulación: ${partes.join(" · ")}`));
  }
  $("filtros-activos").replaceChildren(...chips);
}

// ---------- Flujo principal ----------
async function cargar() {
  const mia = ++estado.peticion; // descarta respuestas viejas si el usuario cambia rápido
  renderEncabezado();
  mostrarCarga();

  const paramsKpi = { escenario: estado.escenario, calif_min: estado.califMin };
  if (estado.pMax !== null) paramsKpi.p_max = estado.pMax;
  if (estado.wMin !== null) paramsKpi.w_min = estado.wMin;
  const paramsCat = { ...paramsKpi };
  if (estado.estadoCat) paramsCat.estado = estado.estadoCat; // el estado no afecta a los KPI
  const paramsSens = { escenario: estado.escenario, calif_min: estado.califMin };
  if (estado.wMin !== null) paramsSens.w_min = estado.wMin;

  try {
    const [kpis, cats, sens] = await Promise.all([
      getJSON("/api/kpis", paramsKpi),
      getJSON("/api/categorias", paramsCat),
      getJSON("/api/sensibilidad", paramsSens),
    ]);
    if (mia !== estado.peticion) return;
    renderKpis(kpis);
    renderTabla(cats, kpis);
    renderGraficos(cats, kpis);
    renderSimulador(kpis, sens);
  } catch (err) {
    if (mia !== estado.peticion) return;
    mostrarError(err);
  }
}

function leerCalif() {
  const v = parseFloat($("inp-calif").value);
  if (Number.isNaN(v)) return 0;
  return Math.min(5, Math.max(0, v));
}

async function cargarEscenarios() {
  try {
    estado.escenarios = await getJSON("/api/escenarios");
    const sel = $("sel-escenario");
    sel.replaceChildren(
      ...estado.escenarios.map((e) => {
        const o = document.createElement("option");
        o.value = e.id_escenario;
        o.textContent = nombreEscenario(e.id_escenario);
        return o;
      })
    );
    sel.value = estado.escenario;
    cargarComparacion();
    cargar();
  } catch (err) {
    mostrarError(err);
  }
}

function registrarEventos() {
  $("sel-escenario").addEventListener("change", (e) => {
    estado.escenario = e.target.value;
    estado.pMax = null;
    estado.wMin = null;
    cargar();
    cargarLibros();
  });
  $("inp-calif").addEventListener("change", () => {
    estado.califMin = leerCalif();
    $("inp-calif").value = estado.califMin;
    cargar();
  });
  $("sel-estado").addEventListener("change", (e) => {
    estado.estadoCat = e.target.value;
    cargar();
  });
  $("btn-restablecer").addEventListener("click", () => {
    estado.califMin = 0;
    estado.estadoCat = "";
    $("inp-calif").value = 0;
    $("sel-estado").value = "";
    cerrarCategoria();
    estado.pMax = null;
    estado.wMin = null;
    cargar();
  });
  $("btn-reintentar").addEventListener("click", () =>
    estado.escenarios.length ? cargar() : cargarEscenarios()
  );
  $("btn-cerrar-libros").addEventListener("click", cerrarCategoria);
  $("sel-variante").addEventListener("change", renderComparacion);
  registrarEventosSimulador();
}

registrarEventos(); // una sola vez
cargarEscenarios();