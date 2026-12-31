/** Datos fijos del juego. Los números entre paréntesis son páginas del manual básico. */
export const ID = "powerrangersrpg";
export const RUTA = `systems/${ID}`;
export const icono = n => `${RUTA}/assets/iconos/${n}.svg`;
/** La misma silueta sin el marco, para la cabecera de las hojas. */
export const SUELTAS = ["ranger", "casco", "amenaza", "soldado", "monstruo", "planta", "reptil", "zord", "megaforma", "vehiculo", "moto", "nave", "tanque"];
export const figura = n => `${RUTA}/assets/figuras/${n}.svg`;

/** Esencias y la defensa que sale de cada una (16-17, 169). */
export const ESENCIAS = { strength: "toughness", speed: "evasion", smarts: "willpower", social: "cleverness" };
export const DEFENSAS = Object.fromEntries(Object.entries(ESENCIAS).map(([e, d]) => [d, e]));

/** Habilidades por esencia (79-87). */
export const HABILIDADES = {
  athletics: "strength", brawn: "strength", conditioning: "strength", intimidation: "strength", might: "strength",
  acrobatics: "speed", driving: "speed", finesse: "speed", infiltration: "speed", initiative: "speed", targeting: "speed",
  alertness: "smarts", culture: "smarts", science: "smarts", survival: "smarts", technology: "smarts",
  animalHandling: "social", deception: "social", performance: "social", persuasion: "social", streetwise: "social"
};
export const SIN_ESPECIALIDAD = ["conditioning", "initiative"];
export const habilidadesDe = e => Object.keys(HABILIDADES).filter(h => HABILIDADES[h] === e);

/** Escalera de dados (88, 168). El índice es el nivel: 0 es el d20 solo. */
export const ESCALERA = ["d20", "d2", "d4", "d6", "d8", "d10", "d12", "2d8", "3d6", "auto", "critico"];
export const DADOS = ["—", "d2", "d4", "d6", "d8", "d10", "d12"];

/** Tamaños en el orden de la tabla 10-2, con alcance natural en pies y casillas de 5 pies (160). Los que no están en la tabla 10-1 de la pág. 160 toman el alcance de los ejemplos del capítulo 9. */
export const TAMANOS = {
  small: { alcance: 2, w: 1, h: 1, orden: 0 }, common: { alcance: 5, w: 1, h: 1, orden: 1 }, large: { alcance: 5, w: 2, h: 2, orden: 2 }, long: { alcance: 5, w: 1, h: 2, orden: 3 },
  huge: { alcance: 10, w: 3, h: 3, orden: 4 }, extended: { alcance: 10, w: 2, h: 4, orden: 5 }, gigantic: { alcance: 15, w: 4, h: 4, orden: 6 }, extended2: { alcance: 15, w: 3, h: 6, orden: 7 },
  towering: { alcance: 20, w: 5, h: 5, orden: 8 }, extended3: { alcance: 15, w: 4, h: 8, orden: 9 }, titanic: { alcance: 25, w: 6, h: 6, orden: 10 }
};
/** Armadura de la forma transformada (33) y etiqueta. */
export const ARMADURAS = { ligera: 1, media: 2, pesada: 4, ultra: 6 };
export const TIPOS_DANO = ["blunt", "sharp", "energy", "acid", "cold", "electric", "fire", "laser", "poison", "psychic", "sonic"];
export const DISPONIBILIDAD = { automatica: 0, estandar: 0, limitada: 10, restringida: 15, prototipo: 20, unica: 25, teorica: 30 };
/** Tabla 8-2: disponibilidad del arma (fila) con la mejora (columna) (115). */
export const TABLA_MEJORA = {
  estandar: { estandar: "estandar", limitada: "limitada", restringida: "restringida", prototipo: "prototipo", unica: "teorica" },
  limitada: { estandar: "limitada", limitada: "restringida", restringida: "prototipo", prototipo: "teorica", unica: "teorica" },
  restringida: { estandar: "restringida", limitada: "prototipo", restringida: "teorica", prototipo: "teorica", unica: "teorica" },
  prototipo: { estandar: "prototipo", limitada: "teorica", restringida: "teorica", prototipo: "teorica", unica: "teorica" },
  unica: { estandar: "teorica", limitada: "teorica", restringida: "teorica", prototipo: "teorica", unica: "teorica" }
};
/** Riqueza (130). */
export const RIQUEZA = [[31, "r6"], [21, "r5"], [16, "r4"], [11, "r3"], [5, "r2"], [1, "r1"], [-99, "r0"]];
/** Peso que se carga según Corpulencia, en % del peso propio (80). */
export const CARGA = [10, 25, 50, 75, 100, 150, 200];

/** Colores del espectro. */
export const COLORES = {
  red: { c: "#e01b2f", o: "#5c0610" }, blue: { c: "#1c5ff0", o: "#06205e" }, black: { c: "#e0a92a", o: "#121212" }, yellow: { c: "#ffc814", o: "#5a3b00" },
  pink: { c: "#ff4fa3", o: "#5e0a37" }, green: { c: "#0d8541", o: "#033d1c" }, white: { c: "#dfe7f5", o: "#4a5a80" }
};
/** Rayo del color para las armas elementales (108, 114). */
export const RAYO = { black: ["psychic", 1], blue: ["cold", 1], green: ["poison", 1], pink: ["energy", 2], red: ["fire", 1], yellow: ["aturdir", 3] };

/** Estados (187), más los que usa el sistema en combate. */
export const ESTADOS = {
  dormido: "sleepy", cegado: "blindfold", ensordecido: "hearing-disabled", derrotado: "skull-crossed-bones", asustado: "screaming", agarrado: "grab", inmovilizado: "nailed-foot", impedido: "broken-bone",
  invisible: "invisible", hipnotizado: "semi-closed-eye", tumbado: "falling", retenido: "handcuffed", aturdido: "knocked-out-stars", frenado: "foot-trip", inconsciente: "coma",
  defendiendo: "shield", oculto: "hidden", sorprendido: "surprised", transformado: "power-lightning"
};

/** Dificultades típicas (89). */
export const DIFICULTADES = [[5, "muySimple"], [10, "rutina"], [15, "reto"], [20, "dificil"], [25, "formidable"], [30, "casiImposible"]];

/** Equipos de zord: rasgos que traen de serie (134). */
export const EQUIPOS_ZORD = {
  battleborg: ["extraAttack", "martialZord"], dinozord: ["combiner", "heavyChassis"], megavehicle: ["combiner", "zeroG"], turbozord: ["combiner", "crewCompartment"], zeozord: ["combiner", "megaformTrait"], unique: ["auxiliaryZord", "enhance"]
};
/** Rasgo que añade el color de quien lo pilota (134). Los espectros avanzados eligen. */
export const RASGO_COLOR = { black: "hardenedChassis", blue: "enhance", green: "additionalAttack", pink: "movementBooster", red: "increase", yellow: "lightChassis", white: "" };
export const RASGOS_MEGAFORMA = ["coreBody", "move", "coreStrength", "coreSpeed", "coreToughness", "coreEvasion", "enhancedMelee", "enhancedRanged"];
/** Crecimiento cada cinco niveles (134). */
export const CRECIMIENTO = ["salud", "armadura", "movimiento", "iniciativa", "conduccion", "dano"];

/** Explosiones de vehículos por tamaño (177). */
export const EXPLOSIONES = orden => (orden <= 3 ? ["2d2", 15] : orden <= 6 ? ["2d4", 30] : orden <= 8 ? ["2d6", 45] : ["2d8", 0]);
