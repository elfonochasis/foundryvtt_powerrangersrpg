/** Pruebas, ataques, daño y botones de las tarjetas. */
import { ESENCIAS, HABILIDADES, ID, RAYO, SIN_ESPECIALIDAD, TAMANOS } from "./config.mjs";
import { contextoAtaque, danoTotal, ladoArea, leerPrueba, maximoDado, prepararPrueba, tamanoArea } from "./reglas.mjs";
import { gastarAccion, gastarAtaque } from "./combate.mjs";
import { adyacentes, enArea, pies, rivales } from "./mapa.mjs";
import { miRanger, objetivos } from "./documentos.mjs";
import { ajuste, avisar, boton, dialogo, flecha, gastarHistoria, historia, nota, pedir, pintar, t, tarjeta, tirar } from "./util.mjs";

/* ---------- El dado ---------- */

/** Tira lo que diga prepararPrueba y devuelve la tirada lista para guardar en la tarjeta. */
async function lanzar(p, { repetir = 0, suerte = false, fijo = 0, dado = 0 } = {}) {
  if (p.modo === "fallo" || p.modo === "pifia") return { roll: null, tirada: { d20: [0], ed: 0, dados: [], fijo: 0, sinTirar: p.modo } };
  const d20 = p.d20 ? `2d20${p.d20 > 0 ? "kh" : "kl"}` : "1d20";
  const cara = d => { const [n, c] = d.startsWith("d") ? [1, d.slice(1)] : d.split("d"); return `${n}d${c}${repetir === 2 ? "r<=2" : repetir === 1 || (suerte && Number(c) >= 4) ? "r1" : ""}`; };
  const dados = p.dados.map(cara), extra = !dados.length ? "" : dados.length === 1 ? ` + ${dados[0]}` : ` + {${dados.join(",")}}kh`;
  const roll = await tirar(`${d20}${extra}${dado ? ` + 1d${dado}` : ""}${fijo ? ` + ${fijo}` : ""}`), [base, ...resto] = roll.dice, ayuda = dado ? resto.pop() : null;
  const suma = x => x.results.filter(r => !r.rerolled).reduce((s, r) => s + r.result, 0);
  return { roll, tirada: { d20: base.results.map(r => r.result), ed: p.d20, dados: resto.map((x, i) => ({ dado: p.dados[i], valor: suma(x) })), fijo: fijo + (ayuda ? suma(ayuda) : 0), critico: p.modo === "critico" } };
}
const leer = (tr, dif) => (tr.sinTirar ? { base: 0, mejor: 0, total: 0, exito: false, critico: false, pifia: tr.sinTirar === "pifia", uno: false, veces: 0 } : leerPrueba({ ...tr, dif }));
/** Lo que se dibuja: dados con su estado. */
function dibujar(tr, l) {
  let visto = false;
  return { ...l, sinTirar: tr.sinTirar ?? "", fijo: tr.fijo, ed: tr.ed, d20s: tr.d20.map(v => { const usa = !visto && v === l.base; if (usa) visto = true; return { v, usa }; }), dados: tr.dados.map(d => ({ ...d, usa: d.valor === l.mejor, max: d.valor === maximoDado(d.dado) })) };
}
const hayUno = tr => !tr.sinTirar && (tr.d20.includes(1) || tr.dados.some(d => d.valor === 1));

/** Consecuencias de pifias y críticos en las reservas (90-91). */
export async function reservas(actor, l) {
  if (!ajuste("historiaAuto")) return "";
  if (l.pifia && l.uno && actor?.type === "ranger") return (await historia(1)) ? "equipo" : "";
  if (l.critico && l.exito && game.user.isGM && actor && actor.type === "amenaza") return (await historia(1, "dj")) ? "dj" : "";
  return "";
}

/* ---------- Pruebas ---------- */

