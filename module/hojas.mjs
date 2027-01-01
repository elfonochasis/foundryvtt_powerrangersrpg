import { ARMADURAS, CARGA, COLORES, DADOS, DEFENSAS, DISPONIBILIDAD, ESENCIAS, ESTADOS, HABILIDADES, ID, RIQUEZA, SIN_ESPECIALIDAD, TABLA_MEJORA, TAMANOS, TIPOS_DANO, habilidadesDe, icono } from "./config.mjs";
import { crear, subirNivel } from "./creacion.mjs";
import { ayudar, esconderse, gastarAccion, reajustar, soltarse } from "./combate.mjs";
import { encoger, encogerCampo, encuadrar, integrar } from "./imagen.mjs";
import { cambiarForma, crearZord, explotar, llamarZord, muestraColor, separar } from "./maquinas.mjs";
import { distanciaSalto } from "./reglas.mjs";
import { atacar, probar, textoAlcance } from "./tiradas.mjs";
import { sinHtml, usarItem, usarRasgo } from "./usos.mjs";
import { ajuste, avisar, boton, confirmar, dialogo, esc, flecha, historia, nota, pedir, t } from "./util.mjs";

import { delFormulario, enFila, listaViva } from "./guardado.mjs";
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const rico = (h, doc) => foundry.applications.ux.TextEditor.implementation.enrichHTML(h ?? "", { relativeTo: doc, secrets: doc.isOwner });
const itemDe = (h, el) => h.document.items.get(el.closest("[data-item-id]")?.dataset.itemId);
const marcas = (v, max) => (max > 24 ? [] : Array.from({ length: Math.min(200, max) }, (_, i) => i < v));

