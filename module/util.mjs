/** Utilidades comunes: textos, avisos, diálogos, cola del director y dados. */
import { ID, RUTA } from "./config.mjs";
import { aplicarModo } from "./compat.mjs";

export const t = (k, d) => (d ? game.i18n.format(`PR.${k}`, d) : game.i18n.localize(`PR.${k}`));
export const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
export const signo = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
export const flecha = n => (n > 0 ? `↑${n}` : n < 0 ? `↓${-n}` : "");
export const avisar = (k, d) => { ui.notifications.warn(t(k, d)); return null; };
export const ajuste = k => game.settings.get(ID, k);
export const pintar = (p, d) => foundry.applications.handlebars.renderTemplate(`${RUTA}/templates/${p}.hbs`, d);

export async function tirar(formula) { const r = new Roll(formula); await r.evaluate(); return r; }
export const boton = (action, label, icon, callback, x = {}) => ({ action, label: t(label), icon: `fa-solid ${icon}`, callback: callback ? (e, b, d) => callback(b.form, e, d) : undefined, ...x });
export const dialogo = (titulo, content, buttons, x = {}) => foundry.applications.api.DialogV2.wait({ classes: [ID, "pr-dialogo"], window: { title: titulo, icon: x.icon ?? "fa-solid fa-bolt" }, position: { width: x.width ?? 460 }, content, buttons, rejectClose: false, render: x.render });
export const confirmar = (titulo, texto) => foundry.applications.api.DialogV2.confirm({ classes: [ID, "pr-dialogo"], window: { title: titulo }, content: `<p>${texto}</p>`, rejectClose: false });

/** Publica una tarjeta. datos se guarda en las marcas para poder repintarla. */
export async function tarjeta(plantilla, datos, { actor = null, rolls = [], modo = null } = {}) {
  const m = { content: await pintar(plantilla, datos), speaker: ChatMessage.implementation.getSpeaker({ actor }), rolls, flags: { [ID]: { plantilla, datos } } };
  if (rolls.length) m.sound = CONFIG.sounds?.dice;
  return ChatMessage.implementation.create(aplicarModo(m, modo));
}
export const nota = (actor, titulo, texto, x = {}) => tarjeta("chat-nota", { titulo, texto, img: actor?.miniatura ?? actor?.img, nombre: actor?.name, color: actor?.colorRanger ?? "", ...x }, { actor, rolls: x.rolls ?? [] });

/* ---------- Lo que solo puede hacer el director ---------- */
/** Una petición detrás de otra: dos cambios a la vez no se pisan. */
let cola = Promise.resolve();
const enCola = f => { const r = cola.then(f, f); cola = r.catch(() => {}); return r; };
const entero = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const ESTADOS_LIBRES = new Set(["tumbado", "agarrado", "retenido", "aturdido"]);