/** Quién conduce tira por zords y vehículos. */
function reserva(actor, hab, especialidad) {
  if (["zord", "vehiculo", "megaforma"].includes(actor.type) && hab === "driving" && actor.piloto) return { ...actor.piloto.habilidad("driving", "Zord"), quien: actor.piloto.name };
  return actor.habilidad(hab, especialidad);
}
const PENAS = { impedido: ["escalon", -1], asustado: ["escalon", -2], agarrado: ["desventaja", 1] };
/** Tirada sin diálogo ni tarjeta, para las reacciones. */
export async function tiradaSeca(actor, hab, dif) {
  const r = reserva(actor, hab); let { escalon } = r, desventaja = false;
  for (const [e, [q, n]] of Object.entries(PENAS)) if (actor.statuses.has(e)) { if (q === "escalon") escalon += n; else desventaja = true; }
  const { roll, tirada } = await lanzar(prepararPrueba({ nivel: r.nivel, escalon, ventaja: r.ventaja, desventaja, especialidad: r.especial, entrenada: r.entrenada }), { repetir: r.repetir, suerte: r.suerte, fijo: r.fijo, dado: r.dado });
  return { roll, lectura: leer(tirada, dif) };
}
/** Influencias, lastres y dotes con una ventaja que depende de la situación: se ofrecen y quien juega decide. */
const condicionales = a => (a.type !== "ranger" ? [] : [...a.items].flatMap(i => {
  const s = i.system, l = [], pon = (texto, malo) => l.push({ id: `${i.id}:${malo ? "d" : "v"}`, nombre: i.name, texto, malo });
  if (i.type === "influencia") { if (/^ventaja/i.test(s.ventaja)) pon(s.ventaja, false); if (s.conLastre && /desventaja/i.test(s.lastre)) pon(s.lastre, true); }
  if (i.type === "dote" && !s.efectos.some(e => e.clave.startsWith("ventaja"))) { const x = s.descripcion.replace(/<[^>]+>/g, " ").trim(); if (/^ventaja/i.test(x)) pon(x.split(/[.] /)[0], false); }
  return l;
}));

/**
 * Prueba de habilidad. Con Mayús (rapido) se salta el diálogo.
 * op: dif, especialidad, ventaja, desventaja, escalon, motivo, rapido, contra (nombre del rival).
 */
export async function probar(actor, hab, op = {}) {
  if (!actor) return avisar("Aviso.sinRanger");
  if (hab === "conditioning") return avisar("Aviso.aguante");
  const esp = actor.type === "ranger" ? actor.system.habilidades[hab].especialidades : [], r0 = reserva(actor, hab, op.especialidad);
  let v = { dif: op.dif ?? null, especialidad: op.especialidad ?? "", escalon: op.escalon ?? 0, cond: [], cerca: 0, ed: op.ventaja ? "v" : op.desventaja ? "d" : "", historiaEsp: false, eureka: false };
  const puedeEureka = HABILIDADES[hab] === "smarts" && actor.tieneRasgo?.("eureka") && actor.system.recurso.value > 0;
  const cond = condicionales(actor), yo = actor.getActiveTokens?.()[0], cerca = game.combat?.started && hab !== "initiative" ? adyacentes(yo).filter(k => rivales(yo, k)).length : 0;
  if (!op.rapido) {
    const datos = { hab: t(`Hab.${hab}`), v, cond, cerca, especialidades: esp, nivel: r0.nivel, dado: ["d20", "d2", "d4", "d6", "d8", "d10", "d12"][r0.nivel] ?? "", entrenada: r0.entrenada, puedeEureka, motivo: op.motivo ?? "", dificultades: [5, 10, 15, 20, 25, 30], puntos: ajuste("historia").equipo };
    const f = await dialogo(t("Prueba.titulo", { hab: t(`Hab.${hab}`) }), await pintar("dialogo-prueba", datos), [boton("tirar", "Tirar", "fa-dice-d20", f => { const d = new FormData(f); return { ...Object.fromEntries(d), cond: d.getAll("cond") }; }, { default: true })], { icon: "fa-solid fa-dice-d20" });
    if (!f || typeof f !== "object") return null;
    v = { dif: f.dif === "" ? null : Number(f.dif), especialidad: f.especialidad ?? "", escalon: Number(f.escalon) || 0, ed: f.ed ?? "", historiaEsp: !!f.historiaEsp, eureka: !!f.eureka, cond: f.cond ?? [], cerca: f.cerca ? cerca : 0 };
  }
  if (v.historiaEsp && !(await gastarHistoria(actor))) return null;
  if (v.eureka && !(await actor.gastar("recurso", 1))) return null;
  const r = reserva(actor, hab, v.especialidad), mods = [];
  let { escalon, ventaja } = r, desventaja = false;
  const mod = (k, n) => mods.push([t(`Mod.${k}`), n]);
  if (escalon) mod("propio", flecha(escalon));
  if (v.escalon) { escalon += v.escalon; mod("situacion", flecha(v.escalon)); }
  if (ventaja) mod("dote", t("Ventaja"));
  if (v.ed === "v" || v.eureka) { ventaja = true; mod(v.eureka ? "eureka" : "situacion", t("Ventaja")); }
  if (v.ed === "d") { desventaja = true; mod("situacion", t("Desventaja")); }
  for (const c of cond.filter(c => v.cond.includes(c.id))) { if (c.malo) desventaja = true; else ventaja = true; mods.push([c.nombre, t(c.malo ? "Desventaja" : "Ventaja")]); }
  if (v.cerca) { escalon -= v.cerca; mod("rodeado", flecha(-v.cerca)); }
  if (r.dado) mod("inspirado", `1d${r.dado}`);
  if (!r.entrenada) mod("sinEntrenar", t("Desventaja"));
  for (const [e, [q, n]] of Object.entries(PENAS)) if (actor.statuses.has(e)) { if (q === "escalon") { escalon += n; mods.push([t(`Estado.${e}`), flecha(n)]); } else { desventaja = true; mods.push([t(`Estado.${e}`), t("Desventaja")]); } }
  const suyo = hab === "driving" && actor.type === "zord" && actor.piloto?.system.zord === actor.uuid && actor.piloto.tieneRasgo("zord"); // Al volante de tu zord no hay desventaja (48).
  const p = prepararPrueba({ nivel: r.nivel, escalon, ventaja, desventaja: desventaja && !suyo, especialidad: r.especial || v.historiaEsp, entrenada: r.entrenada || suyo });
  const { roll, tirada } = await lanzar(p, { repetir: r.repetir, suerte: r.suerte, fijo: r.fijo, dado: r.dado });
  await actor.consumir([hab, HABILIDADES[hab], "todo"]);
  const l = leer(tirada, v.dif), dada = await reservas(actor, l);
  const datos = { uuid: actor.uuid, nombre: actor.name, img: actor.miniatura, color: actor.colorRanger, hab, titulo: t(`Hab.${hab}`), detalle: v.especialidad || (v.historiaEsp ? t("Prueba.comoEspecialista") : ""), motivo: op.motivo ?? "", contra: op.contra ?? "", quien: r.quien ?? "", dif: v.dif, mods, auto: p.modo === "auto" || p.modo === "critico", tirada, r: dibujar(tirada, l), dada, uno: hayUno(tirada), abierta: v.dif === null };
  await tarjeta("chat-prueba", datos, { actor, rolls: roll ? [roll] : [] });
  return { ...l, tirada };
}

