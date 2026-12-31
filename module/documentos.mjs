import { COLORES, ESENCIAS, HABILIDADES, ID, SUELTAS, TAMANOS, figura, icono } from "./config.mjs";
import { megaformaRota, repartirDano, sirvePara } from "./reglas.mjs";
import { gastarAccion } from "./combate.mjs";
import { ajuste, avisar, nota, pedir, t, tarjeta, tirar } from "./util.mjs";

const DIBUJO = { ranger: "ranger", amenaza: "amenaza", vehiculo: "vehiculo", zord: "zord", megaforma: "megaforma", rol: "rol", origen: "origen", influencia: "influencia", dote: "dote", poder: "poder", arma: "arma", mejora: "mejora", equipo: "equipo", rasgo: "rasgo", rasgoZord: "rasgoZord" };
const UNICOS = ["rol", "origen"];

export class PRActor extends Actor {
  /** Los iconos del sistema se pintan en la hoja como silueta suelta, sin su marco. Sin retrato propio, quien se transforma enseña el casco. */
  get retrato() { const m = this.img?.match(/^systems\/powerrangersrpg\/assets\/iconos\/([\w-]+)\.svg$/); return !SUELTAS.includes(m?.[1]) ? this.img : figura(this.type === "ranger" && this.system.morfado && m[1] === "ranger" ? "casco" : m[1]); }
  /** Para tarjetas y listas: la ficha redonda si la imagen viene del manual. */
  get miniatura() { return this.img?.includes(`${ID}-manual/figuras/`) ? this.img.replace("/figuras/", "/fichas/") : this.img; }
  static getDefaultArtwork(d) { const src = icono(DIBUJO[d?.type] ?? "ranger"); return { img: src, texture: { src } }; }
  async _preCreate(datos, op, user) {
    if (await super._preCreate(datos, op, user) === false) return false;
    const pj = this.type === "ranger", bueno = pj || ["zord", "megaforma", "vehiculo"].includes(this.type), s = TAMANOS[this.system.tamano] ?? TAMANOS.common;
    this.updateSource({ prototypeToken: { actorLink: pj || this.type === "zord" || this.type === "megaforma", disposition: bueno ? 1 : -1, width: s.w, height: s.h, bar1: { attribute: "salud" }, bar2: { attribute: pj ? "poder" : null }, displayBars: 20, displayName: pj ? 30 : 20, ...(datos.prototypeToken ?? {}) } });
  }
  de(tipo) { return this.items.filter(i => i.type === tipo).sort((a, b) => a.sort - b.sort); }
  get rol() { return this.items.find(i => i.type === "rol") ?? null; }
  get origen() { return this.items.find(i => i.type === "origen") ?? null; }
  get claveColor() { return this.rol?.system.clave || (this.type === "zord" ? this.system.color : "") || ""; }
  get colorRanger() { return COLORES[this.claveColor]?.c ?? ""; }
  get listaEstados() { return [...(this.statuses ?? [])]; }
  /** ¿Tiene ya a su nivel ese rasgo de clase? */
  tieneRasgo(clave) { return this.type === "ranger" && !!this.rol?.system.rasgos.some(r => r.clave === clave && r.nivel <= this.system.nivel); }
  efecto(k) { return this.system.ef?.[k] ?? 0; }

