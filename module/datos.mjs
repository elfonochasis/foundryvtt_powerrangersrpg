/** Modelos de datos. Lo derivado se calcula en memoria; en la base de datos solo queda lo que se elige. */
import { ARMADURAS, DEFENSAS, DISPONIBILIDAD, ESENCIAS, HABILIDADES, TAMANOS, TIPOS_DANO } from "./config.mjs";
import { accionesPorTurno, derivarRanger, sumarEfectos } from "./reglas.mjs";

const { ArrayField, BooleanField, HTMLField, NumberField, SchemaField, StringField } = foundry.data.fields;
const { TypeDataModel } = foundry.abstract;
const num = (initial = 0, o = {}) => new NumberField({ required: true, nullable: false, integer: true, initial, ...o });
const mas = (initial = 0) => num(initial, { min: 0 });
const txt = (initial = "") => new StringField({ required: true, initial });
/** Con opciones, Foundry no admite el vacío salvo que se diga, aunque esté en la lista: el objeto entero se descarta. */
const una = (o, initial) => { const choices = Array.isArray(o) ? o : Object.keys(o); return new StringField({ required: true, initial, choices, blank: choices.includes("") }); };
const si = (initial = false) => new BooleanField({ required: true, initial });
const html = () => new HTMLField({ required: true, initial: "" });
const grupo = o => new SchemaField(o);
const lista = (f, initial = []) => new ArrayField(f, { initial });
const cada = (claves, f) => grupo(Object.fromEntries(Object.keys(claves).map(k => [k, f(k)])));
const movimiento = (ground = 0) => grupo({ ground: num(ground), aerial: num(0), swim: num(0) });
/** Modificadores que aplica un objeto mientras se tiene. */
const efectos = () => lista(grupo({ clave: txt(), valor: num(1), cuando: una(["", "morfado", "civil"], "") }));
/** Uso limitado o con coste. */
/** Encuadre del retrato: desplazamiento en % y ampliación. */
const encuadre = () => grupo({ x: num(0, { min: -100, max: 100 }), y: num(0, { min: -100, max: 100 }), z: num(100, { min: 50, max: 300 }), espejo: si() });
/** Efectos de duración corta, en marcas del actor. */
const breves = d => (d.parent?.flags?.powerrangersrpg?.temporales ?? []).map(e => ({ clave: e.clave, valor: e.valor, cuando: "" }));
/** Quien está sujeto no se mueve (166, 187). */
const QUIETOS = ["agarrado", "inmovilizado", "retenido", "aturdido", "frenado", "dormido", "inconsciente", "derrotado"];
const parar = s => { if (QUIETOS.some(k => s.parent?.statuses?.has(k))) s.mov = { ground: 0, aerial: 0, swim: 0 }; };
const uso = () => grupo({ coste: mas(), costeMax: mas(), recurso: una(["poder", "recurso", "historia"], "poder"), limite: una(["", "escena", "dia", "sesion"], ""), usos: grupo({ value: mas(), max: mas() }), accion: txt(), morfado: si() });

/* ---------- Actores ---------- */