/* ---------- Ataques ---------- */

const alcanceNatural = a => TAMANOS[a.system.tamano]?.alcance ?? 5;
export const textoAlcance = (a, m) => (m.distancia ? (m.alcance ? `${m.alcance}/${m.maximo}` : "—") : String(m.alcance || alcanceNatural(a) * m.multiplo)) + " ft";

/** Ventajas de clase, dotes y poderes que se pueden elegir al atacar. */
export function opcionesAtaque(a, arma, m) {
  if (a.type !== "ranger") return [];
  const s = a.system, niv = s.nivel, r = [], M = s.morfado, tabla = s.recursoTabla, poder = arma.system.clase === "poder", marcial = arma.system.clase === "natural", mas = (id, x) => r.push({ id, nombre: t(`Ataque.${id}`), coste: 0, dano: 0, escalon: 0, ...x });
  if (!m.distancia) {
    if (a.tieneRasgo("golpePoder") && M) mas("golpePoder", { coste: 1, dano: Number(tabla) });
    if (a.tieneRasgo("golpeSolitario")) mas("golpeSolitario", { escalon: Number(tabla.slice(1)) });
    if (a.tieneRasgo("bonoGolpe") && M) mas("bonoGolpe", { coste: 1, escalon: niv >= 11 ? 4 : niv >= 8 ? 3 : niv >= 5 ? 2 : 1 });
    if (a.tieneRasgo("focoEquipo")) mas("focoEquipo", { escalon: niv >= 18 ? 2 : 1 });
  } else {
    if (a.tieneRasgo("punteria")) mas("punteria", { dano: niv >= 18 ? 2 : 1 });
    if (a.tieneRasgo("disparoPenetrante") && poder) mas("disparoPenetrante", { coste: 2, escalon: Math.max(0, Number(tabla) - 1) });
  }
  const tiene = n => a.items.some(i => i.type === "poder" && i.name === n);
  if (poder && tiene("Golpe de poder de la Red")) for (const n of [1, 2, 3]) mas(`red${n}`, { coste: n, dano: n });
  const min = a.getFlag(ID, "minuto") ?? [];
  if (poder && min.includes("potenciar")) mas("potenciar", { escalon: 1, puesta: true });
  if (marcial && min.includes("penetrar")) mas("penetrar", { ignora: true, puesta: true });
  if (marcial && min.includes("ninja")) mas("ninja", { dano: 1, puesta: true });
  return r;
}
/** Lo que suma siempre por dotes y clase. */
function fijos(a, arma, m) {
  if (a.type !== "ranger") return { dano: 0, escalon: 0, repetir: 0 };
  const c = arma.system.clase, k = ["armaPoder", "blaster", "marcial"].filter(k => (k === "armaPoder" && (c === "poder" || c === "blaster")) || (k === "blaster" && c === "blaster") || (k === "marcial" && c === "natural")), e = x => a.efecto(x);
  return { dano: k.reduce((s, x) => s + e(`dano.${x}`), 0) + e(`dano.${m.habilidad}`) + (c === "natural" ? e(`dano.marcial.${m.habilidad}`) : 0), escalon: k.filter(x => x !== "armaPoder" || c === "poder").reduce((s, x) => s + e(`escalon.${x}`), 0), repetir: c === "poder" && e("repetir12.armaPoder") ? 2 : 0 };
}
function dadoAtaque(a, arma, m, especialidad) {
  const s = arma.system;
  if (s.especialidad === "reliquia" && a.type === "ranger") return { nivel: ["d2", "d4", "d6", "d8", "d10", "d12", "2d8"].indexOf(a.system.recursoTabla) + 1 || 1, entrenada: true, especial: true, escalon: a.habilidad(m.habilidad).escalon, ventaja: a.habilidad(m.habilidad).ventaja, repetir: 0, suerte: a.habilidad(m.habilidad).suerte, fijo: 0 };
  if (s.dado >= 0) return { nivel: s.dado, entrenada: true, especial: s.especial, escalon: 0, ventaja: false, repetir: 0, suerte: false, fijo: 0 };
  if (a.type !== "ranger" && a.piloto) return a.piloto.habilidad("driving", "Zord");
  return a.habilidad(m.habilidad, especialidad);
}

