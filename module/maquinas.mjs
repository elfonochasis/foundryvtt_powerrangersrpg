/** Zords, megaformas, vehículos y amenazas que crecen. */
import { COLORES, CRECIMIENTO, EQUIPOS_ZORD, EXPLOSIONES, ID, RASGOS_MEGAFORMA, RASGO_COLOR, TAMANOS } from "./config.mjs";
import { construirMegaforma, construirZord } from "./reglas.mjs";
import { cercanas } from "./mapa.mjs";
import { avisar, boton, dialogo, esc, nota, pedir, pintar, t, tirar } from "./util.mjs";

const pack = n => game.packs.get(`${ID}.${n}`);
export const docsDe = async n => (await pack(n)?.getDocuments()) ?? [];

/* ---------- Zords ---------- */

const modoZord = (nombre, distancia, z) => ({ nombre, habilidad: distancia ? "targeting" : "might", distancia, multiplo: 1, alcance: distancia ? z.ranged.alcance : z.melee.alcance, maximo: distancia ? z.ranged.maximo : 0, dano: distancia ? z.ranged.dano : z.melee.dano, tipo: distancia ? "energy" : "blunt", aturde: 0, escalon: distancia ? z.ranged.escalon : z.melee.escalon, objetivos: 1, area: distancia && z.ranged.area ? "20×20 pies" : "", defensa: distancia ? "evasion" : "toughness", usos: 0, gastados: 0, ignoraArmadura: false, nota: "" });

