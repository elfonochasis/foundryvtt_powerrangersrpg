/** Hasta la 1.1.5, Foundry vaciaba al guardar los rasgos, efectos y usos con un desplegable en blanco. Se recuperan una vez por mundo, del compendio. */
import { ID } from "./config.mjs";
import { t } from "./util.mjs";

const PACKS = { rol: "espectro", origen: "origenes", influencia: "influencias", dote: "dotes", poder: "poderes", mejora: "mejoras", equipo: "equipo", arma: "equipo" };
/** Lo que le falta a un objeto y su original sí tiene. No toca nada que ya esté relleno. */
export function loPerdido(mio, bueno) {
  const c = {};
  for (const k of ["rasgos", "efectos"]) if (Array.isArray(bueno[k]) && bueno[k].length && !mio[k]?.length) c[`system.${k}`] = bueno[k];
  if (bueno.uso?.accion && !mio.uso?.accion) c["system.uso"] = bueno.uso;
  return c;
}
export async function repararMundo() {
  if (game.user !== game.users.activeGM || game.settings.get(ID, "reparado")) return;
  const l = [...[...game.actors].map(a => [a, "items"]), [game, "items"]]; let n = 0;
  if (l.some(([d, k]) => d[k].size)) {
    const docs = {}; for (const p of new Set(Object.values(PACKS))) docs[p] = await game.packs.get(`${ID}.${p}`)?.getDocuments() ?? [];
    for (const [d, k] of l) for (const i of d[k]) {
      const o = docs[PACKS[i.type]]?.find(x => x.type === i.type && x.name === i.name); if (!o) continue;
      const c = loPerdido(i.system.toObject(), o.system.toObject()); if (Object.keys(c).length) { await i.update(c); n++; }
    }
  }
  await game.settings.set(ID, "reparado", true);
  if (n) ui.notifications.info(t("Aviso.reparado", { n }));
}
