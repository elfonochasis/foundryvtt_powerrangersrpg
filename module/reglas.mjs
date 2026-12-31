/** Reglas puras: sin Foundry, para poder probarlas con los ejemplos del manual. */
import { ARMADURAS, DEFENSAS, ESCALERA, ESENCIAS, HABILIDADES, TAMANOS } from "./config.mjs";

const limitar = (n, a, b) => Math.min(b, Math.max(a, n));

/**
 * Prepara una prueba (88-90): nivel de habilidad, escalones, ventaja, desventaja y especialidad.
 * Devuelve qué dados se tiran. Nivel 0 sin entrenar tira con desventaja.
 */
export function prepararPrueba({ nivel = 0, escalon = 0, ventaja = false, desventaja = false, especialidad = false, entrenada = nivel > 0 } = {}) {
  const final = nivel + escalon;
  if (final < 0) return { final, modo: final === -1 ? "fallo" : "pifia", dados: [], d20: 0 };
  const i = limitar(final, 0, 10), mala = desventaja || !entrenada;
  const ed = ventaja === mala ? 0 : ventaja ? 1 : -1;
  const mayor = Math.min(i, 8); // Éxito automático y crítico tiran 3d6 si se quiere tirar.
  const dados = mayor === 0 ? [] : especialidad ? ESCALERA.slice(1, mayor + 1).reverse() : [ESCALERA[mayor]];
  return { final, modo: i === 10 ? "critico" : i === 9 ? "auto" : "tirada", dados, d20: ed };
}
export const maximoDado = d => ({ "2d8": 16, "3d6": 18 }[d] ?? Number(d.slice(1)));

/** Lee una tirada ya hecha. d20: valores; dados: [{dado, valor}]; dif puede ser null. */
export function leerPrueba({ d20, ed = 0, dados = [], fijo = 0, dif = null, critico = false }) {
  const base = ed > 0 ? Math.max(...d20) : ed < 0 ? Math.min(...d20) : d20[0];
  const mejor = dados.length ? Math.max(...dados.map(d => d.valor)) : 0, total = base + mejor + fijo;
  const exito = dif === null ? null : total >= dif;
  const maximo = critico || dados.some(d => d.valor === maximoDado(d.dado));
  return { base, mejor, total, exito, critico: exito !== false && maximo, pifia: base === 1 && exito === false, uno: base === 1, veces: exito && dif > 0 ? Math.max(1, Math.floor(total / dif)) : exito ? 1 : 0 };
}
/** Daño total: el efecto se repite por doblar o triplicar la defensa y una vez más con un crítico (170). «Golpe devastador» triplica (57). */
export const danoTotal = (dano, veces, critico, devastador = false) => dano * veces + (critico ? dano * (devastador ? 2 : 1) : 0);

/** Tabla 10-2 (167): atacar a algo mayor sube, a algo menor baja. */
export function escalonTamano(atacante, defensor) {
  const d = (TAMANOS[defensor]?.orden ?? 1) - (TAMANOS[atacante]?.orden ?? 1);
  return Math.sign(d) * Math.floor(Math.abs(d) / 2);
}

/**
 * Suma modificadores por alcance, tamaño, cobertura, estados… (166-168, 187).
 * a y d son listas de estados. Devuelve escalón, ventaja, desventaja y los motivos.
 */
