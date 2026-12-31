/** Usar rasgos de clase, dotes, poderes y equipo: paga el coste, controla los usos y resuelve lo que no exige interpretar. */
import { ID, TIPOS_DANO } from "./config.mjs";
import { miRanger, objetivos } from "./documentos.mjs";
import { probar } from "./tiradas.mjs";
import { gastarAccion } from "./combate.mjs";
import { cercanas, rivales } from "./mapa.mjs";
import { ajuste, avisar, boton, dialogo, esc, historia, nota, pedir, rangers, t, tirar } from "./util.mjs";

/** Pregunta cuánto poder gastar cuando es variable. */
async function cuanto(nombre, min, max, texto) {
  const r = await dialogo(nombre, `<p>${texto}</p><label class="pr-campo"><span>${t("Uso.cuanto")}</span><input type="number" name="n" value="${min}" min="${min}" max="${max}"></label>`, [boton("ok", "Gastar", "fa-bolt", f => Number(f.elements.n.value), { default: true })]);
  return Number.isInteger(r) && r >= min && r <= max ? r : null;
}
const aliados = a => { const o = objetivos().map(k => k.actor).filter(o => ["ranger", "zord", "megaforma"].includes(o.type) || o.hasPlayerOwner); return o.length ? o : a ? [a] : []; };
const porNivel = (s, nivel) => s.split("|").reduce((r, x) => { const [n, f] = x.includes(":") ? x.split(":") : [0, x]; return nivel >= Number(n) ? f : r; }, "");

