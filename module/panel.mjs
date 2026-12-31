/** Panel del director: el equipo, las reservas, tiradas pedidas y lo que se repite cada escena. */
import { DIFICULTADES, ESENCIAS, HABILIDADES, ID } from "./config.mjs";
import { objetivos } from "./documentos.mjs";
import { nuevaEscena, nuevaSesion, seguidme } from "./combate.mjs";
import { cambiarForma, combinar, muestraColor } from "./maquinas.mjs";
import { flujo } from "./usos.mjs";
import { pedirReaccion } from "./reacciones.mjs";
import { danoCaida } from "./reglas.mjs";
import { ajuste, avisar, confirmar, historia, nota, pedir, rangers, t, tarjeta, tirar } from "./util.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const elegidos = () => { const c = canvas?.tokens?.controlled?.map(k => k.actor).filter(Boolean) ?? []; return c.length ? c : objetivos().map(k => k.actor); };
export class Panel extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "pr-panel", tag: "div", classes: [ID, "pr-ventana", "pr-panel"], position: { width: 640, height: 760 }, window: { title: "PR.Panel.titulo", icon: "fa-solid fa-tower-broadcast", resizable: true },
    actions: {
      punto(_e, el) { historia(Number(el.dataset.n), el.dataset.bando); }, abrir(_e, el) { game.actors.get(el.dataset.id)?.sheet.render({ force: true }); },
      sesion: async () => { if (await confirmar(t("Sesion.titulo"), t("Sesion.pregunta"))) await nuevaSesion(rangers()); }, escena: () => nuevaEscena(), flujo: () => flujo(),
      descanso: async () => { for (const a of rangers()) await a.descansar({ callado: true }); await nota(null, t("Descanso.titulo"), t("Descanso.todos"), { pagina: 173 }); },
      pedirTirada: Panel.#pedir, danar: Panel.#danar, curar: Panel.#curar, estado: Panel.#estado, caida: Panel.#caida,
      crecer: async () => { for (const a of elegidos().filter(a => a.type === "amenaza")) await cambiarForma(a); }, combinar: () => combinar(elegidos()),
      seguidme: () => { const a = rangers().find(a => a.tieneRasgo("seguidme") && game.combat?.combatants.some(c => c.actor === a)); return a ? seguidme(a) : avisar("Aviso.sinLider"); }
    }
  };
  static PARTS = { cuerpo: { template: `systems/${ID}/templates/panel.hbs`, scrollable: [""] } };
  async _prepareContext() {
    const h = ajuste("historia");
    return { h, equipo: rangers().map(a => ({ id: a.id, nombre: a.name, img: a.miniatura, color: muestraColor(a.claveColor), nivel: a.system.nivel, morfado: a.system.morfado, salud: a.system.salud, poder: a.system.poder, defensas: Object.values(ESENCIAS).map(k => ({ n: t(`Defensa.${k}`), v: a.system.defensa[k] })), estados: a.listaEstados.filter(e => e !== "transformado").map(e => game.i18n.has(`PR.Estado.${e}`) ? t(`Estado.${e}`) : e).join(", ") })),
      habilidades: Object.keys(HABILIDADES).filter(x => x !== "conditioning").map(k => ({ k, n: t(`Hab.${k}`) })), dificultades: DIFICULTADES.map(([n, k]) => ({ n, t: t(`Dificultad.${k}`) })), estados: ["tumbado", "agarrado", "retenido", "aturdido", "cegado", "asustado", "impedido", "inmovilizado", "sorprendido", "defendiendo", "oculto", "inconsciente"].map(k => ({ k, n: t(`Estado.${k}`) })) };
  }
  #v(n) { return this.element.querySelector(`[name=${n}]`)?.value ?? ""; }
  static async #pedir() {
    const hab = this.#v("hab"), dif = this.#v("dif") === "" ? null : Number(this.#v("dif")), motivo = this.#v("motivo");
    await tarjeta("chat-peticion", { hab, dif, motivo, ed: this.#v("ed"), titulo: t(`Hab.${hab}`) });
  }
  static async #danar() { const n = Number(this.#v("cantidad")), l = elegidos(); if (!l.length) return avisar("Aviso.sinSeleccion"); for (const a of l) await pedir("danar", { uuid: a.uuid, n }); }
  static async #curar() { const n = Number(this.#v("cantidad")), l = elegidos(); if (!l.length) return avisar("Aviso.sinSeleccion"); for (const a of l) await pedir("curar", { uuid: a.uuid, n }); }
  static async #estado() { const l = elegidos(), estado = this.#v("estado"); if (!l.length) return avisar("Aviso.sinSeleccion"); for (const a of l) await a.poner(estado, !a.statuses.has(estado)); }
  static async #caida() { const l = elegidos(), pies = Number(this.#v("altura")); if (!l.length) return avisar("Aviso.sinSeleccion"); const v = l.map(a => ({ actor: a, n: danoCaida(pies, a.system.tamano) }));
    if (!v.some(x => x.n)) return nota(null, t("CaidaLibre.titulo"), t("CaidaLibre.texto", { pies }), { resultado: v.map(x => t("CaidaLibre.nada", { nombre: x.actor.name })).join(" · "), pagina: 183 });
    await pedirReaccion({ titulo: t("CaidaLibre.titulo"), texto: t("CaidaLibre.texto", { pies }), victimas: v.filter(x => x.n), dif: null, habs: ["athletics", "acrobatics"], modo: "caida", estado: "tumbado", siempre: true, tipo: "blunt", pagina: 183 }); }
}
let panel;
export const abrirPanel = () => { if (!game.user.isGM) return avisar("Aviso.soloDirector"); (panel ??= new Panel()).render({ force: true }); };
export const refrescar = foundry.utils.debounce(() => { if (panel?.rendered) panel.render(); for (const a of game.actors.filter(a => a.type === "ranger")) if (a.sheet?.rendered) a.sheet.render(); }, 80);
export { tirar };