const Comun = Base => class extends HandlebarsApplicationMixin(Base) {
  /** Lo que el esquema rechazaría se ajusta o se queda como estaba: un solo valor malo no puede dejar la hoja sin guardar. */
  _processFormData(ev, form, fd) { return delFormulario(this, super._processFormData(ev, form, fd)); }
  static DEFAULT_OPTIONS = {
    classes: [ID, "pr-hoja"], window: { resizable: true }, form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      editar() { this.editando = !this.editando; this.render(); },
      retrato(_e, el) { if (!this.isEditable) return; const FP = foundry.applications.apps.FilePicker.implementation; new FP({ type: "image", current: this.document.img, callback: p => this.document.update({ img: p, ...(this.document.documentName === "Actor" ? { "prototypeToken.texture.src": p } : {}) }) }).browse(); el.blur(); },
      irA(_e, el) { this.element.querySelector(`[data-zona="${el.dataset.a}"]`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
    }
  };
  static PARTS = {};
  editando = false;
  async _prepareContext(o) { const c = await super._prepareContext(o), d = this.document; return Object.assign(c, { doc: d, source: d._source, system: d.system, editable: this.isEditable, edit: this.editando && this.isEditable, leer: !this.isEditable, esDJ: game.user.isGM }); }
  _onRender(c, o) {
    super._onRender(c, o);
    const n = this.element.querySelector(".pr-nombre"); if (n) encoger(n); encogerCampo(this.element.querySelector(".pr-nombre-campo"));
    // «-3» o «+2» en un recurso suma o resta; un número a secas lo fija.
    for (const i of this.element.querySelectorAll("[data-delta]")) i.addEventListener("change", ev => {
      ev.stopPropagation(); ev.preventDefault(); const v = i.value.trim(), antes = foundry.utils.getProperty(this.document, i.dataset.delta) ?? 0, max = foundry.utils.getProperty(this.document, i.dataset.delta.replace(/value$/, "max")) ?? Infinity, n = /^[+-]\d+$/.test(v) ? antes + Number(v) : Number(v);
      if (!Number.isFinite(n) || v === "") i.value = antes; else this.document.update({ [i.dataset.delta]: Math.round(Math.min(max, Math.max(0, n))) });
    });
  }
};

/* ---------- Actores ---------- */
class HojaActor extends Comun(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["pr-actor"], position: { width: 880, height: 900 }, window: { icon: "fa-solid fa-bolt" },
    actions: {
      probar(ev, el) { probar(this.document, el.dataset.hab, { rapido: ev.shiftKey, especialidad: el.dataset.esp ?? "" }); },
      atacar(ev, el) { atacar(this.document, itemDe(this, el), Number(el.dataset.i), { rapido: ev.shiftKey }); },
      usar(ev, el) { usarItem(itemDe(this, el), ev); }, abrir(_e, el) { itemDe(this, el)?.sheet.render({ force: true }); },
      async borrar(_e, el) { const i = itemDe(this, el); if (i && await confirmar(t("Borrar.titulo"), t("Borrar.texto", { nombre: esc(i.name) }))) await i.delete(); },
      anadir(_e, el) { const type = el.dataset.tipo; this.document.createEmbeddedDocuments("Item", [{ name: t(`Item.${type}`), type, ...(type === "arma" && this.document.type !== "ranger" ? { system: { clase: "incorporada", dado: 1 } } : {}), ...(type === "arma" ? {} : {}) }]).then(([i]) => i?.sheet.render({ force: true })); },
      equipar(_e, el) { const i = itemDe(this, el); i?.update({ "system.equipada": !i.system.equipada }); },
      quitarBreve(_e, el) { this.document.quitarTemporales(e => e.id === el.dataset.id); }, encuadreCero() { this.document.update({ "system.encuadre": { x: 0, y: 0, z: 100, espejo: false } }); },
      descansar() { this.document.descansar(); }, estado(_e, el) { this.document.poner(el.dataset.estado, !this.document.statuses.has(el.dataset.estado)); },
      marca(_e, el) { const r = el.dataset.ruta, n = Number(el.dataset.n), v = foundry.utils.getProperty(this.document, r); this.document.update({ [r]: v === n ? n - 1 : n }); },
      explotar() { explotar(this.document); }, forma() { cambiarForma(this.document); }, separar() { separar(this.document); },
      compendio(_e, el) { game.packs.get(`${ID}.${el.dataset.pack}`)?.render({ force: true }); },
      quitarConductor() { this.document.update({ "system.conductor": "" }); }, abrirPiloto() { this.document.piloto?.sheet.render({ force: true }); },
      masHabilidad() { return enFila(this.document, () => this.document.update({ "system.habilidades": [...this.document.system.toObject().habilidades, { hab: "might", nombre: "", nivel: 1, especial: false, fijo: 0 }] })); },
      menosHabilidad(_e, el) { const n = Number(el.dataset.i); return enFila(this.document, () => this.document.update({ "system.habilidades": this.document.system.toObject().habilidades.filter((_, i) => i !== n) })); }
    }
  };
  _onRender(c, o) {
    super._onRender(c, o);
    const f = this.element.querySelector(".pr-figura"); integrar(f);
    if (c.edit && f) encuadrar(f, this.document.system.encuadre, v => this.document.update({ "system.encuadre": v }));
    for (const x of this.element.querySelectorAll("[data-lista]")) x.addEventListener("change", ev => {
      ev.stopPropagation(); const [i, k] = x.dataset.lista.split("."), v = x.type === "checkbox" ? x.checked : x.dataset.num ? Number(x.value) : x.value;
      // En fila y leyendo dentro: dos cambios seguidos en la lista (o un cambio y un «añadir») no se pisan.
      enFila(this.document, () => { const l = this.document.system.toObject().habilidades; if (!l[i]) return; l[i][k] = v; return this.document.update({ "system.habilidades": l }); });
    });
    for (const x of this.element.querySelectorAll("[data-arrastra]")) x.addEventListener("dragstart", ev => { ev.stopPropagation(); ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "PRPrueba", uuid: this.document.uuid, hab: x.dataset.arrastra, nombre: x.textContent.trim() })); });
  }
  async _prepareContext(o) {
    const c = await super._prepareContext(o), a = this.document, s = a.system;
    Object.assign(c, {
      color: muestraColor(a.claveColor), clave: a.claveColor, retrato: a.retrato, saludMarcas: marcas(s.salud.value, s.salud.max),
      armas: a.de("arma").map(i => ({ i, id: i.id, dado: i.system.dado >= 0 ? `${["d20", "d2", "d4", "d6", "d8", "d10", "d12", "2d8", "3d6"][i.system.dado]}${i.system.especial ? "*" : ""}` : "", clase: i.system.clase, modos: i.system.modos.map((m, n) => ({ n, m, tipo: m.dano ? t(`Tipo.${m.tipo}`) : "", alcance: textoAlcance(a, m), escalon: flecha(m.escalon), defensa: t(`Defensa.${m.defensa}`), quedan: m.usos ? m.usos - m.gastados : null, agotado: m.usos > 0 && m.gastados >= m.usos })) })),
      defensas: Object.entries(ESENCIAS).map(([e, d]) => ({ d, e, nombre: t(`Defensa.${d}`), esencia: t(`Esencia.${e}`), v: s.defensa[d], base: s._source?.defensas?.[d] ?? s.defensas[d] })),
      estados: Object.keys(ESTADOS).filter(k => k !== "transformado").map(k => ({ k, n: t(`Estado.${k}`), img: icono(`estado-${k}`), on: a.statuses.has(k), regla: t(`EstadoRegla.${k}`) })),
      breves: a.temporales.map(e => ({ id: e.id, n: e.nombre, regla: t(`Breve.${e.hasta}`) })), encuadre: { ...s.encuadre, zoom: s.encuadre.z / 100, lado: s.encuadre.espejo ? -1 : 1 },
      activos: a.listaEstados.filter(k => k in ESTADOS && k !== "transformado").map(k => ({ k, n: t(`Estado.${k}`), img: icono(`estado-${k}`), regla: t(`EstadoRegla.${k}`) })),
      tamanos: Object.fromEntries(Object.keys(TAMANOS).map(k => [k, t(`Tamano.${k}`)])), tamano: t(`Tamano.${s.tamano}`), tipos: TIPOS_DANO,
      mov: ["ground", "aerial", "swim"].filter(k => s.mov[k] > 0).map(k => ({ k, n: t(`Mov.${k}`), v: s.mov[k] })), descripcionRica: await rico(s.descripcion, a), notasRicas: await rico(s.notas, a), notasDJRicas: game.user.isGM ? await rico(s.notasDJ, a) : ""
    });
    if (a.type !== "ranger") Object.assign(c, {
      habs: s.habilidades.map((h, i) => ({ ...h, i, n: h.nombre || t(`Hab.${h.hab}`), dado: h.fijo && !h.nivel ? `+${h.fijo}` : `${["d20", "d2", "d4", "d6", "d8", "d10", "d12", "2d8", "3d6"][h.nivel]}${h.especial ? "*" : ""}`, fija: h.hab === "conditioning" })),
      opHab: Object.fromEntries(Object.keys(HABILIDADES).map(k => [k, t(`Hab.${k}`)])), opDado: Object.fromEntries(["—", "d2", "d4", "d6", "d8", "d10", "d12", "2d8", "3d6"].map((d, i) => [i, d])),
      rasgos: a.de("rasgo").map(i => ({ i, id: i.id, texto: i.system.descripcion, cat: t(`Rasgo.${i.system.categoria}`), clase: i.system.categoria })), resistenciasTexto: s.resistencias.map(x => t(`Tipo.${x}`)).join(", "), inmunidadesTexto: s.inmunidades.map(x => t(`Tipo.${x}`)).join(", ")
    });
    return c;
  }
}
const parte = n => ({ cuerpo: { template: `systems/${ID}/templates/${n}.hbs`, scrollable: [""] } });