/** op: rapido, blancos (fichas), veces (tiradas repartidas entre los blancos), area (texto), comun (una tirada para todos). */
export async function atacar(actor, arma, i = 0, op = {}) {
  const base = arma?.system.modos[i], m = base && op.area ? { ...base, area: op.area } : base;
  if (!actor || !m) return avisar("Aviso.sinModo");
  if (arma.system.clase === "poder" && actor.type === "ranger" && !actor.system.morfado && ajuste("exigirMorfado")) return avisar("Aviso.sinMorfar", { arma: arma.name });
  if (m.usos && m.gastados >= m.usos) return avisar("Aviso.sinUsos", { arma: `${arma.name}: ${m.nombre}` });
  let blancos = op.blancos ?? objetivos(); const yo = actor.getActiveTokens?.()[0], opciones = opcionesAtaque(actor, arma, m), esp = actor.type === "ranger" ? actor.system.habilidades[m.habilidad]?.especialidades ?? [] : [];
  const lado = /l[ií]nea/i.test(m.area) ? 0 : ladoArea(m.area), extra = lado && blancos.length === 1 ? enArea(blancos[0], lado).filter(k => k !== yo) : [];
  let elegidos = extra.filter(k => rivales(yo, k)).map(k => k.id);
  const primero = blancos[0], dist = pies(yo, primero), f = fijos(actor, arma, m);
  let v = { especialidad: esp.includes(arma.system.especialidad) ? arma.system.especialidad : esp[0] ?? "", defensa: m.defensa, escalon: 0, ed: "", cobertura: 0, apuntar: 0, defensaMas: false, historiaEsp: false, elegidas: opciones.filter(o => o.puesta).map(o => o.id), dif: null };
  if (!op.rapido) {
    const r = dadoAtaque(actor, arma, m, v.especialidad);
    const datos = { arma: arma.name, m, tipo: t(`Tipo.${m.tipo}`), v, esp, opciones: opciones.map(o => ({ ...o, efecto: [flecha(o.escalon), o.dano ? t("Ataque.masDano", { n: o.dano }) : "", o.coste ? t("Ataque.coste", { n: o.coste }) : ""].filter(Boolean).join(" · ") })), enArea: extra.map(k => ({ id: k.id, nombre: k.name, on: elegidos.includes(k.id) })), area: m.area, blancos: blancos.map(b => ({ nombre: b.name, img: b.document.texture.src, defensas: b.actor.system.defensa })), alcance: textoAlcance(actor, m), dist, dado: ["d20", "d2", "d4", "d6", "d8", "d10", "d12", "2d8"][r.nivel], entrenada: r.entrenada, libres: actor.system.acciones?.lib ?? 0, defensas: Object.values(ESENCIAS).map(k => ({ k, n: t(`Defensa.${k}`), sel: k === m.defensa })) };
    const x = await dialogo(`${arma.name}: ${m.nombre}`, await pintar("dialogo-ataque", datos), [boton("atacar", "Atacar", "fa-burst", form => { const d = new FormData(form); return { ...Object.fromEntries(d), elegidas: d.getAll("opcion"), enArea: d.getAll("enArea") }; }, { default: true })], { icon: "fa-solid fa-burst", width: 520 });
    if (!x || typeof x !== "object") return null;
    v = { especialidad: x.especialidad ?? "", defensa: x.defensa, escalon: Number(x.escalon) || 0, ed: x.ed ?? "", cobertura: x.cobertura ? 1 : 0, apuntar: Number(x.apuntar) || 0, defensaMas: !!x.defensaMas, historiaEsp: !!x.historiaEsp, elegidas: x.elegidas, dif: x.dif ? Number(x.dif) : null }; elegidos = x.enArea ?? [];
  }
  blancos = [...blancos, ...extra.filter(k => elegidos.includes(k.id))];
  const elegidas = opciones.filter(o => v.elegidas.includes(o.id)), coste = elegidas.reduce((s, o) => s + o.coste, 0);
  if (coste > (actor.system.poder?.value ?? 0)) return avisar("Aviso.sinPoder", { nombre: actor.name });
  if (v.historiaEsp && !(await gastarHistoria(actor))) return null;
  if (coste) await actor.gastar("poder", coste);
  await gastarAtaque(actor); if (v.apuntar) await gastarAccion(actor, "lib", v.apuntar);
  if (m.usos) { const modos = arma.system.toObject().modos; modos[i].gastados++; await arma.update({ "system.modos": modos }); }

  const r = dadoAtaque(actor, arma, m, v.especialidad), color = m.nota.includes("según tu espectro") ? RAYO[actor.claveColor] : null;
  let tipo = m.tipo, dano = m.dano + (m.dano ? f.dano + elegidas.reduce((s, o) => s + o.dano, 0) : 0), aturde = m.aturde;
  if (color) { if (color[0] === "aturdir") { aturde = color[1]; dano = 0; } else [tipo, dano] = [color[0], color[1] + f.dano]; }
  const propios = r.escalon + actor.efecto("escalon.ataque") + f.escalon + m.escalon + v.escalon + elegidas.reduce((s, o) => s + o.escalon, 0), rolls = [], tiradas = [], lista = [], especial = r.especial || v.historiaEsp, repetir = Math.max(f.repetir, r.repetir, actor.efecto("repetir.ataque")), ventajaMia = r.ventaja || !!actor.efecto("ventaja.ataque"), ignora = m.ignoraArmadura || elegidas.some(o => o.ignora);
  const contexto = b => {
    const d = b?.actor, st = d?.listaEstados ?? [], c = contextoAtaque({ distancia: m.distancia, a: actor.listaEstados, d: st, tamA: actor.system.tamano, tamD: lado ? tamanoArea(lado) : m.area ? actor.system.tamano : d?.system.tamano ?? actor.system.tamano, defensa: v.defensa, pies: pies(yo, b), normal: m.alcance, maximo: m.maximo, cobertura: v.cobertura, apuntar: v.apuntar, alcanceNatural: alcanceNatural(actor), sinPenaLejos: !!actor.efecto("tirador"), resistente: !!d && (d.system.resistencias?.includes(tipo) || !!d.efecto(`resiste.${tipo}`)) });
    let esc = c.escalon + propios;
    if (d && !m.distancia) { const p = pies(yo, b), a = m.alcance || alcanceNatural(actor) * m.multiplo; if (p !== null && p > a) c.motivos.push(["lejosCuerpo", 0]); }
    if (d?.temporales?.some(e => e.clave === "blancoAyudado")) { c.ventaja = true; c.motivos.push(["ayuda", "v"]); }
    if (d?.efecto?.("cancion") && game.combat?.started && d.getFlag(ID, "cancion") !== `${game.combat.id}.${game.combat.round}`) { if (c.desventaja) c.fuera = true; c.desventaja = true; c.motivos.push(["cancion", "d"]); }
    if (d && actor.type === "ranger") {
      const dif = TAMANOS[d.system.tamano].orden - TAMANOS[actor.system.tamano].orden, p = pies(yo, b);
      if (actor.efecto("matagigantes")) { if (dif >= 2) { esc++; c.motivos.push(["dote", 1]); } if (dif > 5) { c.ventaja = true; c.motivos.push(["dote", "v"]); } }
      if (actor.efecto("campeon") && /masilla|putty|tenga/i.test(d.name)) { esc++; c.motivos.push(["dote", 1]); }
      if (actor.efecto("tirador") && m.distancia && p !== null && p <= 30) { esc += 2; c.motivos.push(["dote", 2]); }
    }
    return { ...c, escalon: esc };
  };
  const una = async c => {
    const p = prepararPrueba({ nivel: r.nivel, escalon: c.escalon, ventaja: c.ventaja || ventajaMia || v.ed === "v", desventaja: c.desventaja || v.ed === "d" || /con desventaja/.test(m.nota), especialidad: especial, entrenada: r.entrenada });
    const { roll, tirada } = await lanzar(p, { repetir, suerte: r.suerte, fijo: r.fijo, dado: r.dado }); if (roll) rolls.push(roll); tiradas.push(tirada); return tiradas.length - 1;
  };
  const visibles = !blancos.length ? [] : op.veces ? Array.from({ length: op.veces }, (_, n) => blancos[n % blancos.length]) : m.area || op.comun ? blancos : blancos.slice(0, Math.max(1, m.objetivos));
  const devastador = !m.distancia && !!actor.efecto("devastador");
  if (!visibles.length) { const c = contexto(null); lista.push({ uuid: "", nombre: v.dif ? t("Ataque.contraDif", { n: v.dif }) : t("Ataque.sinBlanco"), dif: v.dif, i: await una(c), motivos: c.motivos }); }
  else {
    const comun = m.area || op.comun ? await una(contexto(null)) : null;
    for (const b of visibles) {
      const c = contexto(b), a = b.actor, s = a.system;
      const dif = (s.defensa?.[v.defensa] ?? 10) - (ignora && v.defensa === "toughness" ? (s.armaduraTotal ?? s.armadura ?? 0) : 0) + (v.defensaMas ? 5 : 0);
      lista.push({ uuid: a.uuid, nombre: b.name, img: b.document.texture.src, dif, fuera: c.fuera, seguro: c.criticoSeguro, i: comun ?? (await una(c)), motivos: c.motivos, debil: a.items.find(x => x.type === "rasgo" && x.system.accion.startsWith("puntoDebil"))?.system.accion ?? "" });
    }
    if (v.defensaMas) await (blancos[0].actor.hasPlayerOwner ? historia(-1) : historia(-1, "dj"));
  }
  const datos = { ataque: true, uuid: actor.uuid, nombre: actor.name, img: actor.miniatura, color: actor.colorRanger, titulo: arma.name, detalle: m.nombre, defensa: v.defensa, defensaNombre: t(`Defensa.${v.defensa}`), dano, tipo, tipoNombre: t(`Tipo.${tipo}`), aturde, area: m.area, nota: color ? "" : m.nota, propios: flecha(propios), elegidas: elegidas.map(o => o.nombre), devastador, tiradas, blancos: lista, uno: false };
  resolver(datos);
  if (blancos.length) { const l = leer(tiradas[lista[0].i], lista[0].dif); datos.dada = await reservas(actor, l); }
  await actor.consumir(["ataque", m.habilidad, HABILIDADES[m.habilidad], "todo"]);
  if (actor.statuses.has("oculto")) await actor.poner("oculto", false); // Atacar te delata (168).
  for (const u of new Set(lista.map(b => b.uuid).filter(Boolean))) { const a = await fromUuid(u); if (a?.temporales?.some(e => e.hasta === "golpe") || a?.efecto?.("cancion")) await pedir("golpeado", { uuid: u }); }
  return tarjeta("chat-ataque", datos, { actor, rolls });
}
/** Calcula aciertos y daño de una tarjeta de ataque a partir de sus tiradas. */
export function resolver(d) {
  for (const b of d.blancos) {
    const tr = d.tiradas[b.i], l = leer(tr, b.fuera ? Infinity : b.dif), crit = l.exito && (l.critico || b.seguro);
    Object.assign(b, { r: dibujar(tr, l), total: l.total, exito: l.exito === true, abierto: l.exito === null, critico: !!crit, pifia: l.pifia, veces: l.veces, dano: l.exito ? danoTotal(d.dano, l.veces, crit, d.devastador) : 0, danoBase: l.exito ? d.dano * l.veces : 0, aturde: l.exito ? d.aturde * l.veces : 0, motivosTexto: b.motivos.map(([k, n]) => `${t(`Motivo.${k}`)} ${n === "v" ? t("Ventaja") : n === "d" ? t("Desventaja") : flecha(n)}`).join(" · ") });
    b.danoMax = b.dano; b.golpeDebil = "";
    if (b.debil && b.exito && !d.area) { const [, n, q] = b.debil.split(":"); if (l.total > b.dif + Number(n)) { b.golpeDebil = t(`Ataque.debil.${q}`); if (q === "derrota") b.dano = b.danoMax = Math.max(b.dano, 99); } }
  }
  d.uno = d.tiradas.some(hayUno) && !d.blancos.some(b => b.aplicado || b.estadoPuesto);
  return d;
}