/** Datos de actor de un zord nuevo a partir de sus elecciones (132-139). */
export function datosZord({ nombre, equipo, color, rasgos, megaforma, crecimiento = [], conductor = "" }) {
  const z = construirZord(rasgos, crecimiento), claves = rasgos.map(r => r.split(":")[0]);
  const arma = (n, d) => { const m = modoZord(n, d, z); for (const x of z.notas) { const [q, k] = x.split("."); if ((q === "ranged") === d) { if (k === "armadura") m.ignoraArmadura = true; else if (k === "multi") m.objetivos = 2; else m.nota = t(`Zord.nota.${k}`); } } return { name: n, type: "arma", system: { clase: "incorporada", dado: -1, manos: 0, modos: [m] } }; };
  const items = [arma(t("Zord.cuerpo"), false), arma(t("Zord.disparo"), true)];
  for (const r of rasgos.filter(r => r.startsWith("additionalAttack"))) items.push(arma(t("Zord.adicional"), r.endsWith("ranged")));
  return { name: nombre, type: "zord", items, system: { equipo, color, conductor, tamano: z.tamano, salud: { value: z.salud, max: z.salud }, strength: z.strength, speed: z.speed, armadura: z.armadura, defensas: { toughness: z.toughness, evasion: z.evasion, willpower: 10, cleverness: 10 }, movimiento: { ...z.mov }, rasgosClave: ["callToAction", "recall", ...claves], megaforma, crecimiento, habilidades: [{ hab: "brawn", nombre: "", nivel: 3, especial: false, fijo: 0 }, { hab: "driving", nombre: "", nivel: z.conduccion, especial: false, fijo: 0 }, { hab: "initiative", nombre: "", nivel: z.iniciativa, especial: false, fijo: 0 }] } };
}
/** Diálogo para construir el zord de un Ranger según su nivel. */
export async function crearZord(ranger) {
  const rasgos = await docsDe("rasgosZord"), color = ranger.claveColor, niv = ranger.system.nivel, deNivel = ranger.rol?.system.rasgos.filter(r => r.clave === "rasgoZord" && r.nivel <= niv).length ?? 0, elegibles = rasgos.filter(r => !["callToAction", "recall"].includes(r.system.clave));
  const fijo = RASGO_COLOR[color] ?? "", huecos = deNivel + (fijo ? 0 : 1), crece = Math.floor(niv / 5);
  const opciones = elegibles.flatMap(r => (r.system.opciones.length ? r.system.opciones.map(o => [`${r.system.clave}:${o}`, `${r.name} (${t(`Zord.op.${o.replace(".", "_")}`)})`]) : [[r.system.clave, r.name]]));
  const r = await dialogo(t("Zord.crear"), await pintar("dialogo-zord", { equipos: Object.entries(EQUIPOS_ZORD).map(([k, l]) => ({ k, n: t(`Zord.equipo.${k}`), trae: l.map(c => rasgos.find(r => r.system.clave === c)?.name).join(", ") })), color: t(`Color.${color || "white"}`), fijo: rasgos.find(r => r.system.clave === fijo)?.name ?? "", huecos: Array(huecos).fill(opciones), crece: Array(crece).fill(CRECIMIENTO.map(k => [k, t(`Zord.crece.${k}`)])), mega: RASGOS_MEGAFORMA.map(k => [k, t(`Mega.rasgo.${k}`)]), nombre: t("Zord.de", { nombre: ranger.name }) }), [boton("ok", "Crear", "fa-robot", f => { const d = new FormData(f); return { ...Object.fromEntries(d), rasgos: d.getAll("rasgo").filter(Boolean), crecimiento: d.getAll("crece").filter(Boolean), megaforma: d.getAll("mega").filter(Boolean) }; }, { default: true })], { width: 560, icon: "fa-solid fa-robot" });
  if (!r || typeof r !== "object") return null;
  const op = k => (k === "enhance" ? "enhance:ranged.dano" : k === "increase" ? "increase:strength" : k === "additionalAttack" ? "additionalAttack:ranged" : k === "movementBooster" ? "movementBooster:ground" : k);
  const todos = [...EQUIPOS_ZORD[r.equipo].map(op), ...(fijo ? [op(fijo)] : []), ...r.rasgos], mega = r.megaforma.slice(0, 1 + todos.filter(x => x === "megaformTrait").length);
  if (todos.includes("titanBody") && todos.some(x => /^(hardenedChassis|lightChassis|ninjaPowered|upgrade)/.test(x))) return avisar("Aviso.titanico");
  const uuid = await pedir("crearZord", { uuid: ranger.uuid, zord: { nombre: r.nombre, equipo: t(`Zord.equipo.${r.equipo}`), color, rasgos: todos, megaforma: todos.includes("combiner") ? mega : [], crecimiento: r.crecimiento } });
  const z = uuid ? await fromUuid(uuid) : null; z?.sheet?.render({ force: true }); return z;
}
/** Lo crea quien dirige, porque un jugador no suele poder crear actores. Queda de los mismos dueños que el Ranger. */
export async function guardarZord(ranger, e) {
  const claves = new Set((await docsDe("rasgosZord")).map(r => r.system.clave)), textos = l => Array.isArray(l) && l.length < 20 && l.every(x => typeof x === "string");
  if (!textos(e?.rasgos) || !textos(e.megaforma) || !textos(e.crecimiento) || !e.rasgos.every(r => claves.has(r.split(":")[0]))) return false;
  const z = await Actor.implementation.create({ ...datosZord({ ...e, nombre: String(e.nombre || ranger.name).slice(0, 80), equipo: String(e.equipo).slice(0, 80), color: ranger.claveColor, conductor: ranger.uuid }), ownership: { ...ranger.ownership } });
  await ranger.update({ "system.zord": z.uuid }); return z.uuid;
}
/** Uno del compendio se copia al mundo; uno del mundo se enlaza. */
export async function asignarZord(ranger, uuid) {
  let z = await fromUuid(uuid); if (z?.type !== "zord") return false;
  if (z.pack) { if (!z.pack.startsWith(`${ID}.`)) return false; const { _id, ...d } = z.toObject(); z = await Actor.implementation.create({ ...d, folder: ranger.folder?.id ?? null, ownership: { ...ranger.ownership } }); }
  await z.update({ "system.conductor": ranger.uuid }); await ranger.update({ "system.zord": z.uuid }); return z.uuid;
}
/** Llamada a la acción: 3d2 asaltos (135); reliquia y tecnología lo acortan. */
export async function llamarZord(ranger) {
  const z = ranger.system.zord ? await fromUuid(ranger.system.zord) : null; if (!z) return avisar("Aviso.sinZord");
  if (z.system.enReparacion) return avisar("Aviso.enReparacion", { nombre: z.name });
  const r = await tirar("3d2"); let n = r.total; if (ranger.efecto("zordRapido")) n = Math.ceil(n / 2); n = Math.max(1, n + ranger.efecto("llegada"));
  if (game.combat?.started) await pedir("llegada", { nombre: z.name, img: z.miniatura, ronda: game.combat.round + n });
  return nota(ranger, t("Zord.llamada", { nombre: z.name }), t("Zord.llamadaTexto"), { img: z.miniatura, resultado: t("Zord.llega", { n, asalto: game.combat ? t("Zord.asalto", { n: game.combat.round + n }) : "" }), rolls: [r], pagina: 135 });
}

