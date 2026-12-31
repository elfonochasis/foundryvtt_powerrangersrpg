import { ESTADOS, ID, RUTA, icono } from "./module/config.mjs";
import { configurarEstados } from "./module/compat.mjs";
import { ACTORES, ITEMS } from "./module/datos.mjs";
import { PRActor, PRItem, miRanger } from "./module/documentos.mjs";
import { PRCombat, PRCombatant, alCambiarTurno, alTerminar } from "./module/combate.mjs";
import { atender, avisar, t } from "./module/util.mjs";
import { atacar, prepararMensaje, probar } from "./module/tiradas.mjs";
import { usarItem } from "./module/usos.mjs";
import { HojaAmenaza, HojaMaquina, HojaObjeto, HojaRanger } from "./module/hojas.mjs";
import { abrirPanel, refrescar } from "./module/panel.mjs";
import { crear } from "./module/creacion.mjs";
import { combinar } from "./module/maquinas.mjs";
import { MenuArte, alImportarActor, aplicarArte, buscarArte } from "./module/arte.mjs";
import { repararMundo } from "./module/arreglo.mjs";
import { registrarSoporte } from "./module/soporte.mjs";

registrarSoporte({ id: ID, tipo: "system", titulo: "Power Rangers RPG", repo: "https://github.com/elfonochasis/foundryvtt_powerrangersrpg" });

Hooks.once("init", () => {
  game.powerrangers = {
    probar: (h, o) => probar(miRanger(), h, o), atacar, panel: abrirPanel, crear, combinar, transformar: () => miRanger()?.transformar?.(),
    usar: async uuid => { const i = await fromUuid(uuid); return i ? usarItem(i, globalThis.event ?? {}) : avisar("Aviso.sinRanger"); }, tirar: async (uuid, h) => probar(await fromUuid(uuid), h, { rapido: !!globalThis.event?.shiftKey })
  };
  Object.assign(CONFIG.Actor, { documentClass: PRActor }); Object.assign(CONFIG.Item, { documentClass: PRItem });
  CONFIG.Combat.documentClass = PRCombat; CONFIG.Combatant.documentClass = PRCombatant;
  Object.assign(CONFIG.Actor.dataModels, ACTORES); Object.assign(CONFIG.Item.dataModels, ITEMS);
  CONFIG.Actor.trackableAttributes = { ranger: { bar: ["salud", "poder"], value: ["nivel"] }, amenaza: { bar: ["salud"], value: ["nivelAmenaza"] }, vehiculo: { bar: ["salud"], value: [] }, zord: { bar: ["salud"], value: [] }, megaforma: { bar: ["salud"], value: [] } };
  CONFIG.queries[`${ID}.orden`] = atender;
  configurarEstados(Object.keys(ESTADOS).map(id => ({ id, name: `PR.Estado.${id}`, img: icono(`estado-${id}`) })));
  Object.assign(CONFIG.specialStatusEffects, { DEFEATED: "derrotado", BLIND: "cegado", INVISIBLE: "invisible" });

  const { DocumentSheetConfig } = foundry.applications.apps, hoja = (doc, C, types, label) => DocumentSheetConfig.registerSheet(doc, ID, C, { types, makeDefault: true, label });
  hoja(Actor, HojaRanger, ["ranger"], "TYPES.Actor.ranger"); hoja(Actor, HojaAmenaza, ["amenaza"], "TYPES.Actor.amenaza"); hoja(Actor, HojaMaquina, ["vehiculo", "zord", "megaforma"], "TYPES.Actor.zord"); hoja(Item, HojaObjeto, Object.keys(ITEMS), "DOCUMENT.Item");

  const ajuste = (k, o) => game.settings.register(ID, k, { scope: "world", config: true, name: `PR.Ajuste.${k}`, hint: `PR.Ajuste.${k}Pista`, type: Boolean, default: true, ...o });
  game.settings.register(ID, "historia", { scope: "world", config: false, type: Object, default: { equipo: 0, dj: 0 }, onChange: refrescar });
  game.settings.register(ID, "arte", { scope: "world", config: false, type: Object, default: {}, onChange: aplicarArte });
  game.settings.register(ID, "reparado", { scope: "world", config: false, type: Boolean, default: false });
  ajuste("exigirMorfado"); ajuste("historiaAuto"); ajuste("accionesAuto"); ajuste("avisoTurno", { scope: "client" });
  game.settings.registerMenu(ID, "menuArte", { name: "PR.Arte.menu", label: "PR.Arte.boton", hint: "PR.Arte.pista", icon: "fa-solid fa-image", type: MenuArte, restricted: true });
  game.keybindings.register(ID, "hoja", { name: "PR.Tecla.hoja", editable: [{ key: "KeyR", modifiers: ["Shift"] }], onDown: () => { miRanger()?.sheet.render({ force: true }); return true; } });
  game.keybindings.register(ID, "transformar", { name: "PR.Tecla.transformar", editable: [{ key: "KeyT", modifiers: ["Shift", "Alt"] }], onDown: () => { miRanger()?.transformar?.(); return true; } });
  game.keybindings.register(ID, "panel", { name: "PR.Tecla.panel", editable: [{ key: "KeyM", modifiers: ["Shift"] }], restricted: true, onDown: () => { abrirPanel(); return true; } });

  Handlebars.registerHelper({ prT: (k, o) => t(k, Object.keys(o.hash).length ? o.hash : undefined), prMas: n => Number(n) + 1, prPlantilla: n => `${RUTA}/templates/${n}.hbs`, prLista: (...a) => a.slice(0, -1), prJunta: (...a) => a.slice(0, -1).join("") });
  return foundry.applications.handlebars.loadTemplates(["parte-armas", "parte-estados"].map(p => `${RUTA}/templates/${p}.hbs`));
});
Hooks.once("ready", async () => { await buscarArte(); aplicarArte(); await repararMundo(); });
Hooks.on("renderChatMessageHTML", prepararMensaje);
Hooks.on("preCreateActor", alImportarActor);
Hooks.on("combatTurnChange", alCambiarTurno);
Hooks.on("deleteCombat", alTerminar);
for (const h of ["updateActor", "createActor", "deleteActor"]) Hooks.on(h, a => { if (a.type === "ranger") refrescar(); });

Hooks.on("hotbarDrop", (_b, d, hueco) => {
  const crea = async (name, img, command) => { const m = game.macros.find(m => m.command === command && m.isOwner) ?? await Macro.implementation.create({ name, img, type: "script", command }); await game.user.assignHotbarMacro(m, hueco); };
  if (d.type === "PRPrueba") { crea(d.nombre, icono("tabla"), `game.powerrangers.tirar("${d.uuid}", "${d.hab}");`); return false; }
  if (d.type === "Item") { const i = fromUuidSync(d.uuid); if (i?.actor) { crea(i.name, i.img, `game.powerrangers.usar("${d.uuid}");`); return false; } }
});
Hooks.on("getSceneControlButtons", c => {
  const h = c.tokens?.tools; if (!h || !game.user.isGM) return;
  h.prPanel = { name: "prPanel", title: "PR.Panel.titulo", icon: "fa-solid fa-tower-broadcast", order: 90, button: true, visible: true, onChange: () => abrirPanel() };
});
