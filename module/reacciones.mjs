/** Quien sufre algo tira para evitarlo: caídas (183), explosiones (177) y poderes de área con dificultad. */
import { ID } from "./config.mjs";
import { danoTrasReaccion } from "./reglas.mjs";
import { reservas, tiradaSeca } from "./tiradas.mjs";
import { avisar, pintar, t, tarjeta } from "./util.mjs";

/** victimas: [{ actor, n }]. modo: caida, mitad o todo. */
export function pedirReaccion({ titulo, texto = "", victimas, dif, habs, modo, estado = "", siempre = false, tipo = "", pagina = 0, actor = null }) {
  const l = victimas.map(({ actor: a, n = 0 }) => ({ uuid: a.uuid, nombre: a.name, img: a.miniatura ?? a.img, n, dif: dif ?? 10 + n, jugador: !!a.hasPlayerOwner, hecho: "" }));
  if (!l.length) return avisar("Aviso.sinSeleccion");
  return tarjeta("chat-reaccion", { titulo, texto, img: actor?.miniatura ?? actor?.img ?? "", color: actor?.colorRanger ?? "", habs: habs.map(k => ({ k, n: t(`Hab.${k}`) })), modo, estado, siempre, tipo, pagina, victimas: l }, { actor });
}
/** Lo ejecuta quien dirige: tira, aplica y repinta la tarjeta. */
export async function reaccionar({ id, i, hab = "" }, user) {
  const m = game.messages.get(id), d = foundry.utils.deepClone(m?.flags?.[ID]?.datos ?? {}), v = d.victimas?.[i], a = v ? await fromUuid(v.uuid) : null;
  if (!a || v.hecho || (hab && !d.habs.some(h => h.k === hab)) || !(user.isGM || a.testUserPermission(user, "OWNER"))) return false;
  let l = null; if (hab) { l = (await tiradaSeca(a, hab, v.dif)).lectura; await reservas(a, l); }
  const n = danoTrasReaccion(v.n, d.modo, l), cae = d.estado && (d.siempre || !l?.exito);
  if (n) await a.recibirDano(a.type === "megaforma" ? n * a.system.piezas.filter(p => p.salud.value > 0).length : n, { tipo: d.tipo });
  if (cae) await a.poner(d.estado, true);
  v.hecho = [l ? `${t(`Hab.${hab}`)} ${l.total}: ${t(l.exito ? (l.critico ? "Prueba.critico" : "Prueba.exito") : l.pifia ? "Prueba.pifia" : "Prueba.fallo")}` : t("Reaccion.encaja"), n ? t("Reaccion.dano", { n }) : v.n ? t("Reaccion.nada") : "", cae ? t(`Estado.${d.estado}`) : ""].filter(Boolean).join(" · ");
  await m.update({ content: await pintar("chat-reaccion", d), [`flags.${ID}.datos`]: d }); return true;
}