/* ---------- Megaforma ---------- */

export async function combinar(zords) {
  zords = zords.filter(z => z.type === "zord" && z.system.salud.value > 0);
  if (zords.length < 2 || !zords.some(z => z.system.rasgosClave.includes("combiner"))) return avisar("Aviso.faltanZords");
  const mejor = (z, d) => Math.max(0, ...z.items.filter(i => i.type === "arma").flatMap(i => i.system.modos).filter(m => m.distancia === d).map(m => m.dano));
  const piezas = zords.map(z => ({ strength: z.system.strength, speed: z.system.speed, toughness: z.system.defensa.toughness, evasion: z.system.defensa.evasion, mov: z.system.mov.ground, salud: z.system.salud.max, rasgos: z.system.megaforma, endurecido: z.system.rasgosClave.includes("hardenedChassis"), melee: mejor(z, false), ranged: mejor(z, true) }));
  const m = construirMegaforma(piezas), hab = {};
  for (const z of zords) for (const h of z.system.habilidades) if (!hab[h.hab] || h.nivel > hab[h.hab].nivel) hab[h.hab] = { hab: h.hab, nombre: h.nombre, nivel: h.nivel, especial: h.especial, fijo: 0 };
  if (hab.initiative) hab.initiative.nivel = Math.min(8, hab.initiative.nivel + zords.filter(z => z.system.rasgosClave.includes("lightChassis")).length);
  const items = zords.flatMap(z => z.items.filter(i => i.type === "arma").map(i => { const o = i.toObject(); delete o._id; o.name = `${i.name} (${z.name})`; return o; }));
  for (const e of m.especiales) items.push({ name: t(`Mega.especial.${e.tipo}`), type: "arma", system: { clase: "incorporada", dado: Math.max(1, hab.driving?.nivel ?? 1), manos: 0, modos: [{ nombre: t(`Mega.especial.${e.tipo}`), habilidad: e.tipo === "ranged" ? "targeting" : "might", distancia: e.tipo === "ranged", multiplo: 1, alcance: e.tipo === "ranged" ? 100 : 40, maximo: e.tipo === "ranged" ? 240 : 0, dano: e.dano, tipo: "energy", defensa: e.tipo === "ranged" ? "evasion" : "toughness", usos: e.usos }] } });
  const rolls = []; let listo = 0; for (const z of zords) { const f = z.system.rasgosClave.filter(k => k === "fastModulation").length, d = ["d6", "d4", "d2"][f], r = await tirar(d ? `1${d} + 1` : "2"); rolls.push(r); listo = Math.max(listo, r.total); }
  const a = await Actor.implementation.create({ name: t("Mega.nombre"), type: "megaforma", img: zords[0].img, prototypeToken: { texture: { src: zords[0].prototypeToken?.texture?.src ?? zords[0].img } }, items, system: { tamano: "towering", strength: m.strength, speed: m.speed, armadura: m.armadura, defensas: { toughness: m.toughness, evasion: m.evasion, willpower: 10, cleverness: 10 }, movimiento: { ground: m.mov, aerial: 0, swim: 0 }, habilidades: Object.values(hab), piezas: zords.map((z, i) => ({ uuid: z.uuid, nombre: z.name, img: z.img, color: z.system.color, rasgos: z.system.megaforma.map(k => t(`Mega.rasgo.${k}`)).join(", "), salud: { max: m.salud[i], value: Math.max(1, m.salud[i] - (z.system.salud.max - z.system.salud.value)) } })) } });
  if (game.combat?.started) await pedir("llegada", { nombre: a.name, img: a.miniatura, ronda: game.combat.round + listo });
  await nota(null, t("Mega.lista"), t("Mega.listaTexto"), { resultado: t("Mega.asaltos", { n: listo }), rolls, pagina: 139 }); a.sheet?.render({ force: true }); return a;
}
/** Al separarse, cada zord se queda con el daño de su pieza. */
export async function separar(mega) {
  for (const p of mega.system.piezas) { const z = p.uuid ? await fromUuid(p.uuid) : null; if (z) await z.update({ "system.salud.value": Math.max(0, Math.min(z.system.salud.max, p.salud.value <= 0 ? 0 : z.system.salud.max - (p.salud.max - p.salud.value))) }); }
  await nota(mega, t("Mega.separar"), t("Mega.separarTexto"));
}

