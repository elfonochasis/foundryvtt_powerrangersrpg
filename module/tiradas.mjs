/** Pruebas, ataques, daño y botones de las tarjetas. */
import { ESENCIAS, HABILIDADES, ID, RAYO, SIN_ESPECIALIDAD, TAMANOS } from "./config.mjs";
import { contextoAtaque, danoTotal, leerPrueba, maximoDado, prepararPrueba } from "./reglas.mjs";
import { miRanger, objetivos } from "./documentos.mjs";
import { ajuste, avisar, boton, dialogo, flecha, gastarHistoria, historia, nota, pedir, pintar, t, tarjeta, tirar } from "./util.mjs";

/* ---------- El dado ---------- */

/** Tira lo que diga prepararPrueba y devuelve la tirada lista para guardar en la tarjeta. */
async function lanzar(p, { repetir = 0, suerte = false, fijo = 0 } = {}) {
  if (p.modo === "fallo" || p.modo === "pifia") return { roll: null, tirada: { d20: [0], ed: 0, dados: [], fijo: 0, sinTirar: p.modo } };
  const d20 = p.d20 ? `2d20${p.d20 > 0 ? "kh" : "kl"}` : "1d20";
  const cara = d => { const [n, c] = d.startsWith("d") ? [1, d.slice(1)] : d.split("d"); return `${n}d${c}${repetir === 2 ? "r<=2" : repetir === 1 || (suerte && Number(c) >= 4) ? "r1" : ""}`; };
  const dados = p.dados.map(cara), extra = !dados.length ? "" : dados.length === 1 ? ` + ${dados[0]}` : ` + {${dados.join(",")}}kh`;
  const roll = await tirar(`${d20}${extra}${fijo ? ` + ${fijo}` : ""}`), [base, ...resto] = roll.dice;
  const suma = x => x.results.filter(r => !r.rerolled).reduce((s, r) => s + r.result, 0);
  return { roll, tirada: { d20: base.results.map(r => r.result), ed: p.d20, dados: resto.map((x, i) => ({ dado: p.dados[i], valor: suma(x) })), fijo, critico: p.modo === "critico" } };
}
const leer = (tr, dif) => (tr.sinTirar ? { base: 0, mejor: 0, total: 0, exito: false, critico: false, pifia: tr.sinTirar === "pifia", uno: false, veces: 0 } : leerPrueba({ ...tr, dif }));
/** Lo que se dibuja: dados con su estado. */
function dibujar(tr, l) {
  let visto = false;
  return { ...l, sinTirar: tr.sinTirar ?? "", fijo: tr.fijo, ed: tr.ed, d20s: tr.d20.map(v => { const usa = !visto && v === l.base; if (usa) visto = true; return { v, usa }; }), dados: tr.dados.map(d => ({ ...d, usa: d.valor === l.mejor, max: d.valor === maximoDado(d.dado) })) };
}
const hayUno = tr => !tr.sinTirar && (tr.d20.includes(1) || tr.dados.some(d => d.valor === 1));

