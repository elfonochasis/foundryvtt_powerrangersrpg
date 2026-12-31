import { ID } from "./config.mjs";
import { prepararPrueba } from "./reglas.mjs";
import { ajuste, avisar, boton, dialogo, esc, nota, pedir, t, tirar } from "./util.mjs";

/* ---------- Acciones del turno (157) ---------- */
/** Apunta lo gastado en tu turno. Avisa si no quedaba, pero no lo impide: la mesa manda. */
export async function gastarAccion(a, k, n = 1) {
  const c = game.combat, max = a?.system.acciones; if (!ajuste("accionesAuto") || !c?.started || c.combatant?.actor !== a || !a.isOwner || !max || !n) return;
  const g = { mov: 0, est: 0, lib: 0, ...(a.getFlag(ID, "gastadas") ?? {}) };
  if (k === "est" && g.est >= max.est && g.mov < max.mov) k = "mov"; // El movimiento se puede cambiar por una estándar.
  if (g[k] + n > max[k] && !game.user.isGM) avisar("Aviso.sinAcciones", { accion: t(`Accion.${k}`) });
  g[k] = Math.min(max[k], g[k] + n); await a.setFlag(ID, "gastadas", g);
}
/** Un ataque gasta la acción estándar; los que da «Ataque extra» van dentro de ella. */
export async function gastarAtaque(a) {
  const c = game.combat; if (!ajuste("accionesAuto") || !c?.started || c.combatant?.actor !== a || !a.isOwner) return;
  const n = a.getFlag(ID, "ataques") ?? 0; if (n) await a.setFlag(ID, "ataques", n - 1); else { await gastarAccion(a, "est"); await a.setFlag(ID, "ataques", (a.system.ataques ?? 1) - 1); }
}

/** Dados de iniciativa: habilidad, dotes y, al volante, la de quien conduce (157, 175). */
export function formulaIniciativa(a, { ventaja = false } = {}) {
  if (!a) return "1d20";
  if (a.type === "vehiculo" && a.piloto && a.piloto.habilidad("driving").nivel >= 2) a = a.piloto;
  const h = a.habilidad("initiative"), p = prepararPrueba({ nivel: h.nivel, escalon: h.escalon + (a.type === "zord" && a.system.guerrero ? 2 : 0) + (a.statuses.has("impedido") ? -1 : 0), ventaja: ventaja || h.ventaja, entrenada: h.entrenada });
  const d = p.dados[0]; return `${p.d20 > 0 ? "2d20kh" : p.d20 < 0 ? "2d20kl" : "1d20"}${d ? ` + ${/^\d/.test(d) ? d : `1${d}`}` : ""}${h.fijo ? ` + ${h.fijo}` : ""}`;
}
export class PRCombatant extends Combatant { getInitiativeRoll(f) { return new Roll(f || formulaIniciativa(this.actor), this.actor?.getRollData?.() ?? {}); } }
export class PRCombat extends Combat {
  /** Los empates se deshacen por Velocidad (157). */
  _sortCombatants(a, b) {
    const i = c => (Number.isNumeric(c.initiative) ? c.initiative : -Infinity), v = c => (c.actor?.system.defensa?.evasion ?? 10) - 10;
    return i(b) - i(a) || v(b) - v(a) || (a.id > b.id ? 1 : -1);
  }
}