const ORDENES = {
  /** Cambia la reserva de puntos de historia. Un jugador solo toca la del equipo. */
  async historia({ bando = "equipo", n }, user) {
    if (!entero(n, -20, 20) || !["equipo", "dj"].includes(bando) || (bando === "dj" && !user.isGM)) return false;
    const h = { ...ajuste("historia") };
    if (h[bando] + n < 0) return false;
    h[bando] += n; await game.settings.set(ID, "historia", h); return true;
  },
  async danar({ uuid, n, i = 0, tipo = "", foco = -1, tarjeta: id = "" }, user) {
    const a = await fromUuid(uuid), m = game.messages.get(id);
    if (!a?.recibirDano || !entero(n, 0, 200)) return false;
    // Un jugador solo aplica el daño que dice una tarjeta suya, y una vez por blanco.
    if (!user.isGM && !a.testUserPermission(user, "OWNER")) {
      const d = m?.getFlag(ID, "datos"), b = d?.blancos?.[i];
      if (!m || b?.uuid !== uuid || m.author?.id !== user.id || !b?.exito || b.aplicado || n > b.danoMax) return false;
    }
    return a.recibirDano(n, { tipo, foco });
  },
  async curar({ uuid, n }, user) { const a = await fromUuid(uuid); return a?.curar && entero(n, 0, 50) && (user.isGM || a.hasPlayerOwner) ? a.curar(n) : false; },
  async temporal({ uuid, n }, user) { const a = await fromUuid(uuid); if (a?.type !== "ranger" || !entero(n, 0, 10) || !(user.isGM || a.hasPlayerOwner)) return false; await a.update({ "system.salud.temporal": Math.max(n, a.system.salud.temporal) }); return true; },
  async poder({ uuids, n }, user) { for (const u of uuids ?? []) { const a = await fromUuid(u); if (a?.type === "ranger" && entero(n, 0, 10) && (user.isGM || a.hasPlayerOwner)) await a.update({ "system.poder.value": Math.min(a.system.poder.max, a.system.poder.value + n) }); } return true; },
  async estado({ uuid, estado, activo = true, por = "" }, user) { const a = await fromUuid(uuid); if (!a?.toggleStatusEffect || (!user.isGM && !ESTADOS_LIBRES.has(estado) && !a.testUserPermission(user, "OWNER"))) return false; await a.poner(estado, !!activo); if (estado === "agarrado" && activo) await a.setFlag(ID, "agarradoPor", String(por)); return true; },
  /** Aturdir n (107): sin movimiento n turnos, o inconsciente si iguala la salud que le queda. */
  async aturdir({ uuid, n, i = 0, tarjeta: id = "" }, user) {
    const a = await fromUuid(uuid), m = game.messages.get(id), b = m?.getFlag(ID, "datos")?.blancos?.[i];
    if (!a?.poner || !entero(n, 1, 20) || (!user.isGM && !(m?.author?.id === user.id && b?.uuid === uuid && b.exito && n <= b.aturde && !b.estadoPuesto))) return false;
    if (n >= (a.system.salud?.value ?? 0)) { await a.poner("inconsciente", true); await a.poner("derrotado", true); } else { await a.poner("frenado", true); await a.setFlag(ID, "frenado", n); }
    return true;
  },
  /** Efecto breve sobre alguien: a compañeros, casi cualquiera; a un enemigo, solo la ayuda para atacarlo (163). */
  async efecto({ uuid, e }, user) {
    const a = await fromUuid(uuid); if (!a?.ponerTemporal || !/^(escalon|ventaja|defensa|repetir|dado|resiste)\.\w+$|^blancoAyudado$/.test(e?.clave ?? "") || !entero(e.valor, -10, 20) || !["prueba", "golpe", "turno", "asalto", "escena"].includes(e.hasta)) return false;
    if (!user.isGM && !a.hasPlayerOwner && e.clave !== "blancoAyudado") return false;
    await a.ponerTemporal({ nombre: String(e.nombre ?? "").slice(0, 80), clave: e.clave, valor: e.valor, hasta: e.hasta, ...(Number.isInteger(e.ronda) ? { ronda: e.ronda } : {}) }); return true;
  },
  /** Ha recibido un ataque: se gasta lo que valía contra uno solo. */
  async golpeado({ uuid }) {
    const a = await fromUuid(uuid); if (!a?.quitarTemporales) return false;
    await a.quitarTemporales(e => e.hasta === "golpe"); if (a.efecto("cancion") && game.combat) await a.setFlag(ID, "cancion", `${game.combat.id}.${game.combat.round}`); return true;
  },
  /** Un compañero pone 1 de poder para la acción de otro (53). */
  async pagar({ uuid, n }, user) { const a = await fromUuid(uuid); return a?.type === "ranger" && entero(n, 1, 3) && (user.isGM || a.hasPlayerOwner) ? a.gastar("poder", n) : false; },
  async reaccionar(d, user) { return entero(d.i, 0, 99) ? (await import("./reacciones.mjs")).reaccionar(d, user) : false; },
  /** Quien pilota apunta en el combate cuándo llega su zord. */
  async llegada({ nombre, img, ronda }) { const c = game.combat; if (!c || !entero(ronda, 1, 999)) return false; await c.setFlag(ID, "llegadas", [...(c.getFlag(ID, "llegadas") ?? []), { nombre: String(nombre).slice(0, 80), img: String(img), ronda }]); return true; },
  async crearZord({ uuid, zord }, user) { const a = await fromUuid(uuid); return a?.type === "ranger" && (user.isGM || a.testUserPermission(user, "OWNER")) ? (await import("./maquinas.mjs")).guardarZord(a, zord) : false; },
  async asignarZord({ uuid, zord }, user) { const a = await fromUuid(uuid); return a?.type === "ranger" && (user.isGM || a.testUserPermission(user, "OWNER")) ? (await import("./maquinas.mjs")).asignarZord(a, zord) : false; },
  /** Quien cae elige, aunque la tarjeta la publicara otro. */
  async cerrarCaida({ id, hecho }, user) {
    const m = game.messages.get(id), f = m?.flags?.[ID], a = f?.plantilla === "chat-caida" && !f.datos.hecho ? await fromUuid(f.datos.uuid) : null; if (!a || !(user.isGM || a.testUserPermission(user, "OWNER"))) return false;
    const datos = { ...foundry.utils.deepClone(f.datos), hecho: String(hecho ?? "").slice(0, 120) }; await m.update({ content: await pintar(f.plantilla, datos), [`flags.${ID}.datos`]: datos }); return true;
  },
  /** Marca un botón de tarjeta como usado. */
  async marcar({ id, i, clave }, user) {
    const m = game.messages.get(id), f = m?.flags?.[ID]; if (!f || (!user.isGM && m.author?.id !== user.id)) return false;
    const datos = foundry.utils.deepClone(f.datos), b = datos.blancos?.[i]; if (!b || !["aplicado", "historiaDada", "estadoPuesto"].includes(clave)) return false;
    b[clave] = true; await m.update({ content: await pintar(f.plantilla, datos), [`flags.${ID}.datos`]: datos }); return true;
  }
};
export const atender = (d, { user } = {}) => {
  // Sin remitente fiable (v13) solo se admite lo que haría cualquier jugador.
  const quien = user instanceof foundry.documents.User ? user : { isGM: false, id: d.de };
  return ORDENES[d?.orden] ? enCola(() => ORDENES[d.orden](d, quien)) : false;
};
export async function pedir(orden, d = {}) {
  const dj = game.users.activeGM;
  if (game.user === dj) return enCola(() => ORDENES[orden](d, game.user));
  if (!dj) return avisar("Aviso.sinDirector") ?? false;
  try { return await dj.query(`${ID}.orden`, { orden, de: game.user.id, ...d }); } catch (e) { console.error(`${ID} |`, e); avisar("Aviso.sinRespuesta"); return false; }
}
export const historia = (n, bando = "equipo") => pedir("historia", { n, bando });
/** Gasta puntos de historia; quien dirige usa los suyos salvo con personajes de jugador. */
export async function gastarHistoria(actor, n = 1) {
  const bando = actor?.type === "ranger" || actor?.hasPlayerOwner ? "equipo" : "dj";
  return (await historia(-n, bando)) || (avisar("Aviso.sinHistoria"), false);
}
export const rangers = () => { const l = game.actors.filter(a => a.type === "ranger"), c = l.filter(a => a.hasPlayerOwner); return c.length ? c : l; };
