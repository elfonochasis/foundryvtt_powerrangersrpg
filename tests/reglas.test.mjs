import "./i18n-simulado.mjs";
/** Reglas contrastadas con los ejemplos resueltos del manual. */
import assert from "node:assert/strict";
import test from "node:test";
import * as R from "../module/reglas.mjs";
import { ROLES, ORIGENES } from "../contenido/personaje.mjs";

test("Pág. 90: Billy, especialista a d8, suma el mejor dado", () => {
  const p = R.prepararPrueba({ nivel: 4, especialidad: true }); assert.deepEqual(p.dados, ["d8", "d6", "d4", "d2"]);
  assert.equal(R.leerPrueba({ d20: [15], dados: [["d8", 3], ["d6", 5], ["d4", 3], ["d2", 2]].map(([dado, valor]) => ({ dado, valor })) }).total, 20);
});
test("Pág. 90: Skull, sin entrenar, se queda con el d20 bajo", () => { const p = R.prepararPrueba({ nivel: 0 }); assert.equal(p.d20, -1); assert.equal(R.leerPrueba({ d20: [19, 4], ed: -1, dif: 10 }).total, 4); });
test("Pág. 89: ventaja y desventaja se anulan", () => assert.equal(R.prepararPrueba({ nivel: 2, ventaja: true, desventaja: true }).d20, 0));
test("Pág. 88: la escalera por arriba y por abajo", () => {
  assert.deepEqual(R.prepararPrueba({ nivel: 6, escalon: 1 }).dados, ["2d8"]); assert.equal(R.prepararPrueba({ nivel: 6, escalon: 3 }).modo, "auto"); assert.equal(R.prepararPrueba({ nivel: 6, escalon: 5 }).modo, "critico");
  assert.deepEqual(R.prepararPrueba({ nivel: 1, escalon: -1 }), { final: 0, modo: "tirada", dados: [], d20: 0 }); assert.equal(R.prepararPrueba({ nivel: 1, escalon: -2 }).modo, "fallo"); assert.equal(R.prepararPrueba({ nivel: 1, escalon: -4 }).modo, "pifia");
});
test("Pág. 90-91: pifia y crítico", () => { assert.ok(R.leerPrueba({ d20: [1], dados: [{ dado: "d4", valor: 3 }], dif: 10 }).pifia); assert.ok(!R.leerPrueba({ d20: [1], dados: [{ dado: "d4", valor: 3 }], dif: 4 }).pifia); assert.ok(R.leerPrueba({ d20: [12], dados: [{ dado: "d6", valor: 6 }], dif: 15 }).critico); assert.ok(!R.leerPrueba({ d20: [2], dados: [{ dado: "d6", valor: 6 }], dif: 15 }).critico); });
test("Pág. 170: doblar y triplicar la defensa", () => { assert.equal(R.leerPrueba({ d20: [20], dados: [{ dado: "d12", valor: 4 }], dif: 12 }).veces, 2); assert.equal(R.danoTotal(1, 1, true), 2); assert.equal(R.danoTotal(2, 1, true, true), 6); });
test("Pág. 167: tabla de tamaños completa", () => {
  const n0 = l => l.map(x => x || 0), O = ["small", "common", "large", "long", "huge", "extended", "gigantic", "extended2", "towering", "extended3", "titanic"], fila = d => n0(O.map(a => R.escalonTamano(a, d)));
  assert.deepEqual(fila("small").map(x => x + 0), [0, 0, -1, -1, -2, -2, -3, -3, -4, -4, -5]); assert.deepEqual(fila("extended"), [2, 2, 1, 1, 0, 0, 0, -1, -1, -2, -2]); assert.deepEqual(fila("titanic"), [5, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0]);
});
test("Pág. 162-187: contexto de ataque", () => {
  assert.equal(R.contextoAtaque({ d: ["defendiendo"] }).escalon, 0); assert.ok(R.contextoAtaque({ d: ["defendiendo"] }).desventaja); assert.equal(R.contextoAtaque({ a: ["cegado"], d: ["defendiendo"] }).escalon, -1);
  assert.ok(R.contextoAtaque({ d: ["tumbado"] }).ventaja); assert.ok(R.contextoAtaque({ distancia: true, d: ["tumbado"] }).desventaja);
  assert.ok(R.contextoAtaque({ distancia: true, pies: 60, normal: 40, maximo: 75 }).desventaja); assert.ok(R.contextoAtaque({ distancia: true, pies: 80, normal: 40, maximo: 75 }).fuera); assert.equal(R.contextoAtaque({ distancia: true, pies: 5, normal: 40, maximo: 75, cobertura: 1 }).escalon, -3);
});
test("Pág. 183: los tres ejemplos de caída", () => { assert.equal(R.danoCaida(7), 0); assert.equal(R.danoCaida(30), 6); assert.equal(R.danoCaida(100, "extended"), 10); });
test("Pág. 157: acciones por Velocidad", () => { assert.deepEqual(R.accionesPorTurno(1), { mov: 1, est: 0, lib: 0 }); assert.deepEqual(R.accionesPorTurno(5), { mov: 1, est: 1, lib: 3 }); });
test("Las tablas de los siete espectros tienen 20 niveles y suman bien", () => { for (const { system: s } of ROLES) { assert.equal(s.poder.length, 20); assert.equal(s.recurso.length, 20); assert.equal(s.subidas.length, 20); const t = R.subidasHasta(s.subidas, 20); assert.equal(Object.values(t).reduce((a, b) => a + b), 22, s.clave); } assert.equal(ORIGENES.length, 10); });
test("Pág. 134: zord básico y con rasgos", () => { const z = R.construirZord(); assert.equal(z.toughness, 17); assert.equal(z.evasion, 14); const m = R.construirZord(["combiner", "heavyChassis", "hardenedChassis", "blastAttack"]); assert.deepEqual([m.strength, m.salud, m.toughness], [8, 7, 21]); });
test("Pág. 140: el daño a la megaforma se reparte", () => { const p = [3, 3, 0].map(value => ({ salud: { value, max: 3 } })); assert.deepEqual(R.repartirDano(p, 3), [1, 1, 0]); assert.deepEqual(R.repartirDano(p, 2, 1), [3, 1, 0]); assert.ok(!R.megaformaRota(p)); assert.ok(R.megaformaRota([{ salud: { value: 0 } }, { salud: { value: 0 } }, { salud: { value: 1 } }])); });
test("Pág. 164: el Dragonzord descomunal contra un área de 20×20 baja un escalón", () => { assert.equal(R.ladoArea("20×20 pies"), 20); assert.equal(R.ladoArea("radio 10 pies"), 20); assert.equal(R.tamanoArea(20), "gigantic"); assert.equal(R.escalonTamano("towering", R.tamanoArea(20)), -1); });
test("Pág. 183: rodar al caer", () => { const l = x => ({ exito: false, critico: false, pifia: false, ...x }); assert.equal(R.danoTrasReaccion(6, "caida", null), 6); assert.equal(R.danoTrasReaccion(6, "caida", l()), 6); assert.equal(R.danoTrasReaccion(6, "caida", l({ exito: true })), 3); assert.equal(R.danoTrasReaccion(6, "caida", l({ exito: true, critico: true })), 2); assert.equal(R.danoTrasReaccion(6, "caida", l({ pifia: true })), 12); assert.equal(R.danoTrasReaccion(5, "mitad", l({ exito: true, critico: true })), 3); assert.equal(R.danoTrasReaccion(1, "todo", l({ exito: true })), 0); });
test("Pág. 187: asustado baja dos escalones", () => assert.equal(R.contextoAtaque({ a: ["asustado"] }).escalon, -2));