/** Pone un efecto breve; si no hay quien dirija y es propio, lo escribe uno mismo. */
const breve = (o, e) => (o.isOwner ? o.ponerTemporal({ valor: 1, ...e }).then(() => true) : pedir("efecto", { uuid: o.uuid, e: { valor: 1, ...e } }));
const fichaDe = a => a.getActiveTokens?.()[0];
/** Arma equipada que cumpla; si hay varias, pregunta. Devuelve [arma, modo]. */
async function elegirArma(a, vale) {
  const l = a.de("arma").filter(i => i.system.equipada).flatMap(i => i.system.modos.map((m, n) => [i, n, m])).filter(([i, , m]) => m.dano && vale(i, m)); if (l.length < 2) return l[0] ?? avisar("Aviso.sinArma");
  const r = await dialogo(t("Uso.conQue"), `<label class="pr-campo"><span>${t("Item.arma")}</span><select name="x">${l.map(([i, , m], n) => `<option value="${n}">${esc(i.name)}: ${esc(m.nombre)}</option>`).join("")}</select></label>`, [boton("ok", "Seguir", "fa-burst", f => Number(f.elements.x.value), { default: true })]); return typeof r === "number" ? l[r] : null;
}
const escala = (a, l) => l.reduce((r, [n, v]) => (a.system.nivel >= n ? v : r), l[0][1]);
/** Efectos automáticos. Devuelven el texto que se añade a la tarjeta. */
const HACER = {
  nota: () => "",
  async curar(a, [x], n) { const c = x === "x" ? n : Number(x), hechos = []; for (const o of aliados(a).slice(0, 1)) if (await pedir("curar", { uuid: o.uuid, n: c }) !== false) hechos.push(o.name); return t("Uso.cura", { n: c, quien: hechos.join(", ") || "—" }); },
  async curarse(a, [f]) { const r = await tirar(f), n = await a.curar(r.total); return { texto: t("Uso.curarse", { n }), rolls: [r] }; },
  async temporal(a) { const L = a.system.nivel, n = L >= 17 ? 4 : L >= 12 ? 3 : L >= 7 ? 2 : 1, o = aliados(a)[0]; await pedir("temporal", { uuid: o.uuid, n }); return t("Uso.temporal", { n, quien: o.name }); },
  async poderEquipo(a, x) { const f = porNivel(x.join(":"), a.system.nivel), rolls = [], l = []; for (const c of rangers().filter(c => c.system.morfado && (c !== a || a.claveColor === "blue"))) { const r = await tirar(f); rolls.push(r); await pedir("poder", { uuids: [c.uuid], n: r.total }); l.push(`${c.name} +${r.total}`); } return { texto: l.join(", ") || t("Uso.nadie"), rolls }; },
  async "historia+1"() { await historia(1); return t("Uso.historia"); },
  async repetir1(a) { await a.setFlag(ID, "repeticion", (a.getFlag(ID, "repeticion") ?? 0) + 1); return t("Uso.repetir"); },
  async ventaja(a, [k]) { await breve(a, { nombre: t("Ventaja"), clave: `ventaja.${k}`, hasta: "prueba" }); return t("Uso.ventaja", { que: t(k in { strength: 1, speed: 1, smarts: 1, social: 1 } ? `Esencia.${k}` : `Hab.${k}`) }); },
  /** Restar un dado a los ataques es subir esas defensas. */
  async restar(a, [h, d = "todas", hasta = "golpe", quien = ""]) {
    const o = quien === "aliado" ? objetivos()[0]?.actor : a; if (!o) return t("Uso.marcaAliado");
    const r = await tirarHabilidad(a, h, "Uso.restar", o.name); if (r.n) await breve(o, { nombre: `${t(`Hab.${h}`)} ${r.n}`, clave: `defensa.${d}`, valor: r.n, hasta }); return r;
  },
  async sumarDefensa(a, [h, d]) { const r = await tirarHabilidad(a, h, "Uso.sumar"); if (r.n) await breve(a, { nombre: `${t(`Hab.${h}`)} +${r.n}`, clave: `defensa.${d}`, valor: r.n, hasta: "turno" }); return r; },
  async animar(a) { const n = escala(a, [[1, 1], [5, 2], [10, 3], [15, 4]]), o = objetivos()[0]?.actor; if (!o) return t("Uso.marcaAliado"); await breve(o, { nombre: t("Uso.animo"), clave: "escalon.todo", valor: n, hasta: "prueba" }); return t("Uso.animado", { n, quien: o.name }); },
  async inspirar(a) { const n = escala(a, [[1, 4], [10, 6], [15, 8]]), o = objetivos()[0]?.actor; if (!o) return t("Uso.marcaAliado"); await breve(o, { nombre: t("Uso.inspirado"), clave: "dado.todo", valor: n, hasta: "prueba" }); return t("Uso.inspirar", { n, quien: o.name }); },
  async infundir(a) { const n = a.system.nivel >= 18 ? 2 : 1, l = rangers().filter(r => r.system.morfado); for (const o of l) await breve(o, { nombre: t("Uso.infusion"), clave: "repetir.ataque", valor: n, hasta: "prueba" }); return l.map(o => o.name).join(", ") || t("Uso.nadie"); },
  async liderar(a) { const l = rangers().filter(r => r !== a); for (const o of l) await breve(o, { nombre: t("Uso.lider"), clave: "ventaja.ataque", hasta: "asalto", ronda: (game.combat?.round ?? 0) + 1 }); return l.map(o => o.name).join(", ") || t("Uso.nadie"); },
  async resistir(a) {
    const r = await dialogo(t("Uso.resistir"), `<label class="pr-campo"><span>${t("Campo.tipo")}</span><select name="x">${TIPOS_DANO.map(k => `<option value="${k}">${t(`Tipo.${k}`)}</option>`).join("")}</select></label>`, [boton("ok", "Aceptar", "fa-shield", f => f.elements.x.value, { default: true })]); if (!TIPOS_DANO.includes(r)) return null;
    await breve(a, { nombre: t(`Tipo.${r}`), clave: `resiste.${r}`, hasta: "asalto", ronda: (game.combat?.round ?? 0) + 1 }); return t("Uso.resiste", { tipo: t(`Tipo.${r}`) });
  },
  /** Andanada: tantos disparos como diga la tabla, repartidos entre los marcados. */
  async andanada(a) { const x = await elegirArma(a, (i, m) => i.system.clase === "poder" && m.distancia); if (!x) return null; await (await tiradas()).atacar(a, x[0], x[1], { veces: Math.max(1, Number(a.system.recursoTabla) || 1) }); return null; },
  async grupo(a) { const x = await elegirArma(a, i => i.system.clase === "poder"), n = escala(a, [[1, 10], [10, 15], [15, 20]]); if (x) await (await tiradas()).atacar(a, x[0], x[1], { area: `${n}×${n} pies` }); return null; },
  async torbellino(a) {
    const yo = fichaDe(a), l = cercanas(yo, 0).filter(k => rivales(yo, k)), x = await elegirArma(a, (_i, m) => !m.distancia); if (!x) return null;
    await (await tiradas()).atacar(a, x[0], x[1], { comun: true, ...(l.length ? { blancos: l } : {}) }); return null;
  },
  /** ¡Juntémoslas! (53): cada participante pone 1 de poder y suma 1 de daño. */
  async juntar(a) {
    const l = rangers().filter(r => r !== a && r.system.morfado && r.system.poder.value > 0);
    const r = await dialogo(t("Uso.juntar"), `<p>${t("Uso.juntarTexto")}</p>${l.map(o => `<label class="pr-check"><input type="checkbox" name="s" value="${o.uuid}" checked><span>${esc(o.name)}</span></label>`).join("")}`, [boton("ok", "Atacar", "fa-burst", f => new FormData(f).getAll("s"), { default: true })]); if (!Array.isArray(r)) return null;
    let n = 1; for (const uuid of r) if (await pedir("pagar", { uuid, n: 1 })) n++;
    return efimera(a, { nombre: t("Uso.combinada"), habilidad: "targeting", distancia: true, alcance: 100, maximo: 250, dano: n, tipo: "energy", escalon: 2, defensa: "toughness" });
  },
  async reaccion(a, [hab, dif, n, estado = "", radio = ""], _n, x) {
    const yo = fichaDe(a), marcados = objetivos().map(k => k.actor), l = marcados.length ? marcados : radio ? cercanas(yo, Number(radio)).filter(k => rivales(yo, k)).map(k => k.actor) : []; if (!l.length) return t("Uso.marcaVictimas");
    const { pedirReaccion } = await import("./reacciones.mjs"); await pedirReaccion({ titulo: x.titulo, texto: x.texto, victimas: l.map(o => ({ actor: o, n: Number(n) })), dif: Number(dif), habs: hab.split("/"), modo: "todo", estado, pagina: x.pagina, actor: a }); return null;
  },
  async remate(a) { const r = await tirar(`1d20 + 1${a.system.recursoTabla}`); return { texto: t("Uso.remate", { n: r.total }), rolls: [r] }; },
  async potenciar(a) { return minuto(a, "potenciar"); }, async penetrar(a) { return minuto(a, "penetrar"); }, async ninja(a) { return minuto(a, "ninja"); },
  async iniciativa(a, _x, n) { const c = game.combat?.combatants.find(c => c.actor === a); if (!c || c.initiative === null) return t("Uso.sinCombate"); await c.update({ initiative: c.initiative + 2 * n }); return t("Uso.iniciativa", { n: 2 * n }); },
  async seismo(a, _x, n, x) { const dif = 12 + 3 * n; return objetivos().length ? HACER.reaccion(a, ["athletics/acrobatics", dif, 0, "tumbado"], n, x) : t("Uso.seismo", { dif }); },
  async descarga(a, _x, n) { return efimera(a, { nombre: t("Uso.descarga"), habilidad: "targeting", distancia: true, alcance: 40, maximo: 100, dano: n, tipo: "energy", defensa: "evasion" }); },
  async transferir(a, _x, n) { const o = objetivos()[0]?.actor; if (o?.type !== "ranger") return t("Uso.transferir", { n }); await pedir("poder", { uuids: [o.uuid], n }); return t("Uso.transferido", { n, quien: o.name }); },
  async escudo(a) { await a.createEmbeddedDocuments("Item", [{ name: t("Uso.escudo"), type: "dote", system: { efectos: [{ clave: "defensa.toughness", valor: 2, cuando: "morfado" }], detalle: t("Uso.temporalObjeto") }, flags: { [ID]: { hastaDestransformar: true } } }]); return t("Uso.escudoTexto"); },
  async repararZord(a) { const z = objetivos().map(k => k.actor).find(o => ["zord", "megaforma"].includes(o.type)) ?? (a.system.zord ? await fromUuid(a.system.zord) : null); if (!z) return t("Uso.sinZord"); const r = await tirar("1d2"); await pedir("curar", { uuid: z.uuid, n: r.total }); return { texto: t("Uso.repara", { n: r.total, quien: z.name }), rolls: [r] }; },
  async prueba(a, [h, dif]) { await probar(a, h, { dif: Number(dif) }); return null; },
  async morfar(a) { await a.transformar(true); return null; },
  async llamarZord(a) { const { llamarZord } = await import("./maquinas.mjs"); await llamarZord(a); return null; },
  async seguidme(a) { const { seguidme } = await import("./combate.mjs"); await seguidme(a); return null; },
  async aTodaCosta() { return t("Uso.costa"); },
  async tabla(_a, [k]) { return t(`Tabla.${k}`); },
  async forma(a) { const { cambiarForma } = await import("./maquinas.mjs"); await cambiarForma(a); return null; }
};
const tiradas = () => import("./tiradas.mjs");
/** Ataque de un solo uso: el arma existe lo que dura la tirada. */
async function efimera(a, modo) { const [arma] = await a.createEmbeddedDocuments("Item", [{ name: modo.nombre, type: "arma", system: { clase: "natural", manos: 0, modos: [modo] } }]); try { await (await tiradas()).atacar(a, arma, 0); } finally { await arma.delete(); } return null; }
async function tirarHabilidad(a, h, clave, quien = "") { const n = a.habilidad(h).nivel; if (!n) return t("Uso.sinDado", { hab: t(`Hab.${h}`) }); const r = await tirar(`1${["", "d2", "d4", "d6", "d8", "d10", "d12"][n]}`); return { texto: t(clave, { n: r.total, quien }), rolls: [r], n: r.total }; }
async function minuto(a, k) { await a.setFlag(ID, "minuto", [...new Set([...(a.getFlag(ID, "minuto") ?? []), k])]); return t(`Uso.${k}`); }