/* ---------- Botones de las tarjetas ---------- */

/** Repite un único dado que haya salido 1 (91): el d20 si lo es; si no, el dado mayor. */
async function repetirUno(tr) {
  const k = tr.d20.indexOf(1), cara = k >= 0 ? 20 : null, d = cara ? null : tr.dados.filter(d => d.valor === 1).sort((a, b) => maximoDado(b.dado) - maximoDado(a.dado))[0];
  const roll = await tirar(`1d${cara ?? maximoDado(d.dado)}`);
  if (cara) tr.d20[k] = roll.total; else d.valor = roll.total;
  return roll;
}
const ACCIONES = {
  async repetir(m, d) {
    const a = await fromUuid(d.uuid), gratis = a?.getFlag(ID, "repeticion") ?? 0;
    if (gratis) await a.setFlag(ID, "repeticion", gratis - 1); else if (!(await gastarHistoria(a))) return;
    const lista = d.tiradas ?? [d.tirada], r = await repetirUno(lista.find(hayUno));
    if (d.ataque) resolver(d); else { const l = leer(d.tirada, d.dif); d.r = dibujar(d.tirada, l); d.uno = hayUno(d.tirada); }
    d.repetida = r.total;
    await m.update({ content: await pintar(m.flags[ID].plantilla, d), [`flags.${ID}.datos`]: d });
  },
  async dano(m, d, el, ev) {
    const i = Number(el.dataset.i), b = d.blancos[i]; if (!b || b.aplicado) return;
    const n = el.dataset.n ? Number(el.dataset.n) : b.dano, foco = await piezaFoco(b, ev);
    if (foco === null) return;
    if (await pedir("danar", { uuid: b.uuid, n, tipo: d.tipo, foco, i, tarjeta: m.id }) !== false) await pedir("marcar", { id: m.id, i, clave: "aplicado" });
  },
  async aturdir(m, d, el) { const i = Number(el.dataset.i), b = d.blancos[i]; if (b && !b.estadoPuesto && await pedir("aturdir", { uuid: b.uuid, n: b.aturde, i, tarjeta: m.id })) await pedir("marcar", { id: m.id, i, clave: "estadoPuesto" }); },
  async agarrar(m, d, el) { if (await pedir("estado", { uuid: el.dataset.uuid, estado: el.dataset.estado ?? "agarrado", por: d.uuid })) await pedir("marcar", { id: m.id, i: Number(el.dataset.i), clave: "estadoPuesto" }); },
  async reaccion(m, _d, el) { await pedir("reaccionar", { id: m.id, i: Number(el.dataset.i), hab: el.dataset.hab ?? "" }); },
  /** Las que no son de un jugador, con su mejor habilidad de las que valen. */
  async reaccionTodos(m, d) { for (const [i, v] of d.victimas.entries()) { if (v.hecho || v.jugador) continue; const a = await fromUuid(v.uuid), hab = d.habs.map(h => h.k).sort((x, y) => a.habilidad(y).nivel - a.habilidad(x).nivel)[0]; await pedir("reaccionar", { id: m.id, i, hab }); } },
  async enfrentar(_m, d, _el, ev) { const a = miRanger(); return a ? elegirHabilidad(a, d.hab, { dif: d.r.total + 1, contra: d.nombre, rapido: ev.shiftKey }) : avisar("Aviso.sinRanger"); },
  async responder(_m, d, _el, ev) { const a = miRanger(); return a ? probar(a, d.hab, { dif: d.dif, motivo: d.motivo, ventaja: d.ed === "v", desventaja: d.ed === "d", rapido: ev.shiftKey }) : avisar("Aviso.sinRanger"); },
  async caida(m, d, el) {
    const a = await fromUuid(d.uuid), q = el.dataset.q; if (!a?.isOwner) return;
    if (q === "normal") { await a.transformar(false); await a.update({ "system.salud.value": 1 }); await a.poner("inconsciente", true); }
    if (q === "derrota") await a.poner("derrotado", true);
    if (q === "costa") { if (a.usado("aTodaCosta")) return avisar("Aviso.yaUsado"); await a.marcarUso("aTodaCosta", "dia"); await a.update({ "system.aTodaCosta": true }); }
    let x = "";
    if (q === "explota") { // Corpulencia DIF 14 o explota (177).
      const l = (await tiradaSeca(a, "brawn", 14)).lectura; x = ` (${t("Hab.brawn")} ${l.total})`;
      if (!l.exito) { const { explotar } = await import("./maquinas.mjs"); await explotar(a); }
      d.hecho = t(l.exito ? "Caida.estrella" : "Caida.explota") + x;
    } else d.hecho = t(`Caida.${q}`);
    await m.update({ content: await pintar("chat-caida", d), [`flags.${ID}.datos`]: d });
  }
};
async function piezaFoco(b, ev) {
  const a = await fromUuid(b.uuid); if (a?.type !== "megaforma" || !ev.shiftKey) return -1;
  const r = await dialogo(t("Mega.foco"), `<label class="pr-campo"><span>${t("Mega.pieza")}</span><select name="p">${a.system.piezas.map((p, i) => `<option value="${i}">${foundry.utils.escapeHTML(p.nombre)}</option>`).join("")}</select></label>`, [boton("ok", "Aceptar", "fa-crosshairs", f => Number(f.elements.p.value), { default: true })]);
  return typeof r === "number" ? r : null;
}
export async function elegirHabilidad(a, hab, op) {
  const lista = Object.keys(HABILIDADES).filter(h => h !== "conditioning"), r = await dialogo(t("Prueba.elegir"), `<label class="pr-campo"><span>${t("Prueba.habilidad")}</span><select name="h">${lista.map(h => `<option value="${h}" ${h === hab ? "selected" : ""}>${t(`Hab.${h}`)}</option>`).join("")}</select></label>`, [boton("ok", "Seguir", "fa-dice-d20", f => f.elements.h.value, { default: true })]);
  return typeof r === "string" && lista.includes(r) ? probar(a, r, op) : null;
}