  /** Nivel, especialidad y ajustes de una habilidad, sea personaje, amenaza o máquina. */
  habilidad(h, especialidad = "") {
    if (this.type === "ranger") {
      const s = this.system.habilidades[h], e = HABILIDADES[h], ap = this.efecto(`aprendiz.${e}`) && !s.rangos;
      return { nivel: s.rangos || (ap ? 1 : 0), entrenada: s.rangos > 0 || !!ap, dado: this.efecto("dado.todo"), especial: !!especialidad && s.especialidades.includes(especialidad), escalon: s.escalon + this.efecto(`escalon.${h}`) + this.efecto(`escalon.${e}`) + this.efecto("escalon.todo"), ventaja: !!(this.efecto(`ventaja.${h}`) || this.efecto(`ventaja.${e}`) || this.efecto("ventaja.todo")), repetir: this.efecto(`repetir1.${e}`) ? 1 : 0, suerte: !!this.efecto("suerte"), fijo: 0 };
    }
    const s = this.system.habilidades.find(x => x.hab === h);
    return { nivel: s?.nivel ?? 0, entrenada: !!s, especial: !!s?.especial, dado: this.efecto("dado.todo"), escalon: this.efecto(`escalon.${h}`) + this.efecto("escalon.todo"), ventaja: !!(this.efecto(`ventaja.${h}`) || this.efecto("ventaja.todo")), repetir: 0, suerte: false, fijo: s?.fijo ?? 0 };
  }
  get piloto() { const u = this.system.conductor; return u ? fromUuidSync(u) : null; }