class Ranger extends TypeDataModel {
  static defineSchema() {
    return {
      nivel: num(1, { min: 1, max: 20 }), concepto: txt(), pronombres: txt(), idiomas: txt(), equipo: txt(),
      mejoraOrigen: una(["", ...Object.keys(ESENCIAS)], ""), armadura: una(ARMADURAS, "ligera"), morfado: si(), aTodaCosta: si(),
      esencias: cada(ESENCIAS, () => grupo({ puntos: mas(), ajuste: num(), perdida: mas() })),
      defensas: cada(DEFENSAS, () => num()),
      habilidades: cada(HABILIDADES, () => grupo({ rangos: num(0, { min: 0, max: 6 }), gratis: mas(), escalon: num(), especialidades: lista(txt()) })),
      salud: grupo({ value: mas(1), temporal: mas(), extra: num() }), poder: grupo({ value: mas() }), recurso: grupo({ value: mas() }),
      movimiento: movimiento(), tamano: una(TAMANOS, "common"), riqueza: mas(), teleportes: num(3, { min: 0, max: 3 }), zord: txt(), resistencias: lista(txt()),
      encuadre: encuadre(), vinculos: html(), descripcion: html(), notas: html(), notasDJ: html()
    };
  }
  prepareDerivedData() {
    const items = [...(this.parent?.items ?? [])], de = t => items.find(i => i.type === t)?.system ?? null;
    const rol = de("rol"), origen = de("origen");
    const ef = items.flatMap(i => (i.type === "rol" ? i.system.rasgos.filter(r => r.nivel <= this.nivel).flatMap(r => r.efectos) : i.system.efectos ?? []));
    const d = derivarRanger(this, { rol, origen, efectos: [...ef, ...breves(this)] });
    for (const e in ESENCIAS) Object.assign(this.esencias[e], d.esencias[e], { quedan: d.puntos[e].quedan });
    this.defensa = d.defensas; this.ef = d.ef; this.armaduraTotal = d.armadura; this.ataques = d.ataques; this.acciones = d.acciones; this.mov = d.movimiento; this.recursoTabla = d.recurso;
    this.salud.max = d.saludMax; this.poder.max = d.poderMax; this.recurso.max = d.recursoMax;
    this.salud.value = Math.min(this.salud.value, this.salud.max); this.poder.value = Math.min(this.poder.value, this.poder.max); this.recurso.value = Math.min(this.recurso.value, this.recurso.max);
    parar(this);
  }
}

const habilidadesPNJ = () => lista(grupo({ hab: txt("might"), nombre: txt(), nivel: num(1, { min: 0, max: 8 }), especial: si(), fijo: num() }));
const cuerpo = (o = {}) => ({
  tamano: una(TAMANOS, o.tamano ?? "common"), salud: grupo({ value: mas(o.salud ?? 1), max: mas(o.salud ?? 1) }), movimiento: movimiento(o.mov ?? 30),
  defensas: grupo({ toughness: num(10), evasion: num(10), willpower: num(10), cleverness: num(10) }), habilidades: habilidadesPNJ(), pagina: mas(), resistencias: lista(txt()), inmunidades: lista(txt()),
  encuadre: encuadre(), descripcion: html(), notas: html(), notasDJ: html()
});
const conDefensas = s => { s.ef = sumarEfectos(breves(s), true); s.defensa = Object.fromEntries(Object.entries(s.defensas).map(([k, v]) => [k, v + (s.ef[`defensa.${k}`] ?? 0) + (s.ef["defensa.todas"] ?? 0)])); s.mov = { ...s.movimiento }; parar(s); };

class Amenaza extends TypeDataModel {
  static defineSchema() { return { ...cuerpo(), nivelAmenaza: mas(), idiomas: txt(), otraForma: txt(), crecido: si() }; }
  prepareDerivedData() { conDefensas(this); this.acciones = accionesPorTurno(this.defensas.evasion - 10); }
}
class Vehiculo extends TypeDataModel {
  static defineSchema() { return { ...cuerpo({ salud: 4, mov: 45 }), nivelAmenaza: mas(), blindaje: num(), tripulacion: grupo({ conductores: mas(1), pasajeros: mas() }), puestos: mas(), ia: si(), conductor: txt() }; }
  prepareDerivedData() { conDefensas(this); }
}
class Zord extends TypeDataModel {
  static defineSchema() {
    return { ...cuerpo({ tamano: "huge", salud: 6, mov: 40 }), color: txt(), equipo: txt(), conductor: txt(), pasajeros: mas(), strength: mas(6), speed: mas(4), armadura: num(1), megaforma: lista(txt()), rasgosClave: lista(txt()), crecimiento: lista(txt()), guerrero: si(), enReparacion: si() };
  }
  prepareDerivedData() { conDefensas(this); }
}
class Megaforma extends TypeDataModel {
  static defineSchema() {
    return { ...cuerpo({ tamano: "towering", salud: 0, mov: 40 }), strength: mas(), speed: mas(), armadura: num(3), piezas: lista(grupo({ uuid: txt(), nombre: txt(), img: txt(), color: txt(), rasgos: txt(), salud: grupo({ value: mas(), max: mas() }) })) };
  }
  prepareDerivedData() {
    conDefensas(this);
    this.salud = { value: this.piezas.reduce((t, p) => t + p.salud.value, 0), max: this.piezas.reduce((t, p) => t + p.salud.max, 0) };
  }
}
export const ACTORES = { ranger: Ranger, amenaza: Amenaza, vehiculo: Vehiculo, zord: Zord, megaforma: Megaforma };