export class HojaRanger extends HojaActor {
  static DEFAULT_OPTIONS = {
    classes: ["pr-ranger"], position: { width: 900, height: 940 },
    actions: {
      transformar() { this.document.transformar(); }, crear() { crear(this.document); }, subirNivel() { subirNivel(this.document); }, rasgo(_e, el) { usarRasgo(this.document, el.dataset.clave, Number(el.dataset.nivel)); },
      historia(_e, el) { historia(Number(el.dataset.n)); }, async defender() { await this.document.poner("defendiendo", true); await gastarAccion(this.document, "est"); }, esconderse(ev) { esconderse(this.document, { rapido: ev.shiftKey }); }, ayudar() { ayudar(this.document); }, soltarse() { soltarse(this.document); }, reajustar() { reajustar(this.document); }, llamarZord() { llamarZord(this.document); },
      crearZord() { crearZord(this.document); }, async abrirZord() { (await fromUuid(this.document.system.zord))?.sheet.render({ force: true }); }, soltarZord() { this.document.update({ "system.zord": "" }); },
      rango(_e, el) { const h = el.dataset.hab, n = Number(el.dataset.n), s = this.document.system.habilidades[h], v = s.rangos === n ? n - 1 : n; this.document.update({ [`system.habilidades.${h}.rangos`]: v }); },
      async especialidad(_e, el) { const h = el.dataset.hab, r = await dialogo(t("Especialidad.titulo", { hab: t(`Hab.${h}`) }), `<label class="pr-campo"><span>${t("Especialidad.nombre")}</span><input type="text" name="n" list="pr-esp" autofocus><datalist id="pr-esp">${t(`Especialidades.${h}`).split(",").map(x => `<option value="${esc(x.trim())}">`).join("")}</datalist></label>`, [boton("ok", "Anadir", "fa-plus", f => f.elements.n.value.trim(), { default: true })]); if (typeof r === "string" && r && r !== "ok") this.document.update({ [`system.habilidades.${h}.especialidades`]: [...this.document.system.habilidades[h].especialidades, r] }); },
      quitarEsp(_e, el) { const h = el.dataset.hab; this.document.update({ [`system.habilidades.${h}.especialidades`]: this.document.system.habilidades[h].especialidades.filter((_, i) => i !== Number(el.dataset.i)) }); },
      accion(_e, el) { const g = { mov: 0, est: 0, lib: 0, ...(this.document.getFlag(ID, "gastadas") ?? {}) }, k = el.dataset.k, n = Number(el.dataset.n); g[k] = g[k] === n ? n - 1 : n; this.document.setFlag(ID, "gastadas", g); },
      async saltar(ev) { const r = await dialogo(t("Salto.titulo"), `<label class="pr-campo"><span>${t("Salto.tipo")}</span><select name="t">${["largo", "largoCarrera", "alto", "altoCarrera"].map(k => `<option value="${k}">${t(`Salto.${k}`)}</option>`).join("")}</select></label>`, [boton("ok", "Tirar", "fa-dice-d20", f => f.elements.t.value, { default: true })]); if (typeof r !== "string" || r === "ok") return; const a = this.document, x = await probar(a, "athletics", { rapido: ev.shiftKey, motivo: t(`Salto.${r}`) }); if (x) nota(a, t("Salto.titulo"), t(`Salto.${r}`), { resultado: t("Salto.pies", { n: distanciaSalto(x.total, r, a.system.morfado) }), pagina: 181 }); },
      teletransportar() { const n = this.document.system.teleportes; if (!n) return avisar("Aviso.sinCargas"); this.document.update({ "system.teleportes": n - 1 }); nota(this.document, t("Teleporte.titulo"), t("Teleporte.texto", { n: n - 1 }), { pagina: 121 }); }
    }
  };
  static PARTS = parte("ranger");
  get title() { return this.document.name; }
  async _prepareContext(o) {
    const c = await super._prepareContext(o), a = this.document, s = a.system, rol = a.rol, g = { mov: 0, est: 0, lib: 0, ...(a.getFlag(ID, "gastadas") ?? {}) }, zord = s.zord ? await fromUuid(s.zord) : null, brawn = s.habilidades.brawn.rangos;
    return Object.assign(c, {
      rol, origen: a.origen, nueva: !rol && !a.origen, sujeto: a.statuses.has("agarrado"), morfado: s.morfado, puntos: ajuste("historia"), poderMarcas: marcas(s.poder.value, s.poder.max), recursoMarcas: marcas(s.recurso.value, s.recurso.max), nombreRecurso: rol?.system.nombreRecurso ?? "",
      esencias: Object.keys(ESENCIAS).map(e => ({ e, n: t(`Esencia.${e}`), en: e, ...s.esencias[e], pasa: s.esencias[e].quedan < 0, habs: habilidadesDe(e).map(h => { const x = s.habilidades[h], r = a.habilidad(h); return { h, n: t(`Hab.${h}`), rangos: x.rangos, dado: h === "conditioning" ? `+${x.rangos}` : x.rangos ? DADOS[x.rangos] : r.nivel ? "(d2)" : "d20", sin: !r.entrenada, fija: h === "conditioning", escala: [1, 2, 3, 4, 5, 6].map(n => ({ n, on: n <= x.rangos, d: h === "conditioning" ? `+${n}` : DADOS[n] })), esp: x.especialidades, puedeEsp: !SIN_ESPECIALIDAD.includes(h) && x.rangos > 0, extra: flecha(r.escalon), ventaja: r.ventaja, desglose: t("Hab.regla", { regla: t(`HabRegla.${h}`) }) }; }) })),
      acciones: ["mov", "est", "lib"].map(k => ({ k, n: t(`Accion.${k}`), marcas: Array.from({ length: Math.min(200, s.acciones[k]) }, (_, i) => ({ n: i + 1, on: i < g[k] })) })).filter(x => x.marcas.length), enCombate: !!game.combat?.combatants.some(x => x.actor === a),
      armaduras: Object.fromEntries(Object.entries(ARMADURAS).map(([k, n]) => [k, `${t(`Armadura.${k}`)} (+${n})`])), rasgosRol: (rol?.system.rasgos ?? []).filter(r => !["dote", "poderRed", "rasgoZord", "ataqueExtra"].includes(r.clave)).sort((x, y) => x.nivel - y.nivel).map(r => ({ ...r, tiene: r.nivel <= s.nivel, gastado: r.limite && a.usado(r.clave), activo: !!r.accion && r.nivel <= s.nivel })),
      pendientes: { dotes: pendiente(rol, s, "dote", a.items.filter(i => i.type === "dote" && !i.getFlag(ID, "creacion") && !i.flags?.[ID]?.grupo && !i.flags?.[ID]?.hastaDestransformar).length), poderes: pendiente(rol, s, "poderRed", a.items.filter(i => i.type === "poder").length) },
      dotes: a.de("dote").map(i => ({ i, id: i.id, texto: i.system.descripcion, usa: !!i.system.uso.accion })), poderes: a.de("poder").map(i => ({ i, id: i.id, texto: i.system.descripcion, usa: !!i.system.uso.accion })), influencias: a.de("influencia").map(i => ({ i, id: i.id })), equipo: a.de("equipo").map(i => ({ i, id: i.id })), zord, zordColor: muestraColor(zord?.system.color),
      riqueza: t(`Riqueza.${RIQUEZA.find(([n]) => s.riqueza >= n)[1]}`), carga: CARGA[brawn], regen: rol?.system.regeneracion ?? 0, opEsencia: { "": "—", ...Object.fromEntries(Object.keys(ESENCIAS).map(k => [k, t(`Esencia.${k}`)])) }, vinculosRicos: await rico(s.vinculos, a), regla: { ataques: s.ataques }
    });
  }
  async _onDropItem(ev, item) {
    if (!this.isEditable || item.parent === this.document) return super._onDropItem(ev, item);
    if (["rol", "origen"].includes(item.type)) { const o = item.toObject(); delete o._id; await this.document.ponerUnico(o); return; }
    if (["rasgoZord", "rasgo"].includes(item.type)) return avisar("Aviso.noVaAqui");
    if (item.type === "mejora") { const el = ev.target.closest?.("[data-item-id]"), arma = el ? this.document.items.get(el.dataset.itemId) : null; return arma?.type === "arma" ? mejorar(arma, item) : avisar("Aviso.sueltaEnArma"); }
    return super._onDropItem(ev, item);
  }
  async _onDropActor(ev, actor) { if (actor.type === "zord") { if (actor.pack || actor.isOwner) await pedir("asignarZord", { uuid: this.document.uuid, zord: actor.uuid }); else avisar("Aviso.zordAjeno"); return; } return super._onDropActor?.(ev, actor); }
}
function pendiente(rol, s, clave, tiene) { const n = (rol?.system.rasgos ?? []).filter(r => r.clave === clave && r.nivel <= s.nivel).length; return Math.max(0, n - tiene); }