/** Engancha los botones y quita los que no son para quien mira. */
export function prepararMensaje(m, html) {
  const f = m.flags?.[ID]; if (!f?.plantilla) return;
  const raiz = html instanceof HTMLElement ? html : html[0]; raiz.classList.add("pr-mensaje");
  for (const b of raiz.querySelectorAll("[data-pr]")) {
    const k = b.dataset.pr, mio = m.isAuthor ?? m.author === game.user;
    const puede = k === "reaccionTodos" ? game.user.isGM && f.datos.victimas.some(v => !v.hecho && !v.jugador) : ["enfrentar", "responder"].includes(k) || game.user.isGM || (k === "reaccion" ? !!fromUuidSync(b.dataset.uuid)?.isOwner : false) || (k === "caida" ? fromUuidSync(f.datos.uuid)?.isOwner : mio);
    if (!puede) { b.remove(); continue; }
    b.addEventListener("click", async ev => {
      ev.preventDefault(); if (b.disabled) return; b.disabled = true; // Un doble clic no aplica el daño dos veces.
      try { await ACCIONES[k]?.(m, foundry.utils.deepClone(m.flags[ID].datos), b, ev); } finally { if (b.isConnected !== false) b.disabled = false; }
    });
  }
}
export const sinDado = h => SIN_ESPECIALIDAD.includes(h);
export { nota };