/* ---------- Objetos ---------- */

const comun = () => ({ descripcion: html(), pagina: mas() });
const tipo = campos => class extends TypeDataModel { static defineSchema() { return { ...comun(), ...campos() }; } };
const entrenamiento = () => lista(grupo({ opciones: txt(), rangos: num(1) }));

const Rol = tipo(() => ({
  clave: txt(), avanzado: si(), poder: lista(num()), recurso: lista(txt()), nombreRecurso: txt(), gastable: si(), subidas: lista(txt()), regeneracion: mas(2), armaduras: lista(txt()), entrenamiento: entrenamiento(),
  ataquesExtra: lista(num()), equipo: lista(txt()), rasgos: lista(grupo({ nivel: num(1), clave: txt(), nombre: txt(), texto: txt(), pagina: mas(), coste: mas(), recurso: una(["poder", "recurso"], "poder"), limite: una(["", "escena", "dia"], ""), accion: txt(), efectos: efectos() }))
}));
const Origen = tipo(() => ({ salud: num(1), esencias: lista(txt()), habilidades: lista(txt()), movimiento: num(30), idiomas: txt(), beneficio: txt(), dote: si(), efectos: efectos(), uso: uso() }));
const Influencia = tipo(() => ({ ventaja: txt(), lastre: txt(), conLastre: si(), detalle: txt(), opciones: lista(txt()), vinculo: txt(), efectos: efectos(), uso: uso() }));
const Dote = tipo(() => ({ requisito: txt(), efectos: efectos(), uso: uso(), detalle: txt() }));
const Poder = tipo(() => ({ requisito: txt(), efectos: efectos(), uso: uso() }));
const modo = () => grupo({
  nombre: txt(), habilidad: txt("might"), distancia: si(), multiplo: num(1, { min: 1 }), alcance: mas(), maximo: mas(), dano: mas(1), tipo: una(TIPOS_DANO, "blunt"), aturde: mas(), escalon: num(), objetivos: num(1, { min: 1 }),
  area: txt(), defensa: una(DEFENSAS, "toughness"), usos: mas(), gastados: mas(), ignoraArmadura: si(), nota: txt()
});
const Arma = tipo(() => ({
  disponibilidad: una(DISPONIBILIDAD, "estandar"), clase: una(["natural", "poder", "blaster", "otra", "incorporada"], "otra"), requisito: txt(), manos: mas(1), rasgos: txt(), equipada: si(true), especialidad: txt(),
  dado: num(-1, { min: -1, max: 8 }), especial: si(), modos: lista(modo()), mejoras: lista(grupo({ nombre: txt(), disponibilidad: txt(), beneficio: txt() }))
}));
const Mejora = tipo(() => ({ disponibilidad: una(DISPONIBILIDAD, "estandar"), requisito: txt(), clave: txt() }));
const Equipo = tipo(() => ({ cantidad: mas(1), usos: grupo({ value: mas(), max: mas() }), cura: mas(), soloMorfado: si() }));
const Rasgo = tipo(() => ({ categoria: una(["rasgo", "dote", "poder", "lastre"], "rasgo"), accion: txt(), usos: grupo({ value: mas(), max: mas() }) }));
const RasgoZord = tipo(() => ({ clave: txt(), requisito: txt(), opcion: txt(), opciones: lista(txt()) }));

export const ITEMS = { rol: Rol, origen: Origen, influencia: Influencia, dote: Dote, poder: Poder, arma: Arma, mejora: Mejora, equipo: Equipo, rasgo: Rasgo, rasgoZord: RasgoZord };