export function contextoAtaque({ distancia = false, a = [], d = [], tamA = "common", tamD = "common", defensa = "toughness", pies = null, normal = 0, maximo = 0, cobertura = 0, apuntar = 0, resistente = false, alcanceNatural = 5, sinPenaLejos = false } = {}) {
  const r = { escalon: 0, ventaja: false, desventaja: false, criticoSeguro: false, motivos: [], fuera: false }, tiene = (l, ...k) => k.some(x => l.includes(x));
  const esc = (n, m) => { if (n) { r.escalon += n; r.motivos.push([m, n]); } }, mas = m => { r.ventaja = true; r.motivos.push([m, "v"]); }, menos = m => { r.desventaja = true; r.motivos.push([m, "d"]); };
  esc(escalonTamano(tamA, tamD), "tamano");
  if (distancia) {
    if (pies !== null && maximo && pies > maximo) r.fuera = true;
    else if (pies !== null && normal && pies > normal && !sinPenaLejos) menos("lejos");
    if (pies !== null && pies <= alcanceNatural) esc(-1, "cuerpoACuerpo");
    if (cobertura) esc(-2, "cobertura");
    esc(Math.min(3, apuntar), "apuntar");
  }
  if (tiene(a, "cegado")) menos("cegado");
  if (tiene(a, "invisible", "oculto")) mas("oculto");
  if (tiene(a, "tumbado") && !distancia) esc(-1, "tumbado");
  if (tiene(a, "agarrado")) menos("agarrado");
  if (tiene(a, "impedido")) esc(-1, "impedido");
  if (tiene(a, "asustado")) esc(-2, "asustado");
  if (tiene(d, "tumbado")) distancia ? menos("objetivoTumbado") : mas("objetivoTumbado");
  if (tiene(d, "retenido", "aturdido", "cegado", "inconsciente", "dormido")) mas("objetivoIndefenso");
  if (tiene(d, "inconsciente", "dormido")) r.criticoSeguro = true;
  if (tiene(d, "agarrado") && !distancia && defensa === "evasion") mas("objetivoAgarrado");
  if (tiene(d, "inmovilizado")) esc(1, "objetivoInmovil");
  if (tiene(d, "sorprendido")) esc(1, "objetivoSorprendido");
  if (tiene(d, "invisible", "oculto")) menos("objetivoOculto");
  if (resistente) menos("resistencia");
  if (tiene(d, "defendiendo")) { if (r.desventaja) esc(-1, "defendiendo"); else menos("defendiendo"); } // Con desventaja previa, además baja un escalón (162).
  return r;
}

/** El tamaño de un ataque de área es el de lo que ocupa (164, tabla 10-1): 20×20 pies cuentan como gigantesco. */
export const tamanoArea = lado => ["small", "common", "large", "huge", "gigantic", "towering", "titanic"][limitar(Math.round(lado / 5), 0, 6)];
/** «20×20 ft» o «radio 20 ft»: el lado que cubre. */
export function ladoArea(texto) { const m = String(texto ?? "").match(/\d+/); return m ? Number(m[0]) * (/radio/i.test(texto) ? 2 : 1) : 0; }
/** Lo que duele tras tirar para evitarlo. Caída (183): mitad, otra vez con un crítico, y el doble con pifia. */
export function danoTrasReaccion(n, modo, l) {
  if (!l) return n;
  if (l.pifia && modo === "caida") return n * 2;
  if (!l.exito) return n;
  if (modo === "todo") return 0;
  const m = Math.ceil(n / 2); return modo === "caida" && l.critico ? Math.ceil(m / 2) : m;
}
/** Efectos de duración corta que valen para esa tirada. */
export const sirvePara = (clave, claves) => { const [q, k] = clave.split("."); return ["escalon", "ventaja", "repetir", "dado"].includes(q) && claves.includes(k); };

/** Acciones por turno según Velocidad (157). */
export const accionesPorTurno = v => (v <= 0 ? { mov: 0, est: 0, lib: 0 } : v === 1 ? { mov: 1, est: 0, lib: 0 } : { mov: 1, est: 1, lib: Math.max(0, v - 2) });

/** Subidas de esencia acumuladas hasta un nivel. La tabla guarda «strength:2,social:1» por nivel. */
export function subidasHasta(tabla = [], nivel = 1) {
  const r = { strength: 0, speed: 0, smarts: 0, social: 0 };
  for (const s of tabla.slice(0, nivel)) for (const p of (s ?? "").split(",").filter(Boolean)) { const [k, n] = p.split(":"); r[k] += Number(n); }
  return r;
}

/** Suma los modificadores declarados en dotes, poderes, orígenes… clave → total. */
export function sumarEfectos(lista, morfado) {
  const r = {};
  for (const e of lista) if (!e.cuando || (e.cuando === "morfado") === !!morfado) r[e.clave] = (r[e.clave] ?? 0) + e.valor;
  return r;
}