/** ¡Seguidme! (52, 62): los que siguen van 1d4 por detrás y suman +1 cada uno. */
export async function seguidme(lider) {
  const c = game.combat, yo = c?.combatants.find(x => x.actor === lider);
  if (!yo) return avisar("Aviso.sinCombate");
  if (!game.user.isGM) return nota(lider, t("Seguidme.titulo"), t("Seguidme.pide"));
  const otros = c.combatants.filter(x => x !== yo && x.actor?.type === "ranger");
  const r = await dialogo(t("Seguidme.titulo"), `<p>${t("Seguidme.texto")}</p>${otros.map(x => `<label class="pr-check"><input type="checkbox" name="s" value="${x.id}" checked><span>${esc(x.name)}</span></label>`).join("")}`, [boton("ok", "Tirar", "fa-flag", f => new FormData(f).getAll("s"), { default: true })]);
  if (!Array.isArray(r)) return;
  const roll = await tirar(formulaIniciativa(lider)), total = roll.total + r.length, cambios = [{ _id: yo.id, initiative: total }], rolls = [roll], l = [`${lider.name}: ${total}`];
  for (const id of r) { const d = await tirar("1d4"), v = Math.max(1, total - d.total); rolls.push(d); cambios.push({ _id: id, initiative: v }); l.push(`${c.combatants.get(id).name}: ${v}`); }
  await c.updateEmbeddedDocuments("Combatant", cambios);
  return nota(lider, t("Seguidme.titulo"), t("Seguidme.texto"), { resultado: l.join(", "), rolls, pagina: 52 });
}
/** Cambiar el movimiento por volver a tirar iniciativa; solo cuenta si mejora (157). */
export async function reajustar(a) {
  const c = game.combat?.combatants.find(x => x.actor === a); if (!c || c.initiative === null) return avisar("Aviso.sinCombate");
  const r = await tirar(formulaIniciativa(a)), mejora = r.total > c.initiative;
  if (mejora) await c.update({ initiative: r.total });
  await gastarAccion(a, "mov");
  return nota(a, t("Reajustar.titulo"), t("Reajustar.texto"), { resultado: t(mejora ? "Reajustar.si" : "Reajustar.no", { n: r.total }), rolls: [r], pagina: 157 });
}

