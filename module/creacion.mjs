/** Creación guiada (13-19): origen, espectro, influencias y esencias. Reparte sola lo que viene fijado. */
import { ESENCIAS, HABILIDADES, ID, SIN_ESPECIALIDAD } from "./config.mjs";
import { esNuestra, retratoDeRol } from "./arte.mjs";
import { docsDe } from "./maquinas.mjs";
import { avisar, nota, t } from "./util.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
export class Creacion extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "pr-creacion-{id}", tag: "form", classes: [ID, "pr-ventana", "pr-creacion"], position: { width: 860, height: 820 }, window: { title: "PR.Creacion.titulo", icon: "fa-solid fa-bolt", resizable: true },
    form: { submitOnChange: false, closeOnSubmit: false }, actions: { elegir: Creacion.#elegir, sumar: Creacion.#sumar, crear: Creacion.#crear }
  };
  static PARTS = { cuerpo: { template: `systems/${ID}/templates/creacion.hbs`, scrollable: [""] } };
  constructor(o) {
    super(o); this.actor = o.actor;
    this.e = { concepto: this.actor?.system.concepto ?? "", origen: "", mejora: "", rol: "", influencias: [], lastres: {}, detalles: {}, puntos: { strength: 4, speed: 3, smarts: 3, social: 2 }, entrena: {}, dote: "" };
  }
  async _prepareContext() {
    this.docs ??= { origenes: await docsDe("origenes"), roles: await docsDe("espectro"), influencias: await docsDe("influencias"), dotes: (await docsDe("dotes")) };
    const e = this.e, O = this.docs.origenes.find(o => o.id === e.origen), R = this.docs.roles.find(r => r.id === e.rol), suma = Object.values(e.puntos).reduce((a, b) => a + b, 0);
    const final = Object.fromEntries(Object.keys(ESENCIAS).map(k => [k, e.puntos[k] + (e.mejora === k ? 1 : 0) + (R ? Number((R.system.subidas[0].split(",").find(x => x.startsWith(k)) ?? ":0").split(":")[1]) : 0)]));
    return {
      e, O, R, suma, faltan: 12 - suma, listo: !this.falta(),
      falta: this.falta() ? t(`Creacion.falta.${this.falta()}`) : "",
      origenes: this.docs.origenes.map(o => ({ id: o.id, nombre: o.name, img: o.img, sel: o.id === e.origen, salud: o.system.salud, mov: o.system.movimiento, beneficio: o.system.beneficio })),
      mejoras: O?.system.esencias.map(k => ({ k, n: t(`Esencia.${k}`), sel: e.mejora === k })) ?? [], habOrigen: O?.system.habilidades.map(h => t(`Hab.${h}`)).join(", "),
      roles: this.docs.roles.map(r => ({ id: r.id, nombre: t(`Color.${r.system.clave}`), clave: r.system.clave, sel: r.id === e.rol, avanzado: r.system.avanzado, sube: r.system.subidas[0].split(",").map(x => { const [k, n] = x.split(":"); return `+${n} ${t(`Esencia.${k}`)}`; }).join(", ") })),
      entrena: R?.system.entrenamiento.map((x, i) => ({ i, rangos: x.rangos, ops: x.opciones.split("|").map(h => ({ h, n: t(`Hab.${h}`), sel: (e.entrena[i] ?? x.opciones.split("|")[0]) === h })) })) ?? [],
      influencias: this.docs.influencias.map(i => { const p = e.influencias.indexOf(i.id); return { id: i.id, nombre: i.name, img: i.img, sel: p >= 0, orden: p + 1, lastre: p > 0 ? i.system.lastre : "", ventaja: i.system.ventaja, opciones: i.system.opciones, detalle: e.detalles[i.id] ?? "" }; }),
      esencias: Object.entries(ESENCIAS).map(([k, d]) => ({ k, n: t(`Esencia.${k}`), v: e.puntos[k], final: final[k], defensa: t(`Defensa.${d}`), total: 10 + final[k] })), pideDote: !!O?.system.dote, dotes: this.docs.dotes.filter(d => !d.flags?.[ID]?.grupo).map(d => ({ id: d.id, n: d.name, req: d.system.requisito, sel: e.dote === d.id }))
    };
  }
  falta() { const e = this.e; return !e.origen ? "origen" : !e.mejora ? "mejora" : !e.rol ? "rol" : !e.influencias.length ? "influencia" : Object.values(e.puntos).reduce((a, b) => a + b, 0) !== 12 ? "puntos" : ""; }
  _onRender(c, o) {
    super._onRender(c, o);
    for (const x of this.element.querySelectorAll("[data-campo]")) x.addEventListener("change", () => { const [k, s] = x.dataset.campo.split("."); if (s !== undefined) this.e[k][s] = x.value; else this.e[k] = x.value; this.render(); });
  }
  static #elegir(_ev, el) {
    const { que, id } = el.dataset, e = this.e;
    if (que === "origen") { e.origen = id; const O = this.docs.origenes.find(o => o.id === id); if (!O.system.esencias.includes(e.mejora)) e.mejora = O.system.esencias[0]; }
    else if (que === "rol") { e.rol = id; e.entrena = {}; }
    else if (que === "mejora") e.mejora = id;
    else if (que === "influencia") { const i = e.influencias.indexOf(id); if (i >= 0) e.influencias.splice(i, 1); else if (e.influencias.length < 3) e.influencias.push(id); else return avisar("Aviso.tresInfluencias"); }
    this.render();
  }
  static #sumar(_ev, el) { const k = el.dataset.k, n = Number(el.dataset.n), p = this.e.puntos, suma = Object.values(p).reduce((a, b) => a + b, 0); if (p[k] + n < 0 || (n > 0 && suma >= 12)) return; p[k] += n; this.render(); }
  static async #crear() { if (!this.falta()) await this.aplicar(); }
  async aplicar() {
    if (this.haciendo) return; this.haciendo = true;
    const e = this.e, a = this.actor, busca = (l, id) => this.docs[l].find(x => x.id === id), limpio = d => { const o = d.toObject(); delete o._id; return o; };
    const O = busca("origenes", e.origen), R = busca("roles", e.rol), items = [limpio(O), limpio(R)];
    e.influencias.forEach((id, i) => { const o = limpio(busca("influencias", id)); o.system.conLastre = i > 0; o.system.detalle = e.detalles[id] ?? ""; items.push(o); });
    if (O.system.dote && e.dote) items.push(limpio(busca("dotes", e.dote)));
    const armas = await docsDe("equipo"); for (const n of [...R.system.equipo, "Transformador", "Comunicador de muñeca", "Pelea", "Golpe marcial"]) { const x = armas.find(i => i.name === n); if (x) items.push(limpio(x)); }
    const hab = Object.fromEntries(Object.keys(HABILIDADES).map(h => [h, { rangos: 0, gratis: 0 }]));
    for (const h of O.system.habilidades) hab[h] = { rangos: 1, gratis: 1 };
    R.system.entrenamiento.forEach((x, i) => { const h = e.entrena[i] ?? x.opciones.split("|")[0]; hab[h].rangos += x.rangos; hab[h].gratis += x.rangos; });
    const c = { "system.concepto": e.concepto, "system.mejoraOrigen": e.mejora, "system.nivel": 1, "system.armadura": R.system.armaduras.at(-1) };
    const foto = esNuestra(a.img) || a.img.startsWith(`${ID}-manual/`) ? retratoDeRol(R.system.clave) : null; if (foto) Object.assign(c, foto);
    for (const k in e.puntos) c[`system.esencias.${k}`] = { puntos: e.puntos[k], ajuste: 0, perdida: 0 };
    for (const h in hab) c[`system.habilidades.${h}`] = { ...hab[h], escalon: 0, especialidades: [] };
    const fuera = a.items.filter(i => ["rol", "origen", "influencia"].includes(i.type) || i.getFlag(ID, "creacion")).map(i => i.id); if (fuera.length) await a.deleteEmbeddedDocuments("Item", fuera);
    for (const i of items) i.flags = { ...(i.flags ?? {}), [ID]: { ...(i.flags?.[ID] ?? {}), creacion: true } };
    await a.update(c); await a.createEmbeddedDocuments("Item", items);
    await a.update({ "system.salud.value": a.system.salud.max, "system.poder.value": a.system.poder.max, "system.recurso.value": a.system.recurso.max });
    await this.close(); if (a.sheet) { a.sheet.editando = true; a.sheet.render({ force: true }); }
    ui.notifications.info(t("Creacion.hecho"));
  }
}
/** Una sola ventana por personaje: volver a pulsar trae la que ya estaba. */
const abiertas = new Map();
export const crear = a => { const v = abiertas.get(a.id), w = v?.rendered ? v : new Creacion({ actor: a }); abiertas.set(a.id, w); return w.render({ force: true }); };

/** Subir de nivel: avisa de lo que se gana y dónde gastar el punto (19, 87). */
export async function subirNivel(a) {
  const n = a.system.nivel + 1; if (n > 20 || !a.rol) return avisar("Aviso.nivelMaximo");
  const s = a.rol.system, gana = (s.subidas[n - 1] ?? "").split(",").filter(Boolean).map(x => { const [k, v] = x.split(":"); return `+${v} ${t(`Esencia.${k}`)}`; }), rasgos = s.rasgos.filter(r => r.nivel === n).map(r => r.nombre), antes = a.system.poder.max, sm = a.system.salud.max;
  await a.update({ "system.nivel": n });
  await a.update({ "system.poder.value": a.system.poder.value + Math.max(0, a.system.poder.max - antes), "system.salud.value": a.system.salud.value + Math.max(0, a.system.salud.max - sm) });
  return nota(a, t("Nivel.titulo", { n }), t("Nivel.texto"), { resultado: [...gana, ...rasgos].join(" · "), pagina: s.pagina });
}
export const conEspecialidad = h => !SIN_ESPECIALIDAD.includes(h);