/** Derivados de un personaje. Todo entra por parámetros para poder probarlo. */
export function derivarRanger(s, { rol = null, origen = null, efectos = [] } = {}) {
  const ef = sumarEfectos(efectos, s.morfado), sub = subidasHasta(rol?.subidas, s.nivel), r = { ef, esencias: {}, defensas: {}, puntos: {} };
  for (const [e, d] of Object.entries(ESENCIAS)) {
    const total = s.esencias[e].puntos + (s.mejoraOrigen === e ? 1 : 0) + sub[e] + s.esencias[e].ajuste + (ef[`esencia.${e}`] ?? 0);
    r.esencias[e] = { total, actual: Math.max(0, total - s.esencias[e].perdida), rol: sub[e] };
    const gastado = Object.entries(HABILIDADES).filter(([, x]) => x === e).reduce((t, [h]) => t + s.habilidades[h].rangos + s.habilidades[h].especialidades.length - s.habilidades[h].gratis, 0);
    r.puntos[e] = { total, gastado, quedan: total - gastado };
    r.defensas[d] = 10 + r.esencias[e].actual + s.defensas[d] + (ef[`defensa.${d}`] ?? 0) + (ef["defensa.todas"] ?? 0);
  }
  const armadura = s.morfado ? (ARMADURAS[s.armadura] ?? 0) + (ef.armadura ?? 0) : 0;
  r.armadura = armadura; r.defensas.toughness += armadura;
  r.saludMax = Math.max(1, (origen?.salud ?? 1) + s.habilidades.conditioning.rangos + s.salud.extra + (ef.salud ?? 0));
  r.poderMax = Math.max(0, (rol?.poder?.[s.nivel - 1] ?? 0) + (ef.poder ?? 0));
  r.recurso = rol?.recurso?.[s.nivel - 1] ?? "";
  r.recursoMax = rol?.gastable ? Number(r.recurso) || 0 : 0;
  r.movimiento = { ground: Math.max(0, (origen?.movimiento ?? 30) + s.movimiento.ground + (ef["mov.ground"] ?? 0)), aerial: s.movimiento.aerial + (ef["mov.aerial"] ?? 0), swim: s.movimiento.swim + (ef["mov.swim"] ?? 0) };
  r.acciones = accionesPorTurno(r.esencias.speed.actual);
  r.ataques = s.morfado ? 1 + (rol?.ataquesExtra ?? []).filter(n => s.nivel >= n).length : 1;
  return r;
}

/** Salto (181): lo que sobra sobre la dificultad son pies; transformado, el triple. */
export const SALTOS = { largo: 10, largoCarrera: 5, alto: 18, altoCarrera: 13 };
export const distanciaSalto = (total, tipo, morfado) => Math.max(0, total - SALTOS[tipo]) * (morfado ? 3 : 1);

/** Zord de nueva creación (134-139). rasgos: claves con opción, «increase:strength». */
export function construirZord(rasgos = [], crecimiento = []) {
  const z = { tamano: "huge", salud: 6, strength: 6, speed: 4, armadura: 1, dureza: 0, mov: { ground: 40, aerial: 0, swim: 0 }, iniciativa: 3, conduccion: 1, melee: { dano: 2, escalon: 0, alcance: 10, ataques: 1 }, ranged: { dano: 2, escalon: 0, alcance: 50, maximo: 120, area: false }, notas: [] };
  const H = {
    heavyChassis: () => { z.strength++; z.salud++; }, hardenedChassis: () => { z.strength++; z.armadura += 2; }, lightChassis: () => { z.speed++; z.iniciativa++; },
    increase: o => { z[o || "strength"] = Math.min(15, z[o || "strength"] + 2); }, auxiliaryZord: () => { z.strength += 2; z.salud += 2; z.melee.dano++; }, carrier: () => { z.strength += 2; z.salud += 2; },
    blastAttack: () => { z.ranged.area = true; }, extraAttack: () => { z.melee.ataques++; }, martialZord: () => { z.melee.escalon++; }, zeroG: () => { z.mov.aerial = Math.max(z.mov.aerial, 60); z.ranged.escalon++; },
    movementBooster: o => { if (o === "aerial" || o === "swim") z.mov[o] = z.mov[o] ? z.mov[o] + 30 : 45; else z.mov.ground += 30; },
    titanBody: () => { z.tamano = "towering"; z.salud += 2; z.melee.dano = Math.max(3, z.melee.dano + 1); z.ranged.dano = Math.max(3, z.ranged.dano + 1); z.strength++; z.speed -= 2; },
    enhance: o => { const [q = "ranged", m = "escalon"] = (o || "").split("."); if (m === "dano") z[q].dano++; else if (m === "escalon") z[q].escalon++; else if (m === "alcance") { if (q === "melee") z.melee.alcance *= 2; else { z.ranged.alcance += 30; z.ranged.maximo += 60; } } else z.notas.push(`${q}.${m}`); },
    upgradeThunder: () => { z.speed++; z.conduccion++; z.melee.dano++; z.ranged.dano++; }, upgradeShogun: () => { z.strength++; z.melee.escalon++; }, upgradeSuperZeo: () => { z.dureza += 2; z.salud += 2; z.ranged.escalon++; }, upgradeRescue: () => { z.strength++; z.speed++; z.armadura++; for (const k of ["ground", "aerial", "swim"]) if (z.mov[k]) z.mov[k] += 20; }
  };
  for (const r of rasgos) { const [k, ...o] = r.split(":"); H[k]?.(o.join(":")); }
  for (const c of crecimiento) ({ salud: () => z.salud++, armadura: () => z.armadura++, movimiento: () => (z.mov.ground += 10), iniciativa: () => z.iniciativa++, conduccion: () => z.conduccion++, dano: () => z.melee.dano++ })[c]?.();
  z.toughness = 10 + z.strength + z.armadura + z.dureza; z.evasion = 10 + z.speed;
  return z;
}