/* ---------- Vehículos ---------- */
/** Explosión según el tamaño (177). */
export async function explotar(v) {
  const [f, radio] = EXPLOSIONES(TAMANOS[v.system.tamano].orden), r = await tirar(f);
  const k = v.getActiveTokens?.()[0], l = k ? cercanas(k, radio || Infinity).map(x => x.actor).filter(a => a !== v) : [];
  if (l.length) { const { pedirReaccion } = await import("./reacciones.mjs"); return pedirReaccion({ titulo: t("Explosion.titulo"), texto: t("Explosion.dano", { n: r.total, radio: radio ? t("Explosion.pies", { n: radio }) : t("Explosion.todo") }), victimas: l.map(actor => ({ actor, n: r.total })), dif: 14, habs: ["athletics", "acrobatics"], modo: "mitad", tipo: "fire", pagina: 177, actor: v }); }
  return nota(v, t("Explosion.titulo"), t("Explosion.texto"), { resultado: t("Explosion.dano", { n: r.total, radio: radio ? t("Explosion.pies", { n: radio }) : t("Explosion.todo") }), rolls: [r], pagina: 177 });
}

/* ---------- Amenazas que crecen ---------- */
/** Cambia a la otra forma: datos, ataques, tamaño de token y salud completa. */
export async function cambiarForma(a) {
  if (!game.user.isGM) return avisar("Aviso.soloDirector");
  const doc = (await docsDe("amenazas")).find(d => d.name === a.system.otraForma) ?? game.actors.find(x => x.type === "amenaza" && x.name === a.system.otraForma);
  if (!doc) return avisar("Aviso.sinForma", { nombre: a.system.otraForma || "—" });
  const o = doc.toObject(), antes = a.name, s = TAMANOS[o.system.tamano];
  await a.deleteEmbeddedDocuments("Item", a.items.map(i => i.id));
  await a.update({ name: o.name, img: a.img.startsWith(`systems/${ID}/`) ? o.img : a.img, system: o.system });
  await a.createEmbeddedDocuments("Item", o.items.map(({ _id, ...i }) => i));
  for (const k of a.getActiveTokens(true)) await k.document.update({ width: s.w, height: s.h, name: o.name });
  await nota(a, t(o.system.crecido ? "Forma.crece" : "Forma.cambia", { nombre: antes }), t("Forma.texto", { nombre: o.name, salud: o.system.salud.max }));
}
export const muestraColor = c => COLORES[c]?.c ?? "#8a93a8";
export { esc, pedir };