async function ejecutar(a, { titulo, texto, accion, pagina, coste = 0, costeMax = 0, recurso = "poder", antes, despues }) {
  const [k, ...x] = (accion || "nota").split(":"); let n = coste;
  if (costeMax > coste) { const max = Math.min(costeMax, a.system.poder?.value ?? costeMax); if (max < coste) return avisar("Aviso.sinPoder", { nombre: a.name }); n = await cuanto(titulo, coste, max, texto); if (n === null) return null; }
  if (antes && !antes()) return null;
  if (n && !(await a.gastar(recurso, n))) return null;
  await despues?.();
  const gasta = texto.match(/^Acción (estándar|libre)/)?.[1]; if (gasta && !["morfar"].includes(k)) await gastarAccion(a, gasta === "libre" ? "lib" : "est");
  const r = await (HACER[k] ?? HACER.nota)(a, x, n, { titulo, texto, pagina });
  if (r === null) return true;
  const o = typeof r === "string" ? { texto: r } : r;
  return nota(a, titulo, texto, { resultado: o.texto, rolls: o.rolls ?? [], pagina, coste: n ? t(`Uso.gasto.${recurso}`, { n }) : "" });
}
/** Rasgo de clase por su clave. */
export async function usarRasgo(a, clave, nivel) {
  const r = a.rol?.system.rasgos.find(r => r.clave === clave && (nivel === undefined || r.nivel === nivel)); if (!r) return;
  if (clave === "zord" && a.system.nivel < r.nivel) return;
  return ejecutar(a, { titulo: r.nombre, texto: r.texto, accion: r.accion, pagina: r.pagina, coste: r.coste, recurso: r.recurso, antes: () => (r.limite && a.usado(clave) ? (avisar("Aviso.yaUsado"), false) : true), despues: async () => { if (r.limite) await a.marcarUso(clave, r.limite); } });
}
/** Dote, poder, origen, influencia, rasgo o equipo. */
export async function usarItem(i, ev = {}) {
  const a = i?.actor, s = i?.system; if (!a) return avisar("Aviso.sinRanger");
  if (i.type === "arma") { const { atacar } = await import("./tiradas.mjs"); return atacar(a, i, 0, { rapido: ev.shiftKey }); }
  if (i.type === "equipo") {
    if (s.usos.max && !s.usos.value) return avisar("Aviso.sinUsos", { arma: i.name });
    if (s.usos.max) await i.update({ "system.usos.value": s.usos.value - 1 });
    let x = ""; if (s.cura) { const med = a.system.habilidades?.science?.especialidades?.some(e => /medic/i.test(e.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))); x = await HACER.curar(a, [String(med ? s.cura + 1 : s.cura)]); }
    return nota(a, i.name, sinHtml(s.descripcion), { resultado: x, pagina: s.pagina });
  }
  if (i.type === "rasgo") {
    if (s.usos.max && !s.usos.value) return avisar("Aviso.sinUsos", { arma: i.name });
    return ejecutar(a, { titulo: i.name, texto: sinHtml(s.descripcion), accion: s.accion.startsWith("puntoDebil") ? "" : s.accion, pagina: s.pagina, despues: async () => { if (s.usos.max) await i.update({ "system.usos.value": s.usos.value - 1 }); } });
  }
  const u = s.uso;
  if (u.morfado && !a.system.morfado) return avisar("Aviso.sinMorfar", { arma: i.name });
  return ejecutar(a, { titulo: i.name, texto: i.type === "origen" ? s.beneficio : i.type === "influencia" ? s.ventaja : sinHtml(s.descripcion), accion: u.accion, pagina: s.pagina, coste: u.coste, costeMax: u.costeMax, recurso: u.recurso, antes: () => (u.limite && u.usos.max && !u.usos.value ? (avisar("Aviso.yaUsado"), false) : true), despues: async () => { if (u.limite && u.usos.max) await i.update({ "system.uso.usos.value": u.usos.value - 1 }); } });
}
/** Texto a secas, sin el nombre original que cierra cada ficha del compendio. */
export const sinHtml = h => String(h ?? "").replace(/<p><em>[^<]*<\/em><\/p>\s*$/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

/** Flujo de poder (91): un punto de historia por miembro; cada uno recupera 1d2. */
export async function flujo() {
  const l = rangers(); if (!l.length) return;
  if (!(await historia(-l.length))) return avisar("Aviso.sinHistoria");
  const rolls = [], r = []; for (const a of l) { const x = await tirar("1d2"); rolls.push(x); await pedir("poder", { uuids: [a.uuid], n: x.total }); r.push(`${a.name} +${x.total}`); }
  return nota(miRanger(), t("Flujo.titulo"), t("Flujo.texto"), { resultado: r.join(", "), rolls, pagina: 91 });
}