/** Consecuencias de pifias y críticos en las reservas (90-91). */
async function reservas(actor, l) {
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
const PENAS = { impedido: ["escalon", -1], agarrado: ["desventaja", 1] };

/**
 * Prueba de habilidad. Con Mayús (rapido) se salta el diálogo.
 * op: dif, especialidad, ventaja, desventaja, escalon, motivo, rapido, contra (nombre del rival).
 */
export async function probar(actor, hab, op = {}) {
  if (!actor) return avisar("Aviso.sinRanger");
  if (hab === "conditioning") return avisar("Aviso.aguante");
  const esp = actor.type === "ranger" ? actor.system.habilidades[hab].especialidades : [], r0 = reserva(actor, hab, op.especialidad);
  let v = { dif: op.dif ?? null, especialidad: op.especialidad ?? "", escalon: op.escalon ?? 0, ed: op.ventaja ? "v" : op.desventaja ? "d" : "", historiaEsp: false, eureka: false };
  const puedeEureka = HABILIDADES[hab] === "smarts" && actor.tieneRasgo?.("eureka") && actor.system.recurso.value > 0;
  if (!op.rapido) {
    const datos = { hab: t(`Hab.${hab}`), v, especialidades: esp, nivel: r0.nivel, dado: ["d20", "d2", "d4", "d6", "d8", "d10", "d12"][r0.nivel] ?? "", entrenada: r0.entrenada, puedeEureka, motivo: op.motivo ?? "", dificultades: [5, 10, 15, 20, 25, 30], puntos: ajuste("historia").equipo };
    const f = await dialogo(t("Prueba.titulo", { hab: t(`Hab.${hab}`) }), await pintar("dialogo-prueba", datos), [boton("tirar", "Tirar", "fa-dice-d20", f => Object.fromEntries(new FormData(f)), { default: true })], { icon: "fa-solid fa-dice-d20" });
    if (!f || typeof f !== "object") return null;
    v = { dif: f.dif === "" ? null : Number(f.dif), especialidad: f.especialidad ?? "", escalon: Number(f.escalon) || 0, ed: f.ed ?? "", historiaEsp: !!f.historiaEsp, eureka: !!f.eureka };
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
  if (!r.entrenada) mod("sinEntrenar", t("Desventaja"));
  for (const [e, [q, n]] of Object.entries(PENAS)) if (actor.statuses.has(e)) { if (q === "escalon") { escalon += n; mods.push([t(`Estado.${e}`), flecha(n)]); } else { desventaja = true; mods.push([t(`Estado.${e}`), t("Desventaja")]); } }
  const p = prepararPrueba({ nivel: r.nivel, escalon, ventaja, desventaja, especialidad: r.especial || v.historiaEsp, entrenada: r.entrenada });
  const { roll, tirada } = await lanzar(p, { repetir: r.repetir, suerte: r.suerte, fijo: r.fijo });
  const l = leer(tirada, v.dif), dada = await reservas(actor, l);
  const datos = { uuid: actor.uuid, nombre: actor.name, img: actor.img, color: actor.colorRanger, hab, titulo: t(`Hab.${hab}`), detalle: v.especialidad || (v.historiaEsp ? t("Prueba.comoEspecialista") : ""), motivo: op.motivo ?? "", contra: op.contra ?? "", quien: r.quien ?? "", dif: v.dif, mods, auto: p.modo === "auto" || p.modo === "critico", tirada, r: dibujar(tirada, l), dada, uno: hayUno(tirada), abierta: v.dif === null };
  await tarjeta("chat-prueba", datos, { actor, rolls: roll ? [roll] : [] });
  return { ...l, tirada };
}

/* ---------- Ataques ---------- */

const pies = (a, b) => { try { return a && b && canvas?.grid ? Math.max(0, Math.round(canvas.grid.measurePath([a.center, b.center]).distance)) : null; } catch { return null; } };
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

export async function atacar(actor, arma, i = 0, op = {}) {
  const m = arma?.system.modos[i];
  if (!actor || !m) return avisar("Aviso.sinModo");
  if (arma.system.clase === "poder" && actor.type === "ranger" && !actor.system.morfado && ajuste("exigirMorfado")) return avisar("Aviso.sinMorfar", { arma: arma.name });
  if (m.usos && m.gastados >= m.usos) return avisar("Aviso.sinUsos", { arma: `${arma.name}: ${m.nombre}` });
  const blancos = objetivos(), yo = actor.getActiveTokens?.()[0], opciones = opcionesAtaque(actor, arma, m), esp = actor.type === "ranger" ? actor.system.habilidades[m.habilidad]?.especialidades ?? [] : [];
  const primero = blancos[0], dist = pies(yo, primero), f = fijos(actor, arma, m);
  let v = { especialidad: esp.includes(arma.system.especialidad) ? arma.system.especialidad : esp[0] ?? "", defensa: m.defensa, escalon: 0, ed: "", cobertura: 0, apuntar: 0, defensaMas: false, historiaEsp: false, elegidas: opciones.filter(o => o.puesta).map(o => o.id), dif: null };
  if (!op.rapido) {
    const r = dadoAtaque(actor, arma, m, v.especialidad);
    const datos = { arma: arma.name, m, tipo: t(`Tipo.${m.tipo}`), v, esp, opciones: opciones.map(o => ({ ...o, efecto: [flecha(o.escalon), o.dano ? t("Ataque.masDano", { n: o.dano }) : "", o.coste ? t("Ataque.coste", { n: o.coste }) : ""].filter(Boolean).join(" · ") })), blancos: blancos.map(b => ({ nombre: b.name, img: b.document.texture.src, defensas: b.actor.system.defensa })), alcance: textoAlcance(actor, m), dist, dado: ["d20", "d2", "d4", "d6", "d8", "d10", "d12", "2d8"][r.nivel], entrenada: r.entrenada, libres: actor.system.acciones?.lib ?? 0, defensas: Object.values(ESENCIAS).map(k => ({ k, n: t(`Defensa.${k}`), sel: k === m.defensa })) };
    const x = await dialogo(`${arma.name}: ${m.nombre}`, await pintar("dialogo-ataque", datos), [boton("atacar", "Atacar", "fa-burst", form => { const d = new FormData(form); return { ...Object.fromEntries(d), elegidas: d.getAll("opcion") }; }, { default: true })], { icon: "fa-solid fa-burst", width: 520 });
    if (!x || typeof x !== "object") return null;
    v = { especialidad: x.especialidad ?? "", defensa: x.defensa, escalon: Number(x.escalon) || 0, ed: x.ed ?? "", cobertura: x.cobertura ? 1 : 0, apuntar: Number(x.apuntar) || 0, defensaMas: !!x.defensaMas, historiaEsp: !!x.historiaEsp, elegidas: x.elegidas, dif: x.dif ? Number(x.dif) : null };
  }
  const elegidas = opciones.filter(o => v.elegidas.includes(o.id)), coste = elegidas.reduce((s, o) => s + o.coste, 0);
  if (coste > (actor.system.poder?.value ?? 0)) return avisar("Aviso.sinPoder", { nombre: actor.name });
  if (v.historiaEsp && !(await gastarHistoria(actor))) return null;
  if (coste) await actor.gastar("poder", coste);
  if (m.usos) { const modos = arma.system.toObject().modos; modos[i].gastados++; await arma.update({ "system.modos": modos }); }

  const r = dadoAtaque(actor, arma, m, v.especialidad), color = m.nota.includes("según tu espectro") ? RAYO[actor.claveColor] : null;
  let tipo = m.tipo, dano = m.dano + (m.dano ? f.dano + elegidas.reduce((s, o) => s + o.dano, 0) : 0), aturde = m.aturde;
  if (color) { if (color[0] === "aturdir") { aturde = color[1]; dano = 0; } else [tipo, dano] = [color[0], color[1] + f.dano]; }
  const propios = r.escalon + f.escalon + m.escalon + v.escalon + elegidas.reduce((s, o) => s + o.escalon, 0), rolls = [], tiradas = [], lista = [], especial = r.especial || v.historiaEsp, repetir = Math.max(f.repetir, r.repetir), ignora = m.ignoraArmadura || elegidas.some(o => o.ignora);
  const contexto = b => {
    const d = b?.actor, st = d?.listaEstados ?? [], c = contextoAtaque({ distancia: m.distancia, a: actor.listaEstados, d: st, tamA: actor.system.tamano, tamD: m.area ? actor.system.tamano : d?.system.tamano ?? actor.system.tamano, defensa: v.defensa, pies: pies(yo, b), normal: m.alcance, maximo: m.maximo, cobertura: v.cobertura, apuntar: v.apuntar, alcanceNatural: alcanceNatural(actor), sinPenaLejos: !!actor.efecto("tirador"), resistente: !!d && (d.system.resistencias?.includes(tipo) || !!d.efecto(`resiste.${tipo}`)) });
    let esc = c.escalon + propios;
    if (d && actor.type === "ranger") {
      const dif = TAMANOS[d.system.tamano].orden - TAMANOS[actor.system.tamano].orden, p = pies(yo, b);
      if (actor.efecto("matagigantes")) { if (dif >= 2) { esc++; c.motivos.push(["dote", 1]); } if (dif > 5) { c.ventaja = true; c.motivos.push(["dote", "v"]); } }
      if (actor.efecto("campeon") && /masilla|putty|tenga/i.test(d.name)) { esc++; c.motivos.push(["dote", 1]); }
      if (actor.efecto("tirador") && m.distancia && p !== null && p <= 30) { esc += 2; c.motivos.push(["dote", 2]); }
    }
    return { ...c, escalon: esc };
  };
  const una = async c => {
    const p = prepararPrueba({ nivel: r.nivel, escalon: c.escalon, ventaja: c.ventaja || r.ventaja || v.ed === "v", desventaja: c.desventaja || v.ed === "d" || /con desventaja/.test(m.nota), especialidad: especial, entrenada: r.entrenada });
    const { roll, tirada } = await lanzar(p, { repetir, suerte: r.suerte, fijo: r.fijo }); if (roll) rolls.push(roll); tiradas.push(tirada); return tiradas.length - 1;
  };
  const visibles = blancos.length ? (m.area ? blancos : blancos.slice(0, Math.max(1, m.objetivos))) : [];
  const devastador = !m.distancia && !!actor.efecto("devastador");
  if (!visibles.length) { const c = contexto(null); lista.push({ uuid: "", nombre: v.dif ? t("Ataque.contraDif", { n: v.dif }) : t("Ataque.sinBlanco"), dif: v.dif, i: await una(c), motivos: c.motivos }); }
  else {
    const comun = m.area ? await una(contexto(null)) : null;
    for (const b of visibles) {
      const c = contexto(b), a = b.actor, s = a.system;
      const dif = (s.defensa?.[v.defensa] ?? 10) - (ignora && v.defensa === "toughness" ? (s.armaduraTotal ?? s.armadura ?? 0) : 0) + (v.defensaMas ? 5 : 0);
      lista.push({ uuid: a.uuid, nombre: b.name, img: b.document.texture.src, dif, fuera: c.fuera, seguro: c.criticoSeguro, i: comun ?? (await una(c)), motivos: c.motivos, debil: a.items.find(x => x.type === "rasgo" && x.system.accion.startsWith("puntoDebil"))?.system.accion ?? "" });
    }
    if (v.defensaMas) await (blancos[0].actor.hasPlayerOwner ? historia(-1) : historia(-1, "dj"));
  }
  const datos = { ataque: true, uuid: actor.uuid, nombre: actor.name, img: actor.img, color: actor.colorRanger, titulo: arma.name, detalle: m.nombre, defensa: v.defensa, defensaNombre: t(`Defensa.${v.defensa}`), dano, tipo, tipoNombre: t(`Tipo.${tipo}`), aturde, area: m.area, nota: color ? "" : m.nota, propios: flecha(propios), elegidas: elegidas.map(o => o.nombre), devastador, tiradas, blancos: lista, uno: false };
  resolver(datos);
  if (blancos.length) { const l = leer(tiradas[lista[0].i], lista[0].dif); datos.dada = await reservas(actor, l); }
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
    const a = await fromUuid(d.uuid); if (!(await gastarHistoria(a))) return;
    const lista = d.tiradas ?? [d.tirada], r = await repetirUno(lista.find(hayUno));
    if (d.ataque) resolver(d); else { const l = leer(d.tirada, d.dif); d.r = dibujar(d.tirada, l); d.uno = hayUno(d.tirada); }
    d.repetida = r.total;
    await m.update({ content: await pintar(m.flags[ID].plantilla, d), [`flags.${ID}.datos`]: d });
  },
  async dano(m, d, el, ev) {
    const b = d.blancos.find(b => b.uuid === el.dataset.uuid); if (!b || b.aplicado) return;
    const n = el.dataset.n ? Number(el.dataset.n) : b.dano, foco = await piezaFoco(b, ev);
    if (foco === null) return;
    if (await pedir("danar", { uuid: b.uuid, n, tipo: d.tipo, foco, tarjeta: m.id }) !== false) await pedir("marcar", { id: m.id, uuid: b.uuid, clave: "aplicado" });
  },
  async aturdir(m, d, el) { const b = d.blancos.find(b => b.uuid === el.dataset.uuid); if (b && !b.estadoPuesto && await pedir("aturdir", { uuid: b.uuid, n: b.aturde, tarjeta: m.id })) await pedir("marcar", { id: m.id, uuid: b.uuid, clave: "estadoPuesto" }); },
  async agarrar(m, d, el) { if (await pedir("estado", { uuid: el.dataset.uuid, estado: el.dataset.estado ?? "agarrado" })) await pedir("marcar", { id: m.id, uuid: el.dataset.uuid, clave: "estadoPuesto" }); },
  async enfrentar(_m, d, _el, ev) { const a = miRanger(); return a ? elegirHabilidad(a, d.hab, { dif: d.r.total + 1, contra: d.nombre, rapido: ev.shiftKey }) : avisar("Aviso.sinRanger"); },
  async responder(_m, d, _el, ev) { const a = miRanger(); return a ? probar(a, d.hab, { dif: d.dif, motivo: d.motivo, ventaja: d.ed === "v", desventaja: d.ed === "d", rapido: ev.shiftKey }) : avisar("Aviso.sinRanger"); },
  async caida(m, d, el) {
    const a = await fromUuid(d.uuid), q = el.dataset.q; if (!a?.isOwner) return;
    if (q === "normal") { await a.transformar(false); await a.update({ "system.salud.value": 1 }); await a.poner("inconsciente", true); }
    if (q === "derrota") await a.poner("derrotado", true);
    if (q === "costa") { if (a.usado("aTodaCosta")) return avisar("Aviso.yaUsado"); await a.marcarUso("aTodaCosta", "dia"); await a.update({ "system.aTodaCosta": true }); }
    if (q === "explota") { const { explotar } = await import("./maquinas.mjs"); await explotar(a); }
    d.hecho = t(`Caida.${q}`); await m.update({ content: await pintar("chat-caida", d), [`flags.${ID}.datos`]: d });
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
    const puede = ["enfrentar", "responder"].includes(k) || game.user.isGM || (k === "caida" ? fromUuidSync(f.datos.uuid)?.isOwner : mio);
    if (!puede) { b.remove(); continue; }
    b.addEventListener("click", async ev => {
      ev.preventDefault(); if (b.disabled) return; b.disabled = true; // Un doble clic no aplica el daño dos veces.
      try { await ACCIONES[k]?.(m, foundry.utils.deepClone(m.flags[ID].datos), b, ev); } finally { if (b.isConnected !== false) b.disabled = false; }
    });
  }
}
export const sinDado = h => SIN_ESPECIALIDAD.includes(h);
export { nota };
