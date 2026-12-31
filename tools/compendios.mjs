/** Convierte contenido/ en documentos de Foundry. Lo usan el compilador, las pruebas y las capturas. */
import { createHash } from "node:crypto";
import * as P from "../contenido/personaje.mjs";
import * as Q from "../contenido/equipo.mjs";
import { PANTALLA, TABLAS } from "../contenido/mesa.mjs";
const S = "powerrangersrpg", VERSION = "13.351";
export const id = s => createHash("sha256").update(s).digest("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
const img = n => `systems/${S}/assets/iconos/${n}.svg`, esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const doc = (col, d, clave) => { const _id = id(`${col}:${clave}`); return { _id, _key: `!${col}!${_id}`, flags: {}, ownership: { default: 0 }, _stats: { coreVersion: VERSION, systemId: S }, ...d }; };
const carpeta = (name, type, pack, color) => { const _id = id(`folder:${pack}:${name}`); return { _id, _key: `!folders!${_id}`, name, type, color, sorting: "m", folder: null, flags: {} }; };
const p = (texto, en) => `<p>${esc(texto)}</p>${en ? `<p><em>${esc(en)}</em></p>` : ""}`;
const dibujoArma = a => { const s = a.system, n = `${a.name} ${a.en ?? ""}`.toLowerCase(); if (s.clase === "natural") return "arma-natural"; if (s.clase === "blaster") return "arma-blaster"; if (/granada/.test(n)) return "arma-explosivo"; if (/arco|ballesta|fuego de viento|honda/.test(n)) return "arma-arco"; if (/cañón|superblaster/.test(n)) return "arma-canon"; if (/hacha/.test(n)) return "arma-hacha"; if (/lanza lunar|lanza de|báculo/.test(n)) return "arma-lanza"; if (/daga|tonfa|maza/.test(n)) return "arma-dagas"; if (s.modos.every(m => m.distancia)) return "arma-distancia"; if (s.clase === "incorporada") return "arma-incorporada"; return s.clase === "poder" ? "arma-poder" : "arma-otra"; };
/** Objeto listo: pasa «texto» a la descripción y pone icono. */
function objeto(o, type, pref = type) {
  const { texto, ...system } = o.system, i = type === "arma" ? dibujoArma(o) : type;
  return doc("items", { name: o.name, type, img: img(i), effects: [], folder: null, sort: 0, system: { ...system, descripcion: p(texto ?? "", o.en) }, flags: { [S]: { ...(o.grupo ? { grupo: o.grupo } : {}), ...(type === "rasgoZord" ? { clave: system.clave } : {}) } } }, `${pref}:${o.name}`);
}
const dentro = (a, o, i) => { const d = objeto({ ...o, system: { ...o.system } }, o.type, `${a.name}:${i}`); return { ...d, _key: `!actors.items!${a._id}.${d._id}`, sort: i * 10 }; };
const TAM = { small: [1, 1], common: [1, 1], large: [2, 2], long: [1, 2], huge: [3, 3], extended: [2, 4], gigantic: [4, 4], extended2: [3, 6], towering: [5, 5], extended3: [4, 8], titanic: [6, 6] };
function actor(o, i, extra = {}) {
  const src = img(i), [width, height] = TAM[o.system.tamano] ?? [1, 1], bueno = o.type !== "amenaza", d = doc("actors", { name: o.name, type: o.type, img: src, effects: [], folder: null, sort: 0, system: { ...o.system, descripcion: o.system.descripcion ?? (o.en ? `<p><em>${esc(o.en)}</em></p>` : "") }, prototypeToken: { name: o.name, texture: { src }, width, height, actorLink: o.type === "ranger", disposition: bueno ? 1 : -1, bar1: { attribute: "salud" }, bar2: { attribute: o.type === "ranger" ? "poder" : null }, displayBars: 20, displayName: 20 }, ...extra }, `${o.type}:${o.name}`);
  return { ...d, items: (o.items ?? []).map((x, k) => dentro(d, x, k)) };
}
const dibujoAmenaza = n => (/masilla|putty|seguridad/i.test(n) ? "soldado" : /flor|flower|pineoct/i.test(n) ? "planta" : /shark|toad|snizzard|serpiente/i.test(n) ? "reptil" : "monstruo"), dibujoVehiculo = n => (/moto/i.test(n) ? "moto" : /deslizador/i.test(n) ? "nave" : /tanque/i.test(n) ? "tanque" : "vehiculo");

/** Rangers de ejemplo: originales, hechos con las reglas de creación (13-19). */
const EJEMPLOS = [
  { name: "Nadia Ferreiro", clave: "red", origen: "Atlético", mejora: "strength", infl: [["Artista marcial", "Judo"]], puntos: [4, 3, 2, 3], esp: { might: ["Artes marciales", "Armas de poder"] }, sube: { might: 1, athletics: 1, brawn: 1, conditioning: 2, finesse: 1, initiative: 2, alertness: 2, persuasion: 2, streetwise: 2 }, concepto: "Capitana del equipo de judo del instituto" },
  { name: "Tomás Uribe", clave: "blue", origen: "Cerebrito", mejora: "smarts", infl: [["Estudiante", "Tecnología"]], puntos: [2, 3, 4, 3], esp: { technology: ["Tecnología de la Red", "Ordenadores"], science: ["Medicina"] }, sube: { technology: 1, science: 1, conditioning: 2, targeting: 2, driving: 1, initiative: 1, alertness: 2, persuasion: 2, deception: 1 }, concepto: "Arregla radios en el garaje de su abuela" },
  { name: "Iria Montenegro", clave: "yellow", origen: "Curioso", mejora: "smarts", infl: [["Artista", "Baile"]], puntos: [3, 4, 3, 2], esp: { finesse: ["Artes marciales", "Armas de poder"] }, sube: { finesse: 1, acrobatics: 1, initiative: 2, conditioning: 2, might: 1, alertness: 2, technology: 1, survival: 2, performance: 1, streetwise: 1 }, concepto: "Bailarina de breakdance que no sabe estarse quieta", dote: "Escurridizo" }
];
function ejemplo(e) {
  const O = P.ORIGENES.find(o => o.name === e.origen), R = P.ROLES.find(r => r.system.clave === e.clave), hab = {}, ES = ["strength", "speed", "smarts", "social"];
  const add = (h, n, g) => { hab[h] ??= { rangos: 0, gratis: 0, escalon: 0, especialidades: [] }; hab[h].rangos += n; hab[h].gratis += g; };
  for (const h of O.system.habilidades) add(h, 1, 1);
  for (const x of R.system.entrenamiento) add(x.opciones.split("|")[0], x.rangos, x.rangos);
  for (const [h, n] of Object.entries(e.sube)) add(h, n, 0);
  for (const [h, l] of Object.entries(e.esp)) { add(h, 0, 0); hab[h].especialidades = l; }
  const items = [{ ...O, type: "origen" }, { ...R, type: "rol" }, ...e.infl.map(([n, d]) => { const i = P.INFLUENCIAS.find(i => i.name === n); return { ...i, type: "influencia", system: { ...i.system, detalle: d } }; }), ...(e.dote ? [{ ...P.DOTES.find(d => d.name === e.dote), type: "dote" }] : []), ...[...R.system.equipo, "Pelea", "Golpe marcial"].map(n => Q.ARMAS.find(a => a.name === n)), ...["Transformador", "Comunicador de muñeca"].map(n => Q.EQUIPO.find(a => a.name === n))];
  return actor({ name: e.name, type: "ranger", items, system: { nivel: 1, concepto: e.concepto, mejoraOrigen: e.mejora, armadura: R.system.armaduras.at(-1), esencias: Object.fromEntries(ES.map((k, i) => [k, { puntos: e.puntos[i], ajuste: 0, perdida: 0 }])), habilidades: hab, salud: { value: O.system.salud + (hab.conditioning?.rangos ?? 0), temporal: 0, extra: 0 }, poder: { value: 2 }, recurso: { value: 2 } } }, "ranger");
}
const hoja = (n, texto, i, e) => { const _id = id(`page:${n}`); return { _id, _key: `!journal.pages!${e}.${_id}`, name: n, type: "text", title: { show: true, level: 1 }, text: { content: texto, format: 1 }, sort: i * 100, ownership: { default: -1 }, flags: {} }; };

export function compendios() {
  const conCarpeta = (pack, type, grupos) => grupos.flatMap(([n, l, c]) => { const f = carpeta(n, type, pack, c); return [f, ...l.map(d => ({ ...d, folder: f._id }))]; });
  const T = TABLAS.map(t => { const d = doc("tables", { name: t.name, img: img("tabla"), description: `<p>Manual, pág. ${t.pagina}.</p>`, formula: `1d${t.r.length}`, replacement: true, displayRoll: true }, t.name); return { ...d, results: t.r.map((x, i) => { const _id = id(`r:${t.name}:${i}`); return { _id, _key: `!tables.results!${d._id}.${_id}`, type: "text", name: x, description: "", img: img("tabla"), weight: 1, range: [i + 1, i + 1], drawn: false, flags: {} }; }) }; });
  const j = doc("journal", { name: "Pantalla de dirección", folder: null, sort: 0 }, "pantalla"); j.pages = PANTALLA.map(([n, x], i) => hoja(n, x, i, j._id));
  const zordDe = c => Q.ZORDS.filter(z => z.system.pagina >= c[0] && z.system.pagina <= c[1]).map(z => actor(z, "zord"));
  const grupos = [...new Set(P.DOTES_ESPECTRO.map(d => d.grupo))];
  return {
    rangers: EJEMPLOS.map(ejemplo), amenazas: Q.AMENAZAS.map(a => actor(a, dibujoAmenaza(a.name))),
    zords: conCarpeta("zords", "Actor", [["Dinozords y Tigerzord", zordDe([141, 145]), "#e01b2f"], ["Battle Borgs", zordDe([146, 147]), "#1c5ff0"], ["Zeo Zords", zordDe([149, 150]).filter(z => /^Zeo/.test(z.name)), "#12a150"], ["Turbozords", zordDe([150, 152]).filter(z => /Turbozord|Robo/.test(z.name)), "#ff4fa3"], ["MegaVehicle", zordDe([152, 153]).filter(z => /^Mega/.test(z.name)), "#ffc814"], ["Megaformas", Q.MEGAFORMAS.map(z => actor(z, "megaforma")), "#0c1020"]]),
    vehiculos: Q.VEHICULOS.map(v => actor(v, dibujoVehiculo(v.name))), origenes: P.ORIGENES.map(o => objeto(o, "origen")), espectro: P.ROLES.map(o => objeto(o, "rol")), influencias: P.INFLUENCIAS.map(o => objeto(o, "influencia")),
    dotes: conCarpeta("dotes", "Item", [["Dotes generales", P.DOTES.map(o => objeto(o, "dote")), "#0c1020"], ...grupos.map(g => [g, P.DOTES_ESPECTRO.filter(d => d.grupo === g).map(o => objeto(o, "dote")), "#1c5ff0"])]), poderes: P.PODERES.map(o => objeto(o, "poder")),
    equipo: conCarpeta("equipo", "Item", [["Desarmado y estándar", Q.ARMAS.filter(a => a.system.clase === "natural" || a.system.clase === "blaster").map(o => objeto(o, "arma")), "#4b546e"], ["Armas de poder", Q.ARMAS.filter(a => a.system.clase === "poder").map(o => objeto(o, "arma")), "#1c5ff0"], ["Otras armas", Q.ARMAS.filter(a => a.system.clase === "otra").map(o => objeto(o, "arma")), "#7a5600"], ["Equipo y kits", Q.EQUIPO.map(o => objeto(o, "equipo")), "#12a150"]]),
    mejoras: Q.MEJORAS.map(o => objeto(o, "mejora")), rasgosZord: Q.RASGOS_ZORD.map(o => objeto(o, "rasgoZord")), tablas: T, pantalla: [j]
  };
}