/** Reparte el daño entre las piezas que siguen en pie: a partes iguales, hacia arriba y al menos 1 (140). */
export function repartirDano(piezas, dano, foco = -1) {
  const vivas = piezas.map((p, i) => [p, i]).filter(([p]) => p.salud.value > 0);
  if (!vivas.length || dano <= 0) return piezas.map(p => p.salud.value);
  const cada = Math.max(1, Math.ceil(dano / vivas.length));
  return piezas.map((p, i) => (p.salud.value <= 0 ? 0 : Math.max(0, p.salud.value - (foco >= 0 ? (i === foco ? dano : 0) : cada))));
}
export const megaformaRota = piezas => piezas.filter(p => p.salud.value <= 0).length > piezas.length / 2;

/** Une zords en una megaforma (140). piezas: {strength, speed, armadura, toughness, evasion, mov, salud, rasgos, melee, ranged}. */
export function construirMegaforma(piezas) {
  const max = k => Math.min(15, Math.max(...piezas.map(p => p[k]))), rasgos = piezas.flatMap(p => p.rasgos.map(r => [r, p])), cuantos = k => rasgos.filter(([r]) => r === k);
  const m = { strength: max("strength"), speed: max("speed"), mov: Math.min(...piezas.map(p => p.mov)) };
  for (const [k, e] of [["coreStrength", "strength"], ["coreSpeed", "speed"]]) { const q = cuantos(k); if (q.length) m[e] = Math.min(15, q[0][1][e] + q.length); }
  m.mov += 10 * cuantos("move").length;
  m.armadura = 3 + piezas.filter(p => p.endurecido).length;
  m.toughness = 10 + m.strength + m.armadura; m.evasion = 10 + m.speed;
  for (const [k, d] of [["coreToughness", "toughness"], ["coreEvasion", "evasion"]]) { const q = cuantos(k); if (q.length) m[d] = q[0][1][d] + q.length; }
  m.salud = piezas.map(p => p.salud * (p.rasgos.includes("coreBody") ? 2 : 1));
  m.especiales = [["enhancedMelee", "melee"], ["enhancedRanged", "ranged"]].map(([k, t]) => ({ tipo: t, usos: cuantos(k).length, dano: cuantos(k).length ? 3 * cuantos(k)[0][1][t] : 0 })).filter(x => x.usos);
  return m;
}
export const defensaDe = d => DEFENSAS[d];

/** Caída (183): dos puntos por cada tamaño que la altura supera al de quien cae. */
export function danoCaida(pies, tamano = "common") {
  const TOPES = [[4, 0], [8, 1], [15, 2], [30, 4], [60, 6], [90, 8]], o = pies < 4 ? 0 : (TOPES.find(([t]) => pies <= t)?.[1] ?? 10);
  const e = TAMANOS[tamano].orden, clases = Math.max(0, o - e);
  return clases * 2;
}
export const caidaDif = dano => 10 + dano;