/** Al empezar un turno: se cierran Defender y el aturdimiento, y se renuevan las acciones. */
export async function alCambiarTurno(c, _antes, ahora) {
  const x = c.combatants.get(ahora?.combatantId), a = x?.actor; if (!a) return;
  if (game.user === game.users.activeGM) {
    if (a.statuses.has("defendiendo")) await a.poner("defendiendo", false);
    if (a.statuses.has("sorprendido") && c.round > 1) await a.poner("sorprendido", false);
    const n = a.getFlag(ID, "frenado") ?? 0; // Cuenta los turnos que pierde el movimiento.
    if (a.statuses.has("frenado")) { if (n <= 0) await a.poner("frenado", false); else await a.setFlag(ID, "frenado", n - 1); }
    await a.quitarTemporales(e => e.hasta === "turno");
    await a.setFlag(ID, "gastadas", { mov: 0, est: 0, lib: 0 }); await a.setFlag(ID, "ataques", 0);
    const vencido = e => e.hasta === "asalto" && c.round > e.ronda;
    for (const y of c.combatants) if (y.actor?.temporales?.some(vencido)) await y.actor.quitarTemporales(vencido);
    const l = c.getFlag(ID, "llegadas") ?? [], ya = l.filter(x => x.ronda <= c.round);
    if (ya.length) { await c.setFlag(ID, "llegadas", l.filter(x => x.ronda > c.round)); for (const x of ya) await nota(null, t("Llegada.titulo", { nombre: x.nombre }), t("Llegada.texto"), { img: x.img }); }
  }
  if (ajuste("avisoTurno") && a.isOwner && !game.user.isGM) ui.notifications.info(t("Aviso.turno", { nombre: a.name }));
}
/** Al acabar el combate se quitan las ayudas y estados que solo duraban turnos. */
export async function alTerminar(c) {
  if (game.user !== game.users.activeGM) return;
  for (const a of new Set(c.combatants.map(x => x.actor).filter(Boolean))) {
    for (const e of ["defendiendo", "sorprendido", "frenado"]) if (a.statuses.has(e)) await a.poner(e, false);
    await a.quitarTemporales(e => e.hasta !== "escena"); await a.setFlag(ID, "gastadas", { mov: 0, est: 0, lib: 0 }); await a.setFlag(ID, "ataques", 0);
    if (a.type === "ranger" && a.system.salud.temporal) await a.update({ "system.salud.temporal": 0 });
  }
}
/** Esconderse (162): lo que sacas es la dificultad para verte. */
export async function esconderse(a, x = {}) {
  const { probar } = await import("./tiradas.mjs"), r = await probar(a, "infiltration", { ...x, motivo: t("Esconderse.motivo") }); if (!r) return;
  await gastarAccion(a, "est"); await a.poner("oculto", true);
  return nota(a, t("Esconderse.titulo"), t("Esconderse.texto"), { resultado: t("Esconderse.dif", { n: r.total }), pagina: 162 });
}
/** Echar una mano (163): ventaja al primero que ataque a ese enemigo, o ↑1 a un compañero. */
export async function ayudar(a) {
  const { objetivos } = await import("./documentos.mjs"), o = objetivos()[0]?.actor; if (!o || o === a) return avisar("Aviso.marcaAyuda");
  const amigo = o.type === "ranger" || o.hasPlayerOwner;
  if (!await pedir("efecto", { uuid: o.uuid, e: amigo ? { nombre: t("Ayudar.titulo"), clave: "escalon.todo", valor: 1, hasta: "prueba" } : { nombre: t("Ayudar.contra"), clave: "blancoAyudado", valor: 1, hasta: "golpe" } })) return;
  await gastarAccion(a, "est"); return nota(a, t("Ayudar.titulo"), t(amigo ? "Ayudar.amigo" : "Ayudar.enemigo", { nombre: o.name }), { pagina: 163 });
}
/** Soltarse de un agarre (166): contra la Dureza de quien te sujeta. */
export async function soltarse(a) {
  const { probar } = await import("./tiradas.mjs"), u = a.getFlag(ID, "agarradoPor"), q = u ? await fromUuid(u) : null;
  const h = ["athletics", "brawn", "finesse"].sort((x, y) => a.habilidad(y).nivel - a.habilidad(x).nivel), op = h.map(k => `<option value="${k}">${t(`Hab.${k}`)}</option>`).join("");
  const r = await dialogo(t("Soltarse.titulo"), `<label class="pr-campo"><span>${t("Prueba.habilidad")}</span><select name="h">${op}</select></label>`, [boton("ok", "Tirar", "fa-hand-fist", f => f.elements.h.value, { default: true })]); if (!h.includes(r)) return;
  const l = await probar(a, r, { dif: q?.system.defensa?.toughness ?? null, contra: q?.name ?? "", motivo: t("Soltarse.titulo"), rapido: !!q }); if (!l) return;
  await gastarAccion(a, "est"); if (l.exito) await a.poner("agarrado", false);
}
export async function nuevaEscena({ dj = true } = {}) {
  for (const a of game.actors.filter(a => ["ranger", "zord", "megaforma", "amenaza", "vehiculo"].includes(a.type))) await a.reponer(["escena"]);
  for (const k of canvas?.tokens?.placeables ?? []) if (k.actor && !k.document.actorLink) await k.actor.reponer(["escena"]);
  for (const z of game.actors.filter(a => a.type === "zord" && a.system.enReparacion)) { await z.descansar(); await z.poner("tumbado", false); await z.update({ "system.enReparacion": false }); } // Vuelven enteros (136).
  const r = await tirar("1d2 + 1"); if (dj) await pedir("historia", { n: r.total, bando: "dj" });
  return nota(null, t("Escena.titulo"), t("Escena.texto"), { resultado: t("Escena.dj", { n: r.total }), rolls: [r], pagina: 91 });
}
export async function nuevaSesion(l) {
  const extra = l.reduce((s, a) => s + a.efecto("historia"), 0);
  for (const a of l) await a.reponer(["sesion", "escena"]);
  await game.settings.set(ID, "historia", { equipo: l.length + extra, dj: l.length });
  return nota(null, t("Sesion.titulo"), t("Sesion.texto", { equipo: l.length + extra, dj: l.length }), { pagina: 91 });
}