/** Mejorar un arma: disponibilidad resultante, tirada y cambios (104, 114). */
export async function mejorar(arma, mejora) {
  const s = arma.system, m = mejora.system; if (s.mejoras.length >= 3) return avisar("Aviso.tresMejoras");
  const base = s.disponibilidad === "automatica" ? "estandar" : s.disponibilidad, nueva = TABLA_MEJORA[base]?.[m.disponibilidad] ?? "teorica", dif = DISPONIBILIDAD[nueva];
  const r = await dialogo(t("Mejora.titulo", { nombre: mejora.name }), `<p>${t("Mejora.texto", { arma: esc(arma.name), disp: t(`Disp.${nueva}`), dif })}</p><p>${esc(m.requisito)}</p>`, [boton("tirar", "Mejora.tirar", "fa-dice-d20", () => "tirar", { default: true }), boton("poner", "Mejora.poner", "fa-check", () => "poner")]);
  if (!["tirar", "poner"].includes(r)) return;
  if (r === "tirar" && dif) { const x = await probar(arma.actor, "technology", { dif, motivo: t("Mejora.titulo", { nombre: mejora.name }) }); if (!x?.exito) return; }
  const c = { "system.disponibilidad": nueva, "system.mejoras": [...s.toObject().mejoras, { nombre: mejora.name, disponibilidad: m.disponibilidad, beneficio: sinHtml(m.descripcion) }] }, modos = s.toObject().modos, [k, v] = m.clave.split(":");
  if (k === "alcance*2") for (const x of modos) if (x.distancia) { x.alcance *= 2; x.maximo *= 2; }
  if (k === "mira") for (const x of modos) if (x.distancia) { x.alcance = Math.round(x.alcance * 1.5); x.maximo *= 2; }
  if (k === "multiplo+1") for (const x of modos) if (!x.distancia) x.multiplo++;
  if (k === "hab") for (const x of modos) x.habilidad = v;
  if (k === "tipo") for (const x of modos) if (!x.distancia && x.dano) x.tipo = v;
  if (k === "modo") { const x = modos.find(x => x.distancia && x.dano); if (x) modos.push({ ...x, nombre: t(`Tipo.${v}`), tipo: v, usos: 0, gastados: 0 }); }
  if (k === "rayo") for (const x of modos) if (x.tipo === "energy") x.nota = "según tu espectro";
  if (k === "objetivos") { const x = modos.find(x => x.objetivos > 1) ?? modos[0]; if (x) x.objetivos++; }
  if (k === "maniobra") modos.push({ ...modos[0], nombre: t("Mejora.maniobra"), dano: 0, aturde: 0, usos: 0, gastados: 0 });
  if (k === "rasgo") c["system.rasgos"] = [s.rasgos, v].filter(Boolean).join(", ");
  await arma.update({ ...c, "system.modos": modos });
}

