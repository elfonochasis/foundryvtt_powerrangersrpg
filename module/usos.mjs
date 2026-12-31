/** Usar rasgos de clase, dotes, poderes y equipo: paga el coste, controla los usos y resuelve lo que no exige interpretar. */
import { ID } from "./config.mjs";
import { miRanger, objetivos } from "./documentos.mjs";
import { probar } from "./tiradas.mjs";
import { avisar, boton, dialogo, historia, nota, pedir, rangers, t, tirar } from "./util.mjs";

/** Pregunta cuánto poder gastar cuando es variable. */
async function cuanto(nombre, min, max, texto) {
  const r = await dialogo(nombre, `<p>${texto}</p><label class="pr-campo"><span>${t("Uso.cuanto")}</span><input type="number" name="n" value="${min}" min="${min}" max="${max}"></label>`, [boton("ok", "Gastar", "fa-bolt", f => Number(f.elements.n.value), { default: true })]);
  return Number.isInteger(r) && r >= min && r <= max ? r : null;
}
const aliados = a => { const o = objetivos().map(k => k.actor); return o.length ? o : a ? [a] : []; };
const porNivel = (s, nivel) => s.split("|").reduce((r, x) => { const [n, f] = x.includes(":") ? x.split(":") : [0, x]; return nivel >= Number(n) ? f : r; }, "");

/** Efectos automáticos. Devuelven el texto que se añade a la tarjeta. */
const HACER = {
  nota: () => "",
  async curar(a, [x], n) { const c = x === "x" ? n : Number(x), hechos = []; for (const o of aliados(a).slice(0, 1)) if (await pedir("curar", { uuid: o.uuid, n: c }) !== false) hechos.push(o.name); return t("Uso.cura", { n: c, quien: hechos.join(", ") || "—" }); },
  async curarse(a, [f]) { const r = await tirar(f), n = await a.curar(r.total); return { texto: t("Uso.curarse", { n }), rolls: [r] }; },
  async temporal(a) { const L = a.system.nivel, n = L >= 17 ? 4 : L >= 12 ? 3 : L >= 7 ? 2 : 1, o = aliados(a)[0]; await pedir("temporal", { uuid: o.uuid, n }); return t("Uso.temporal", { n, quien: o.name }); },
  async poderEquipo(a, x) { const f = porNivel(x.join(":"), a.system.nivel), rolls = [], l = []; for (const c of rangers().filter(c => c.system.morfado && (c !== a || a.claveColor === "blue"))) { const r = await tirar(f); rolls.push(r); await pedir("poder", { uuids: [c.uuid], n: r.total }); l.push(`${c.name} +${r.total}`); } return { texto: l.join(", ") || t("Uso.nadie"), rolls }; },
  async "historia+1"() { await historia(1); return t("Uso.historia"); },
  async repetir1() { return t("Uso.repetir"); },
  async ventaja(a, [k]) { return t("Uso.ventaja", { que: t(k in { strength: 1, speed: 1, smarts: 1, social: 1 } ? `Esencia.${k}` : `Hab.${k}`) }); },
  async restar(a, [h]) { return tirarHabilidad(a, h, "Uso.restar"); },
  async sumarDefensa(a, [h]) { return tirarHabilidad(a, h, "Uso.sumar"); },
  async remate(a) { const r = await tirar(`1d20 + 1${a.system.recursoTabla}`); return { texto: t("Uso.remate", { n: r.total }), rolls: [r] }; },
  async potenciar(a) { return minuto(a, "potenciar"); }, async penetrar(a) { return minuto(a, "penetrar"); }, async ninja(a) { return minuto(a, "ninja"); },
  async iniciativa(a, _x, n) { const c = game.combat?.combatants.find(c => c.actor === a); if (!c || c.initiative === null) return t("Uso.sinCombate"); await c.update({ initiative: c.initiative + 2 * n }); return t("Uso.iniciativa", { n: 2 * n }); },
  async seismo(_a, _x, n) { return t("Uso.seismo", { dif: 12 + 3 * n }); },
  async descarga(a, _x, n) { const { atacar } = await import("./tiradas.mjs"), [arma] = await a.createEmbeddedDocuments("Item", [{ name: t("Uso.descarga"), type: "arma", system: { clase: "natural", manos: 0, modos: [{ nombre: t("Uso.descarga"), habilidad: "targeting", distancia: true, alcance: 40, maximo: 100, dano: n, tipo: "energy", defensa: "evasion" }] } }]); try { await atacar(a, arma, 0); } finally { await arma.delete(); } return null; },
  async transferir(a, _x, n) { const o = objetivos()[0]?.actor; if (o?.type !== "ranger") return t("Uso.transferir", { n }); await pedir("poder", { uuids: [o.uuid], n }); return t("Uso.transferido", { n, quien: o.name }); },
  async escudo(a) { await a.createEmbeddedDocuments("Item", [{ name: t("Uso.escudo"), type: "dote", system: { efectos: [{ clave: "defensa.toughness", valor: 2, cuando: "morfado" }], detalle: t("Uso.temporalObjeto") }, flags: { [ID]: { hastaDestransformar: true } } }]); return t("Uso.escudoTexto"); },
  async repararZord(a) { const z = objetivos()[0]?.actor ?? (a.system.zord ? await fromUuid(a.system.zord) : null); if (!z) return t("Uso.sinZord"); const r = await tirar("1d2"); await pedir("curar", { uuid: z.uuid, n: r.total }); return { texto: t("Uso.repara", { n: r.total, quien: z.name }), rolls: [r] }; },
  async prueba(a, [h, dif]) { await probar(a, h, { dif: Number(dif) }); return null; },
  async morfar(a) { await a.transformar(true); return null; },
  async llamarZord(a) { const { llamarZord } = await import("./maquinas.mjs"); await llamarZord(a); return null; },
  async seguidme(a) { const { seguidme } = await import("./combate.mjs"); await seguidme(a); return null; },
  async aTodaCosta() { return t("Uso.costa"); },
  async tabla(_a, [k]) { return t(`Tabla.${k}`); },
  async forma(a) { const { cambiarForma } = await import("./maquinas.mjs"); await cambiarForma(a); return null; }
};
async function tirarHabilidad(a, h, clave) { const n = a.habilidad(h).nivel; if (!n) return t("Uso.sinDado", { hab: t(`Hab.${h}`) }); const r = await tirar(`1${["", "d2", "d4", "d6", "d8", "d10", "d12"][n]}`); return { texto: t(clave, { n: r.total }), rolls: [r] }; }
async function minuto(a, k) { await a.setFlag(ID, "minuto", [...new Set([...(a.getFlag(ID, "minuto") ?? []), k])]); return t(`Uso.${k}`); }