  /* ---------- Salud ---------- */
  async recibirDano(n, { tipo = "", foco = -1 } = {}) {
    const s = this.system;
    if (tipo && s.inmunidades?.includes(tipo)) { await nota(this, t("Dano.inmune"), t("Dano.inmuneTexto", { nombre: this.name, tipo: t(`Tipo.${tipo}`) })); return 0; }
    if (n <= 0) return 0;
    if (this.type === "megaforma") {
      const v = repartirDano(s.piezas, n, foco), piezas = s.toObject().piezas.map((p, i) => ({ ...p, salud: { ...p.salud, value: v[i] } }));
      await this.update({ "system.piezas": piezas });
      if (megaformaRota(piezas)) { await this.poner("derrotado", true); await nota(this, t("Mega.rota"), t("Mega.rotaTexto")); }
      return n;
    }
    if (this.type === "ranger" && s.aTodaCosta) { // Cada golpe quita 1 de poder (45, 63).
      const p = Math.max(0, s.poder.value - 1);
      await this.update({ "system.poder.value": p });
      if (!p) { await this.update({ "system.aTodaCosta": false, "system.morfado": false }); await this.poner("inconsciente", true); await this.poner("derrotado", true); }
      return n;
    }
    const tmp = this.type === "ranger" ? Math.min(s.salud.temporal, n) : 0, queda = Math.max(0, s.salud.value - (n - tmp));
    const antes = s.salud.value;
    if (this.statuses.has("dormido")) await this.poner("dormido", false);
    await this.update({ "system.salud.value": queda, ...(tmp ? { "system.salud.temporal": s.salud.temporal - tmp } : {}) });
    if (!queda && antes > 0) await this.#caer();
    return n;
  }
  /** Al llegar a 0: el Ranger transformado elige (173); los demás caen. */
  async #caer() {
    if (this.type === "ranger" && this.system.morfado) return tarjeta("chat-caida", { uuid: this.uuid, nombre: this.name, img: this.miniatura, color: this.colorRanger, costa: this.tieneRasgo("aTodaCosta") }, { actor: this });
    await this.poner("derrotado", true);
    if (this.type === "zord") { await this.poner("tumbado", true); await nota(this, t("Zord.reparar"), t("Zord.repararTexto")); }
    if (this.type === "vehiculo") return tarjeta("chat-caida", { uuid: this.uuid, nombre: this.name, img: this.miniatura, vehiculo: true }, { actor: this });
  }
  async curar(n) {
    const s = this.system;
    if (this.type === "megaforma") {
      const vivas = s.piezas.filter(p => p.salud.value > 0), cada = Math.max(1, Math.floor(n / Math.max(1, vivas.length)));
      await this.update({ "system.piezas": s.toObject().piezas.map(p => ({ ...p, salud: { ...p.salud, value: p.salud.value > 0 ? Math.min(p.salud.max, p.salud.value + cada) : 0 } })) }); return cada;
    }
    const v = Math.min(s.salud.max, s.salud.value + n), d = v - s.salud.value;
    if (d > 0) { await this.update({ "system.salud.value": v }); if (this.statuses.has("derrotado")) await this.poner("derrotado", false); }
    return d;
  }
  async poner(estado, active = true) {
    if (this.statuses.has(estado) !== active) await this.toggleStatusEffect(estado, { active });
    if (active && ["derrotado", "dormido", "inconsciente"].includes(estado) && !this.statuses.has("tumbado")) await this.toggleStatusEffect("tumbado", { active: true }); // (187)
  }

  /* ---------- Efectos breves ---------- */
  get temporales() { return this.getFlag(ID, "temporales") ?? []; }
  /** hasta: prueba, golpe, turno, asalto (con ronda) o escena. */
  async ponerTemporal(e) { await this.setFlag(ID, "temporales", [...this.temporales.filter(x => x.clave !== e.clave || x.nombre !== e.nombre), { id: foundry.utils.randomID(), valor: 1, ...e }]); }
  async quitarTemporales(fuera) { const l = this.temporales, q = l.filter(e => !fuera(e)); if (q.length !== l.length) await this.setFlag(ID, "temporales", q); }
  /** Una tirada gasta lo que valía solo para ella. */
  async consumir(claves) { await this.quitarTemporales(e => e.hasta === "prueba" && sirvePara(e.clave, claves)); }
  async _preUpdate(c, op, user) { if (foundry.utils.hasProperty(c, "system.salud.value")) op.prAntes = this.system.salud.value; return super._preUpdate(c, op, user); }
  _onUpdate(c, op, user) {
    super._onUpdate(c, op, user);
    const v = foundry.utils.getProperty(c, "system.salud.value"), d = v - op.prAntes;
    if (v === undefined || !d || !canvas?.ready) return;
    for (const k of this.getActiveTokens()) canvas.interface?.createScrollingText(k.center, signoTexto(d), { anchor: 1, direction: d < 0 ? 2 : 1, fontSize: 34, fill: d < 0 ? "#ff3b3b" : "#35e08a", stroke: 0x0a0a14, strokeThickness: 5 });
  }

  /* ---------- Transformación y recursos ---------- */
  async transformar(activo = !this.system.morfado, x = {}) {
    if (this.type !== "ranger" || this.system.morfado === activo) return;
    if (activo && !this.rol) return avisar("Aviso.sinRol");
    if (activo && this.statuses.has("inconsciente")) return avisar("Aviso.inconsciente");
    await this.update({ "system.morfado": activo, "system.aTodaCosta": false, ...(activo ? {} : { [`flags.${ID}.minuto`]: [] }) });
    await this.poner("transformado", activo);
    if (!activo) for (const i of this.items.filter(i => i.getFlag(ID, "hastaDestransformar"))) await i.delete();
    if (activo) await gastarAccion(this, "est");
    if (activo) await tarjeta("chat-morfar", { nombre: this.name, img: this.retrato, color: this.colorRanger, clave: this.claveColor, lema: x.lema || t("Morfar.lema"), dureza: this.system.defensa.toughness }, { actor: this });
  }
  async gastar(recurso, n) {
    if (!n) return true;
    if (recurso === "historia") return (await import("./util.mjs")).gastarHistoria(this, n);
    const r = this.system[recurso];
    if (!r || r.value < n) { avisar(recurso === "poder" ? "Aviso.sinPoder" : "Aviso.sinRecurso", { nombre: this.name }); return false; }
    await this.update({ [`system.${recurso}.value`]: r.value - n }); return true;
  }
  /** Usos de rasgos de clase: viven en marcas, clave → gastados. */
  usado(clave) { return this.getFlag(ID, `usos`)?.[clave] ?? ""; }
  async marcarUso(clave, limite) { await this.update({ [`flags.${ID}.usos.${clave}`]: limite }); }

  /** Seis horas de sueño (173, 188): salud, un punto de esencia y los recursos del día. */
  async descansar({ callado = false } = {}) {
    const s = this.system;
    if (this.type !== "ranger") { if (this.type !== "megaforma") await this.update({ "system.salud.value": s.salud.max }); await this.poner("derrotado", false); return; }
    const c = { "system.salud.value": s.salud.max, "system.salud.temporal": 0, "system.poder.value": Math.min(s.poder.max, s.poder.value + (this.rol?.system.regeneracion ?? 0)), "system.recurso.value": s.recurso.max, "system.teleportes": 3, "system.aTodaCosta": false };
    const e = Object.keys(ESENCIAS).find(k => s.esencias[k].perdida > 0);
    if (e) c[`system.esencias.${e}.perdida`] = s.esencias[e].perdida - 1;
    await this.update(c); await this.reponer(["dia", "escena"]);
    for (const k of ["derrotado", "inconsciente", "dormido"]) await this.poner(k, false);
    if (!callado) await nota(this, t("Descanso.titulo"), t("Descanso.texto", { poder: this.system.poder.value }));
  }
  /** Repone usos por escena, día o sesión. */
  async reponer(limites) {
    const u = this.getFlag(ID, "usos") ?? {}, fuera = Object.fromEntries(Object.entries(u).map(([k, l]) => [k, limites.includes(l) ? "" : l]));
    await this.update({ [`flags.${ID}.usos`]: fuera, ...(limites.includes("escena") ? { [`flags.${ID}.minuto`]: [], [`flags.${ID}.temporales`]: [] } : {}) });
    const cambios = [];
    for (const i of this.items) {
      if (i.system.uso?.usos?.max && limites.includes(i.system.uso.limite)) cambios.push({ _id: i.id, "system.uso.usos.value": i.system.uso.usos.max });
      else if (i.type === "rasgo" && i.system.usos.max && limites.includes("escena")) cambios.push({ _id: i.id, "system.usos.value": i.system.usos.max });
      else if (i.type === "arma" && limites.includes("escena") && i.system.modos.some(m => m.gastados)) cambios.push({ _id: i.id, "system.modos": i.system.toObject().modos.map(m => ({ ...m, gastados: 0 })) });
    }
    if (cambios.length) await this.updateEmbeddedDocuments("Item", cambios);
    if (this.type === "ranger" && limites.includes("escena") && this.system.salud.temporal) await this.update({ "system.salud.temporal": 0 });
  }
  async powerup(formula) { const r = await tirar(formula); await pedir("poder", { uuids: [this.uuid], n: r.total }); return r; }

  /** Añadir origen o clase sustituye al anterior. */
  async ponerUnico(datos) {
    const viejos = this.items.filter(i => i.type === datos.type).map(i => i.id);
    if (viejos.length) await this.deleteEmbeddedDocuments("Item", viejos);
    return this.createEmbeddedDocuments("Item", [datos]);
  }
  getRollData() { const s = this.system; return { ...Object.fromEntries(Object.keys(ESENCIAS).map(e => [e, s.esencias?.[e]?.actual ?? s[e] ?? 0])), ...s.defensa, nivel: s.nivel ?? s.nivelAmenaza ?? 0 }; }
}
const signoTexto = d => (d > 0 ? `+${d}` : `−${-d}`);

export class PRItem extends Item {
  static getDefaultArtwork(d) { return { img: icono(DIBUJO[d?.type] ?? "equipo") }; }
  async _preCreate(datos, op, user) {
    if (await super._preCreate(datos, op, user) === false) return false;
    if (this.actor && UNICOS.includes(this.type) && this.actor.items.some(i => i.type === this.type)) { avisar("Aviso.unico", { tipo: t(`Item.${this.type}`) }); return false; }
  }
}

export function miRanger() {
  const k = canvas?.tokens?.controlled?.find(k => k.actor?.isOwner)?.actor;
  return k ?? game.user.character ?? (game.user.isGM ? null : game.actors.find(a => a.type === "ranger" && a.isOwner)) ?? null;
}
export const objetivos = () => [...(game.user.targets ?? [])].filter(k => k.actor);
export const autoAjuste = ajuste;