export class HojaAmenaza extends HojaActor { static DEFAULT_OPTIONS = { classes: ["pr-amenaza"], position: { width: 760, height: 820 } }; static PARTS = parte("amenaza"); }
export class HojaMaquina extends HojaActor {
  static DEFAULT_OPTIONS = { classes: ["pr-maquina"], position: { width: 780, height: 860 }, actions: { guerrero() { modoGuerrero(this.document); }, reparar() { const a = this.document; a.update({ "system.enReparacion": !a.system.enReparacion, ...(a.system.enReparacion ? { "system.salud.value": a.system.salud.max } : {}) }).then(() => a.system.enReparacion ? null : Promise.all(["derrotado", "tumbado"].map(e => a.poner(e, false)))); }, pieza(_e, el) { const s = this.document.system.toObject(), i = Number(el.dataset.i), n = Number(el.dataset.n), p = s.piezas[i]; p.salud.value = p.salud.value === n ? n - 1 : n; this.document.update({ "system.piezas": s.piezas }); } } };
  static PARTS = parte("maquina");
  async _prepareContext(o) {
    const c = await super._prepareContext(o), a = this.document, s = a.system, rz = a.type === "zord" ? await game.packs.get(`${ID}.rasgosZord`)?.getIndex() : null;
    return Object.assign(c, { esZord: a.type === "zord", esMega: a.type === "megaforma", esVehiculo: a.type === "vehiculo", piloto: a.piloto, orden: TAMANOS[s.tamano].orden, altura: 14 + TAMANOS[s.tamano].orden * 8, rasgosZord: (s.rasgosClave ?? []).map(k => { const r = rz?.find(x => x.flags?.[ID]?.clave === k); return { k, n: r?.name ?? k, uuid: r?.uuid ?? "" }; }), megaRasgos: (s.megaforma ?? []).map(k => t(`Mega.rasgo.${k}`)), piezas: (s.piezas ?? []).map((p, i) => ({ ...p, i, c: muestraColor(p.color), marcas: Array.from({ length: Math.min(200, p.salud.max) }, (_, n) => ({ n: n + 1, on: n < p.salud.value })) })), colores: { "": "—", ...Object.fromEntries(Object.keys(COLORES).map(k => [k, t(`Color.${k}`)])) }, puedeGuerrero: s.rasgosClave?.includes("warriorMode") });
  }
  async _onDropActor(ev, actor) { if (actor.type === "ranger" && !actor.pack && ["zord", "vehiculo"].includes(this.document.type)) { await this.document.update({ "system.conductor": actor.uuid }); if (this.document.type === "zord" && actor.isOwner) await actor.update({ "system.zord": this.document.uuid }); return; } return super._onDropActor?.(ev, actor); }
}
/** Modo guerrero (138): 3 de poder de quien pilota. */
async function modoGuerrero(z) {
  const on = !z.system.guerrero; if (on) { const p = z.piloto; if (!p) return avisar("Aviso.sinPiloto"); if (!(await p.gastar("poder", 3))) return; await z.setFlag(ID, "tamanoAntes", z.system.tamano); }
  const d = on ? 1 : -1; await z.update({ "system.guerrero": on, "system.tamano": on ? "towering" : z.getFlag(ID, "tamanoAntes") ?? "huge" });
  await z.updateEmbeddedDocuments("Item", z.items.filter(i => i.type === "arma").map(i => ({ _id: i.id, "system.modos": i.system.toObject().modos.map(m => (m.distancia || !m.dano ? m : { ...m, dano: Math.max(1, m.dano + d) })) })));
}

