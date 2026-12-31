/** Arranque y partida completa en un Foundry simulado. */
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { cargar, como, director, esperar, jugador, leerPack, pulsar, simulador as sim } from "./simulador.mjs";

const B = await cargar(), ultimo = () => game.messages.contents.at(-1), datos = m => m.flags.powerrangersrpg.datos;
const nuevo = (pack, name) => { const { _id, ...d } = structuredClone(leerPack(pack).find(x => x.name === name)); return new CONFIG.Actor.documentClass(d); };
const ficha = a => ({ actor: a, name: a.name, center: { x: 0, y: 0 }, document: { uuid: a.uuid, texture: { src: a.img } } });
const hist = () => game.settings.get("powerrangersrpg", "historia");

test("Los tres Rangers de ejemplo gastan justo sus puntos", () => { for (const n of ["Nadia Ferreiro", "Tomás Uribe", "Iria Montenegro"]) { const a = nuevo("rangers", n); for (const e in B.ESENCIAS) assert.equal(a.system.esencias[e].quedan, 0, `${n}: ${e}`); assert.equal(a.system.salud.value, a.system.salud.max); } });
test("Transformarse suma la armadura y volver la quita", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"); assert.equal(n.system.esencias.strength.total, 7); assert.equal(n.system.defensa.toughness, 17);
  await n.transformar(); assert.equal(n.system.defensa.toughness, 21); assert.ok(n.statuses.has("transformado")); assert.match(ultimo().content, /metamorfosearse/); await n.transformar(); assert.equal(n.system.defensa.toughness, 17);
});
test("Ataque: acierta, crítico, daño una sola vez y soldado derrotado", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"), p = nuevo("amenazas", "Soldado de masilla"); await n.transformar(); game.user.targets = [ficha(p)];
  const espada = n.items.find(i => i.name === "Espada de poder"); sim.dados.push(12, 5, 3, 1, 2); await B.atacar(n, espada, 0, { rapido: true }); // d20 12; Potencia d8 especialista
  const m = ultimo(), b = datos(m).blancos[0]; assert.equal(b.dif, 13); assert.ok(b.exito); assert.ok(b.critico, "d2 al máximo"); assert.equal(b.dano, 2);
  await pulsar(B.prepararMensaje, m, "dano", { i: 0 }); assert.equal(p.system.salud.value, 0); assert.ok(p.statuses.has("derrotado")); assert.ok(datos(ultimo()).blancos[0].aplicado);
  await assert.rejects(pulsar(B.prepararMensaje, m, "dano", { i: 0 }), /no tiene/); game.user.targets = [];
});
test("Sin transformar no hay arma de poder", async () => { const n = nuevo("rangers", "Nadia Ferreiro"); assert.equal(await B.atacar(n, n.items.find(i => i.name === "Espada de poder"), 0, { rapido: true }), null); });
test("Golpe de poder cuesta 1 y suma daño", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"), z = nuevo("amenazas", "Z-Putty"); await n.transformar(); game.user.targets = [ficha(z)];
  sim.respuestas.push({ especialidad: "", defensa: "toughness", escalon: "0", ed: "", elegidas: ["golpePoder"] }); sim.dados.push(15, 3); await B.atacar(n, n.items.find(i => i.name === "Espada de poder"), 0);
  assert.equal(n.system.poder.value, 1); assert.equal(datos(ultimo()).dano, 2); game.user.targets = [];
});
test("Una pifia da un punto de historia y se puede repetir el 1", async () => {
  await game.settings.set("powerrangersrpg", "historia", { equipo: 3, dj: 3 }); const n = nuevo("rangers", "Tomás Uribe");
  sim.dados.push(1, 2); await B.probar(n, "science", { dif: 15, rapido: true }); assert.equal(hist().equipo, 4); const m = ultimo(); sim.dados.push(18); await pulsar(B.prepararMensaje, m, "repetir"); assert.equal(hist().equipo, 3); assert.ok(datos(m).r.exito); assert.equal(datos(m).r.total, 20);
});
test("Al caer transformado se elige; volver deja 1 de salud e inconsciente", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"); await n.transformar(); await n.recibirDano(9); const m = ultimo(); assert.match(m.content, /llega a 0/); await pulsar(B.prepararMensaje, m, "caida", { q: "normal" });
  assert.equal(n.system.morfado, false); assert.equal(n.system.salud.value, 1); assert.ok(n.statuses.has("inconsciente"));
});
test("La salud temporal se gasta antes", async () => { const n = nuevo("rangers", "Nadia Ferreiro"); await n.update({ "system.salud.temporal": 2 }); const v = n.system.salud.value; await n.recibirDano(3); assert.equal(n.system.salud.temporal, 0); assert.equal(n.system.salud.value, v - 1); });
test("Punto débil del Z-Putty: 10 por encima lo destruye", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"), z = nuevo("amenazas", "Z-Putty"); await z.update({ "system.defensas.toughness": 9 }); game.user.targets = [ficha(z)];
  sim.dados.push(18, 3, 1); await B.atacar(n, n.items.find(i => i.name === "Pelea"), 1, { rapido: true }); const m = ultimo(); assert.match(datos(m).blancos[0].golpeDebil, /destruido/); await pulsar(B.prepararMensaje, m, "dano", { i: 0 }); assert.equal(z.system.salud.value, 0);
  sim.dados.push(16, 3, 1); await B.atacar(n, n.items.find(i => i.name === "Pelea"), 1, { rapido: true }); assert.equal(datos(ultimo()).blancos[0].golpeDebil, ""); game.user.targets = [];
});
test("Una amenaza crece con sus datos nuevos", async () => { const p = nuevo("amenazas", "Pineoctopus"); await B.cambiarForma(p); assert.equal(p.name, "Pineoctopus (gigante)"); assert.equal(p.system.salud.value, 15); assert.equal(p.system.tamano, "gigantic"); assert.equal(p.items.filter(i => i.type === "arma").length, 3); });
test("Cinco zords forman una megaforma y devuelven el daño al separarse", async () => {
  const z = ["Tyrannosaurus", "Mastodon", "Triceratops", "Sabretooth Tiger", "Pterodactyl"].map(n => nuevo("zords", n)), m = await B.combinar(z), s = m.system;
  assert.equal(s.strength, 9); assert.equal(s.speed, 5); assert.deepEqual(s.piezas.map(p => p.salud.max), [16, 7, 7, 7, 7]); assert.equal(s.movimiento.ground, 50); // Como el Dino Megazord (144)
  await m.recibirDano(10); assert.deepEqual(m.system.piezas.map(p => p.salud.value), [14, 5, 5, 5, 5]); await B.separar(m); assert.equal(z[1].system.salud.value, 5); await m.recibirDano(25); assert.ok(m.statuses.has("derrotado"));
});
test("Creación guiada de principio a fin", async () => {
  const a = new CONFIG.Actor.documentClass({ name: "Prueba", type: "ranger" }), c = new B.Creacion({ actor: a }); c.render = () => {}; c.close = async () => {}; await c._prepareContext(); const busca = (l, n) => c.docs[l].find(x => x.name === n).id;
  Object.assign(c.e, { origen: busca("origenes", "Rebelde"), mejora: "speed", rol: busca("roles", "Espectro verde"), influencias: [busca("influencias", "Nómada"), busca("influencias", "Docente")], dote: busca("dotes", "Veloz") }); assert.equal(c.falta(), ""); await c.aplicar();
  assert.equal(a.system.esencias.speed.total, 5); assert.equal(a.system.esencias.strength.total, 6); assert.equal(a.system.habilidades.might.rangos, 2); assert.equal(a.system.habilidades.conditioning.rangos, 1); assert.equal(a.system.salud.max, 3); assert.ok(a.items.find(i => i.name === "Docente").system.conLastre); assert.ok(!a.items.find(i => i.name === "Nómada").system.conLastre); assert.equal(a.system.mov.ground, 40);
  await B.subirNivel(a); assert.equal(a.system.nivel, 2); assert.equal(a.system.esencias.speed.quedan > 0, true);
});
test("Un jugador no puede dañar sin tarjeta ni tocar los puntos del director", async () => {
  const p = nuevo("amenazas", "Rito Revolto"); await como(jugador, async () => { assert.equal(await B.pedir("danar", { uuid: p.uuid, n: 5 }), false); assert.equal(await B.pedir("historia", { n: 5, bando: "dj" }), false); }); assert.equal(p.system.salud.value, 18);
});
test("Dos gastos de historia a la vez no se pisan", async () => { await game.settings.set("powerrangersrpg", "historia", { equipo: 1, dj: 0 }); const r = await Promise.all([B.historia(-1), B.historia(-1)]); assert.deepEqual(r.sort(), [false, true]); assert.equal(hist().equipo, 0); });
test("Zord construido por un Ranger", async () => { const n = nuevo("rangers", "Nadia Ferreiro"); await n.update({ "system.nivel": 5 }); sim.respuestas.push({ equipo: "dinozord", nombre: "Prueba", rasgos: [], crecimiento: ["salud"], megaforma: ["coreBody"] }); const z = await B.crearZord(n); assert.equal(z.system.strength, 9); assert.equal(z.system.salud.max, 8); assert.equal(n.system.zord, z.uuid); assert.equal(z.piloto, n); });
test("Descanso, usos y límites", async () => { const n = nuevo("rangers", "Tomás Uribe"); await n.transformar(); await n.update({ "system.salud.value": 1, "system.poder.value": 0, "system.recurso.value": 0 }); await B.usarRasgo(n, "eureka"); await n.descansar(); assert.equal(n.system.salud.value, n.system.salud.max); assert.equal(n.system.poder.value, 2); assert.equal(n.system.recurso.value, 1); await B.usarRasgo(n, "eureka"); assert.equal(n.system.recurso.value, 0); });
const clase = async (n, nivel, rol) => { const a = nuevo("rangers", "Nadia Ferreiro"); await a.update({ name: n }); if (rol) await a.ponerUnico(structuredClone(leerPack("espectro").find(r => r.name === rol))); await a.update({ "system.nivel": nivel }); await a.transformar(); await a.update({ "system.poder.value": a.system.poder.max, "system.recurso.value": a.system.recurso.max }); return a; };
const enCombate = async (l, f) => { const marcas = {}, c = { id: "c1", started: true, round: 1, combatants: Object.assign(l.map((actor, i) => ({ id: `k${i}`, actor, initiative: 20 - i })), { get: i => c.combatants.find(x => x.id === i) }), getFlag: (_n, k) => marcas[k], setFlag: async (_n, k, v) => { marcas[k] = v; }, get combatant() { return this.combatants[0]; } }; game.combat = c; try { await f(c); } finally { game.combat = null; } };
test("Los efectos breves suman y se gastan con la tirada", async () => {
  const n = await clase("Nadia", 5), t = await clase("Tomás", 5, "Espectro negro"); game.user.targets = [ficha(n)]; await B.usarRasgo(t, "corazon"); assert.equal(n.temporales[0].valor, 2); assert.equal(n.habilidad("athletics").escalon, 2);
  sim.dados.push(10, 3); await B.probar(n, "athletics", { dif: 10, rapido: true }); assert.equal(n.temporales.length, 0); game.user.targets = [];
});
test("Inspiración añade su dado a la siguiente tirada", async () => { const n = await clase("Nadia", 1); await n.ponerTemporal({ nombre: "x", clave: "dado.todo", valor: 4, hasta: "prueba" }); sim.dados.push(10, 2, 3); await B.probar(n, "athletics", { dif: 14, rapido: true }); assert.equal(datos(ultimo()).r.total, 15); assert.ok(datos(ultimo()).r.exito); });
test("Resistencia sube las defensas hasta el siguiente turno", async () => {
  const n = await clase("Nadia", 7), d = n.system.defensa.toughness; sim.dados.push(3); await B.usarRasgo(n, "resistencia"); assert.equal(n.system.defensa.toughness, d + 3);
  await enCombate([n], async c => { await B.alCambiarTurno(c, null, { combatantId: "k0" }); }); assert.equal(n.system.defensa.toughness, d);
});
test("La andanada tira tantas veces como dice la tabla y cada impacto se aplica una vez", async () => {
  const n = await clase("Rosa", 5, "Espectro rosa"), z = nuevo("amenazas", "Finster"); await n.createEmbeddedDocuments("Item", [structuredClone(leerPack("equipo").find(i => i.name === "Arco de poder"))]); game.user.targets = [ficha(z)]; const v = z.system.salud.value;
  sim.respuestas.push(0); sim.respuestas.push({ especialidad: "", defensa: "evasion", escalon: "0", ed: "v", elegidas: [] }); await B.usarRasgo(n, "andanada"); const m = ultimo(), l = datos(m).blancos; assert.equal(l.length, 3); assert.equal(new Set(l.map(b => b.i)).size, 3);
  let suma = 0; for (const [i, b] of l.entries()) if (b.exito) { await pulsar(B.prepararMensaje, m, "dano", { i }); suma += b.dano; } assert.equal(z.system.salud.value, Math.max(0, v - suma)); game.user.targets = []; sim.dados.length = 0;
});
test("Las acciones se apuntan solas en tu turno y Ataque extra va incluido", async () => {
  const n = await clase("Nadia", 5), p = nuevo("amenazas", "Finster"), arma = n.items.find(i => i.name === "Espada de poder"); game.user.targets = [ficha(p)];
  await enCombate([n, p], async () => { await B.atacar(n, arma, 0, { rapido: true }); assert.equal(n.getFlag("powerrangersrpg", "gastadas").est, 1); await B.atacar(n, arma, 0, { rapido: true }); assert.equal(n.getFlag("powerrangersrpg", "gastadas").mov, 0); await B.atacar(n, arma, 0, { rapido: true }); assert.equal(n.getFlag("powerrangersrpg", "gastadas").mov, 1); }); game.user.targets = [];
});
test("Esconderse da ventaja y atacar delata", async () => { const n = await clase("Nadia", 1), p = nuevo("amenazas", "Finster"); sim.dados.push(12, 1); await B.esconderse(n, { rapido: true }); assert.ok(n.statuses.has("oculto")); game.user.targets = [ficha(p)]; await B.atacar(n, n.items.find(i => i.name === "Pelea"), 1, { rapido: true }); assert.ok(!n.statuses.has("oculto")); assert.match(datos(ultimo()).blancos[0].motivosTexto, /Sin ser visto/); game.user.targets = []; });
test("Ayudar contra un enemigo vale para un solo ataque", async () => { const n = await clase("Nadia", 1), t = await clase("Tomás", 1), p = nuevo("amenazas", "Finster"); game.user.targets = [ficha(p)]; await B.ayudar(t); assert.equal(p.temporales.length, 1); await B.atacar(n, n.items.find(i => i.name === "Pelea"), 1, { rapido: true }); assert.match(datos(ultimo()).blancos[0].motivosTexto, /distrae/); assert.equal(p.temporales.length, 0); game.user.targets = []; });
test("Caída: rodar deja la mitad, y siempre acabas en el suelo", async () => {
  const n = await clase("Nadia", 1); await n.update({ "system.salud.extra": 20 }); await n.update({ "system.salud.value": n.system.salud.max }); const v = n.system.salud.value;
  await B.pedirReaccion({ titulo: "Caída", victimas: [{ actor: n, n: 6 }], dif: null, habs: ["athletics", "acrobatics"], modo: "caida", estado: "tumbado", siempre: true, tipo: "blunt" }); const m = ultimo(); assert.equal(datos(m).victimas[0].dif, 16);
  sim.dados.push(18, 1); await pulsar(B.prepararMensaje, m, "reaccion", { i: 0, hab: "athletics", uuid: n.uuid }); assert.equal(n.system.salud.value, v - 3); assert.ok(n.statuses.has("tumbado")); assert.match(datos(ultimo()).victimas[0].hecho, /3 de daño/);
  assert.equal(await B.pedir("reaccionar", { id: m.id, i: 0, hab: "athletics" }), false);
});
test("Vientos tóxicos: las amenazas tiran juntas y quien falla cae", async () => {
  const w = nuevo("amenazas", "Polluticorn"), n = nuevo("amenazas", "Finster"), v = n.system.salud.value; game.user.targets = [ficha(n)]; await B.usarItem(w.items.find(i => i.name === "Vientos tóxicos")); const m = ultimo(); assert.equal(datos(m).victimas.length, 1);
  sim.dados.push(2, 1, 1); await pulsar(B.prepararMensaje, m, "reaccionTodos"); assert.equal(n.system.salud.value, v - 1); assert.ok(n.statuses.has("tumbado")); game.user.targets = []; sim.dados.length = 0;
});
test("Un jugador no reacciona por otro ni sube defensas a un enemigo", async () => { const p = nuevo("amenazas", "Finster"); await B.pedirReaccion({ titulo: "x", victimas: [{ actor: p, n: 3 }], dif: 10, habs: ["athletics"], modo: "mitad" }); const id = ultimo().id; await como(jugador, async () => { assert.equal(await B.pedir("reaccionar", { id, i: 0, hab: "athletics" }), false); assert.equal(await B.pedir("efecto", { uuid: p.uuid, e: { nombre: "x", clave: "defensa.todas", valor: -5, hasta: "turno" } }), false); }); });
test("Un vehículo a 0 tira Corpulencia: si pasa, no explota", async () => { const j = nuevo("vehiculos", "Jeep tormenta"); await j.recibirDano(99); const m = ultimo(); await j.update({ "system.habilidades": [{ hab: "brawn", nombre: "", nivel: 3, especial: false, fijo: 0 }] }); sim.dados.push(15, 4); await pulsar(B.prepararMensaje, m, "caida", { q: "explota" }); assert.match(datos(m).hecho, /no explota/); });
test("Con la escena nueva los zords salen del taller, y sujeto no te mueves", async () => { const z = nuevo("zords", "Mastodon"); await z.update({ "system.salud.value": 0, "system.enReparacion": true }); await B.nuevaEscena(); assert.equal(z.system.salud.value, z.system.salud.max); assert.equal(z.system.enReparacion, false); const n = await clase("Nadia", 1); await n.poner("agarrado", true); assert.equal(n.system.mov.ground, 0); });
test("El zord llega en su asalto", async () => { const n = await clase("Nadia", 5), z = nuevo("zords", "Tyrannosaurus"); await n.update({ "system.zord": z.uuid }); await enCombate([n], async c => { sim.dados.push(1, 1, 1); await B.llamarZord(n); assert.equal(c.getFlag("", "llegadas")[0].ronda, 4); c.round = 4; await B.alCambiarTurno(c, null, { combatantId: "k0" }); assert.match(ultimo().content, /llega/); assert.equal(c.getFlag("", "llegadas").length, 0); }); });
test("Todas las hojas se pintan y ninguna clave queda sin traducir", async () => {
  const { pintar } = await import("./simulador.mjs");
  for (const p of ["rangers", "amenazas", "zords", "vehiculos"]) for (const d of leerPack(p)) { const { _id, ...x } = structuredClone(d), a = new CONFIG.Actor.documentClass(x), C = a.type === "ranger" ? B.HojaRanger : a.type === "amenaza" ? B.HojaAmenaza : B.HojaMaquina; for (const editando of [false, true]) { const h = new C(a); h.editando = editando; pintar(`templates/${a.type === "ranger" ? "ranger" : a.type === "amenaza" ? "amenaza" : "maquina"}.hbs`, await h._prepareContext({})); } }
  for (const p of ["origenes", "espectro", "influencias", "dotes", "poderes", "equipo", "mejoras", "rasgosZord"]) for (const d of leerPack(p)) { const h = new B.HojaObjeto(new CONFIG.Item.documentClass(structuredClone(d))); pintar("templates/objeto.hbs", await h._prepareContext({})); }
  pintar("templates/panel.hbs", await new B.Panel()._prepareContext()); await esperar(); assert.deepEqual([...sim.faltan], []);
});
test("Las claves fijas del código y las plantillas existen en es.json", () => {
  const T = JSON.parse(fs.readFileSync(new URL("../lang/es.json", import.meta.url))).PR, get = k => k.split(".").reduce((o, x) => o?.[x], T), raiz = new URL("..", import.meta.url).pathname, mal = [];
  for (const d of ["module", "templates"]) for (const f of fs.readdirSync(raiz + d).filter(f => f !== "soporte.mjs")) { const x = fs.readFileSync(`${raiz}${d}/${f}`, "utf8"); for (const m of x.matchAll(/(?:\bt\(|avisar\(|prT )["']([\w.]+)["']/g)) if (typeof get(m[1]) !== "string") mal.push(`${f}: ${m[1]}`); }
  assert.deepEqual(mal, []);
});
test("Un personaje guardado sin los rasgos de su clase los recupera", async () => {
  const { loPerdido } = await import("../module/arreglo.mjs"), rol = leerPack("espectro").find(r => r.name === "Espectro rojo").system;
  assert.deepEqual(Object.keys(loPerdido({ ...rol, rasgos: [] }, rol)), ["system.rasgos"]); assert.deepEqual(loPerdido(rol, rol), {});
});
test("Un jugador elige qué pasa al caer aunque la tarjeta la publicara quien dirige", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"); n.dueno = jugador; await n.transformar(); await n.recibirDano(9); const m = ultimo();
  await como(jugador, () => pulsar(B.prepararMensaje, m, "caida", { q: "normal" })); assert.equal(n.system.morfado, false); assert.ok(datos(m).hecho); assert.doesNotMatch(m.content, /data-pr/);
});
test("Un jugador construye su zord sin permiso para crear actores", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"); n.dueno = jugador; sim.respuestas.push({ equipo: "dinozord", nombre: "Tirano", rasgos: [], crecimiento: [], megaforma: ["coreBody"] });
  const z = await como(jugador, () => B.crearZord(n)); assert.equal(z.name, "Tirano"); assert.equal(n.system.zord, z.uuid);
  assert.equal(await como(jugador, () => B.pedir("crearZord", { uuid: n.uuid, zord: { rasgos: ["inventado"], megaforma: [], crecimiento: [] } })), false);
});
test("Un zord del compendio se copia al mundo al soltarlo en la ficha", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"); n.dueno = jugador; const c = game.packs.get("powerrangersrpg.zords").index.find(z => z.name === "Mastodon"); c.pack = "powerrangersrpg.zords";
  const u = await como(jugador, () => B.pedir("asignarZord", { uuid: n.uuid, zord: c.uuid })); assert.notEqual(u, c.uuid); assert.equal(n.system.zord, u); assert.equal((await fromUuid(u)).system.conductor, n.uuid); assert.equal(c.system.conductor, "");
});
test("A toda costa se acaba con el poder y deshace la transformación entera", async () => {
  const n = nuevo("rangers", "Nadia Ferreiro"); await n.transformar(); await n.update({ "system.aTodaCosta": true, "system.poder.value": 1 }); await n.recibirDano(3);
  assert.equal(n.system.morfado, false); assert.equal(n.system.aTodaCosta, false); assert.ok(!n.statuses.has("transformado")); assert.ok(n.statuses.has("inconsciente"));
});
