"use strict";

// Drill-down: libros de una categoría. Usa estado, $, num, getJSON y nombreEscenario de app.js.

function celdaLibro(texto, clase = "") {
  const td = document.createElement("td");
  td.className = `py-2 pr-3 ${clase}`.trim();
  td.textContent = texto;
  return td;
}

function promedio(valores) {
  return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
}

function resaltarFila() {
  document.querySelectorAll("#tabla-cuerpo tr[data-clave]").forEach((tr) => {
    tr.classList.toggle("bg-blue-50", tr.dataset.clave === estado.categoriaSel);
  });
}

function pintarVerificacion() {
  const el = $("libros-verificacion");
  el.textContent = "";
  const d = estado.libros;
  if (!d || d.clave_categoria !== estado.categoriaSel) return;
  const fila = estado.filas.find((c) => c.clave_categoria === d.clave_categoria);
  if (!fila || estado.escenarioFilas !== d.escenario) return;
  const prom = promedio(d.libros.filter((l) => !l.es_duplicado).map((l) => Number(l.precio_gbp)));
  if (prom === null) return;
  const ok = Math.abs(prom - fila.precio_prom) < 0.0005;
  el.textContent = ok
    ? `✔ Coincide con el precio promedio de la tabla (£${num(fila.precio_prom, 4)}).`
    : `✖ No coincide con la tabla (£${num(fila.precio_prom, 4)}): revisar.`;
  el.className = `text-sm mt-1 ${ok ? "text-green-700" : "text-red-700"}`;
}

function renderLibros(d) {
  estado.libros = d;
  const unicos = d.libros.filter((l) => !l.es_duplicado);
  const precios = unicos.map((l) => Number(l.precio_gbp));
  const califs = unicos.map((l) => Number(l.calificacion));
  const pProm = promedio(precios);
  const cProm = promedio(califs);

  $("libros-titulo").textContent = `Libros de ${d.categoria} · ${nombreEscenario(d.escenario)}`;
  $("libros-resumen").textContent =
    `${num(d.total_filas)} filas · ${num(d.duplicados)} duplicado(s) · ${num(unicos.length)} libros únicos · ` +
    `precio promedio de únicos £${num(pProm, 4)} · calificación promedio ${num(cProm, 2)}`;
  $("libros-estado").classList.add("hidden");
  $("libros-error").classList.add("hidden");

  $("libros-cuerpo").replaceChildren(
    ...d.libros.map((l) => {
      const tr = document.createElement("tr");
      tr.className = `border-b border-slate-100 ${l.es_duplicado ? "bg-amber-50" : ""}`.trim();
      tr.append(celdaLibro(l.titulo, "font-medium"));
      tr.append(celdaLibro(num(Number(l.precio_gbp), 2), "text-right"));
      tr.append(celdaLibro(num(Number(l.calificacion)), "text-right"));
      tr.append(celdaLibro(l.disponibilidad));
      const td = celdaLibro("", "pr-0");
      if (l.es_duplicado) {
        const b = document.createElement("span");
        b.className = "inline-block border border-amber-300 bg-amber-100 text-amber-800 rounded-full px-2 py-0.5 text-xs whitespace-nowrap";
        b.textContent = `Duplicado (ocurrencia ${l.ocurrencia}, book_id ${l.book_id})`;
        td.append(b);
      } else {
        td.textContent = "Único";
      }
      tr.append(td);
      return tr;
    })
  );
  pintarVerificacion();
}

async function cargarLibros() {
  const clave = estado.categoriaSel;
  if (!clave) return;
  const mia = ++estado.peticionLibros;
  estado.libros = null;
  $("panel-libros").classList.remove("hidden");
  $("libros-error").classList.add("hidden");
  $("libros-verificacion").textContent = "";
  $("libros-resumen").textContent = "";
  $("libros-titulo").textContent = "Libros de la categoría";
  $("libros-cuerpo").replaceChildren();
  $("libros-estado").textContent = "Cargando…";
  $("libros-estado").classList.remove("hidden");
  try {
    const d = await getJSON(`/api/categorias/${encodeURIComponent(clave)}/libros`, {
      escenario: estado.escenario,
    });
    if (mia !== estado.peticionLibros) return;
    renderLibros(d);
  } catch (err) {
    if (mia !== estado.peticionLibros) return;
    $("libros-estado").classList.add("hidden");
    $("libros-error").textContent = `No se pudieron cargar los libros. ${err.message}`;
    $("libros-error").classList.remove("hidden");
  }
}

async function abrirCategoria(clave) {
  estado.categoriaSel = clave;
  resaltarFila();
  await cargarLibros();
  $("panel-libros").scrollIntoView({ behavior: "smooth", block: "start" });
}

function cerrarCategoria() {
  estado.categoriaSel = null;
  estado.libros = null;
  estado.peticionLibros++; // descarta respuestas pendientes
  $("panel-libros").classList.add("hidden");
  resaltarFila();
}

$("btn-cerrar-libros").addEventListener("click", cerrarCategoria);