/* ---------- Objetos ---------- */
export class HojaObjeto extends Comun(ItemSheetV2) {
  static DEFAULT_OPTIONS = { classes: ["pr-objeto"], position: { width: 600, height: 640 }, actions: {
    mas(_e, el) { const r = el.dataset.ruta, l = listaViva(this, `system.${r}`), nuevo = { modos: { nombre: t("Arma.modo"), habilidad: "might" }, efectos: { clave: "", valor: 1, cuando: "" } }[r] ?? {}; this.document.update({ [`system.${r}`]: [...l, nuevo] }); },
    menos(_e, el) { const r = el.dataset.ruta, l = listaViva(this, `system.${r}`); this.document.update({ [`system.${r}`]: l.filter((_, i) => i !== Number(el.dataset.i)) }); } } };
  static PARTS = { cuerpo: { template: `systems/${ID}/templates/objeto.hbs`, scrollable: [""] } };
  /** Las listas llegan del formulario como objetos con índice: se funden con lo guardado. */
  _prepareSubmitData(ev, form, fd, x) {
    const d = super._prepareSubmitData(ev, form, fd, x), s = this.document.system.toObject();
    for (const k of ["modos", "efectos"]) if (d.system?.[k] && s[k]) { const n = d.system[k]; d.system[k] = s[k].map((v, i) => foundry.utils.mergeObject(v, n[i] ?? {}, { inplace: false })); }
    return d;
  }
  async _prepareContext(o) {
    const c = await super._prepareContext(o), i = this.document, s = i.system, ops = (l, p) => Object.fromEntries(l.map(k => [k, t(`${p}.${k}`)]));
    return Object.assign(c, { tipo: t(`Item.${i.type}`), es: { [i.type]: true }, rica: await rico(s.descripcion, i), color: muestraColor(s.clave), hab: ops(Object.keys(HABILIDADES), "Hab"), tiposDano: ops(TIPOS_DANO, "Tipo"), defensas: ops(Object.keys(DEFENSAS), "Defensa"), disp: ops(Object.keys(DISPONIBILIDAD), "Disp"), clases: ops(["natural", "poder", "blaster", "otra", "incorporada"], "Clase"), categorias: ops(["rasgo", "dote", "poder", "lastre"], "Rasgo"), dados: { "-1": t("Arma.delActor"), ...Object.fromEntries(["d20", "d2", "d4", "d6", "d8", "d10", "d12", "2d8", "3d6"].map((d, n) => [n, d])) }, cuando: { "": t("Efecto.siempre"), morfado: t("Efecto.morfado"), civil: t("Efecto.civil") }, limites: { "": t("Limite.sin"), escena: t("Limite.escena"), dia: t("Limite.dia"), sesion: t("Limite.sesion") },
      conEfectos: "efectos" in s, conUso: "uso" in s, habilidadesOrigen: s.habilidades?.map?.(h => t(`Hab.${h}`)).join(", "), esenciasOrigen: s.esencias?.map?.(e => t(`Esencia.${e}`)).join(` ${t("o")} `), niveles: i.type === "rol" ? s.poder.map((p, n) => ({ n: n + 1, p, r: s.recurso[n], sube: (s.subidas[n] ?? "").split(",").filter(Boolean).map(x => { const [k, v] = x.split(":"); return `+${v} ${t(`Esencia.${k}`)}`; }).join(", "), rasgos: s.rasgos.filter(r => r.nivel === n + 1).map(r => r.nombre).join(", ") })) : [] });
  }
}
export { ESTADOS, HABILIDADES };