async function ejecutar(a, { titulo, texto, accion, pagina, coste = 0, costeMax = 0, recurso = "poder", antes, despues }) {
  const [k, ...x] = (accion || "nota").split(":"); let n = coste;
  if (costeMax > coste) { const max = Math.min(costeMax, a.system.poder?.value ?? costeMax); if (max < coste) return avisar("Aviso.sinPoder", { nombre: a.name }); n = await cuanto(titulo, coste, max, texto); if (n === null) return null; }
  if (antes && !antes()) return null;
  if (n && !(await a.gastar(recurso, n))) return null;
  await despues?.();
  const r = await (HACER[k] ?? HACER.nota)(a, x, n);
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
export const sinHtml = h => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

/** Flujo de poder (91): un punto de historia por miembro; cada uno recupera 1d2. */
export async function flujo() {
  const l = rangers(); if (!l.length) return;
  if (!(await historia(-l.length))) return avisar("Aviso.sinHistoria");
  const rolls = [], r = []; for (const a of l) { const x = await tirar("1d2"); rolls.push(x); await pedir("poder", { uuids: [a.uuid], n: x.total }); r.push(`${a.name} +${x.total}`); }
  return nota(miRanger(), t("Flujo.titulo"), t("Flujo.texto"), { resultado: r.join(", "), rolls, pagina: 91 });
}
