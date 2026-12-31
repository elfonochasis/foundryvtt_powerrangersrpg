// Pinta las plantillas reales con los compendios y guarda docs/capturas/. Uso: node tools/capturas.mjs [carpeta]
// Con AUDITAR=1 no guarda nada: pinta todo lo que hay en los compendios, a dos anchos y también en edición, y busca texto cortado, montado o con poco contraste.
// Rutas por variable de entorno: PLAYWRIGHT (package.json con playwright-core), CHROMIUM, FA (Font Awesome), SOLO (nombres).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { cargar, esperar, leerPack, pintar, simulador as sim } from "../tests/simulador.mjs";
const raiz = path.resolve(new URL("..", import.meta.url).pathname), salida = path.resolve(process.argv[2] ?? `${raiz}/docs/capturas`); fs.mkdirSync(salida, { recursive: true });
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("playwright-core"), B = await cargar(), ID = "powerrangersrpg";
const nuevo = (p, n) => { const { _id, ...d } = structuredClone(leerPack(p).find(x => x.name === n)); return new CONFIG.Actor.documentClass(d); }, ultimo = () => game.messages.contents.at(-1);
const ficha = a => ({ actor: a, name: a.name, center: { x: 0, y: 0 }, document: { uuid: a.uuid, texture: { src: a.img } } });
await game.settings.set(ID, "historia", { equipo: 4, dj: 3 });
const nadia = nuevo("rangers", "Nadia Ferreiro"), tomas = nuevo("rangers", "Tomás Uribe"), iria = nuevo("rangers", "Iria Montenegro"), rex = nuevo("zords", "Tyrannosaurus"), mega = nuevo("zords", "Dino Megazord"), pin = nuevo("amenazas", "Pineoctopus (gigante)"), masilla = nuevo("amenazas", "Soldado de masilla"), jeep = nuevo("vehiculos", "Jeep tormenta");
for (const a of [nadia, tomas, iria]) a.dueno = { id: "x" };
await nadia.createEmbeddedDocuments("Item", ["Botiquín", "Tableta"].map(n => structuredClone(leerPack("equipo").find(i => i.name === n)))); await nadia.update({ "system.zord": rex.uuid, "system.nivel": 6, "system.poder.value": 3, "system.idiomas": "gallego, castellano" });
await nadia.createEmbeddedDocuments("Item", [structuredClone(leerPack("poderes").find(i => i.name === "Regeneración rápida")), structuredClone(leerPack("dotes").find(i => i.name === "Siempre alerta"))]); await rex.update({ "system.conductor": nadia.uuid });
if (process.env.ARTE) for (const [a, n] of [[nadia, "rol-red"], [tomas, "rol-blue"], [iria, "rol-yellow"], [rex, "tyrannosaurus"], [mega, "dino-megazord"], [pin, "pineoctopus"]]) await a.update({ img: `powerrangersrpg-manual/figuras/${n}.webp` }); // Solo para mirar en local: el arte no se publica.
const civil = nuevo("rangers", "Iria Montenegro"); await nadia.transformar(); const T = [ultimo()]; await tomas.transformar();
game.combat = { round: 2, combatants: Object.assign([{ actor: nadia, initiative: 14 }], {}) }; await nadia.setFlag(ID, "gastadas", { mov: 1, est: 0, lib: 0 });
game.user.targets = [ficha(masilla), ficha(nuevo("amenazas", "Z-Putty"))]; sim.dados.push(14, 8, 4, 3, 1); await B.atacar(nadia, nadia.items.find(i => i.name === "Espada de poder"), 0, { rapido: true }); T.push(ultimo());
sim.dados.push(1, 3, 4, 1); await B.probar(tomas, "technology", { dif: 15, especialidad: "Ordenadores", rapido: true, motivo: "Entrar en el servidor antes de que salte la alarma" }); T.push(ultimo());
await nadia.recibirDano(20); T.push(ultimo()); await nadia.update({ "system.salud.value": 3 }); await tomas.poner("impedido", true); await pin.update({ "system.salud.value": 9 });
await B.usarRasgo(tomas, "manoAmiga"); T.push(ultimo()); await B.pedirReaccion({ titulo: "Caída", texto: "Caída de 30 pies. Atletismo o Acrobacias para rodar y sufrir la mitad.", victimas: [{ actor: tomas, n: 6 }, { actor: masilla, n: 6 }], dif: null, habs: ["athletics", "acrobatics"], modo: "caida", estado: "tumbado", siempre: true, tipo: "blunt", pagina: 183 }); sim.dados.push(15, 1); await B.pedir("reaccionar", { id: ultimo().id, i: 1, hab: "athletics" }); T.push(ultimo());
await nadia.ponerTemporal({ nombre: "Corazón del equipo ↑2", clave: "escalon.todo", valor: 2, hasta: "prueba" }); await nadia.poner("tumbado", true); await esperar();
const nucleo = `*{box-sizing:border-box} body{margin:0;background:#2a3140;font:14px Signika,sans-serif;color:#eee} button{display:flex;align-items:center;justify-content:center;gap:4px;height:32px;width:100%;padding:0 8px;background:#333;color:#eee;border:1px solid #777;border-radius:4px} input,select{height:32px;width:100%;background:rgba(0,0,0,.2);color:#eee;border:1px solid #777;border-radius:4px} input[type=checkbox],input[type=radio]{width:18px;height:18px} h1,h2,h3{margin:0 0 .5rem;border-bottom:1px solid #999} ul,ol{margin:.5em 0;padding-left:20px} p{margin:.5em 0} img{border:1px solid #000;max-width:100%} fieldset{border:1px solid #999} label{display:block} table{width:100%;background:#0003}
.application{display:flex;flex-direction:column;position:relative;border-radius:6px;overflow:hidden} .window-header{display:flex;align-items:center;height:36px;padding:0 10px;flex:none} .window-content{flex:1;display:flex;flex-direction:column;padding:16px;min-height:0} .chat{display:grid;grid-template-columns:minmax(0,1fr);flex:none;gap:10px;align-content:start} .chat-message{padding:8px;border:2px solid #888;background:#eee;color:#222} prose-mirror{display:block}`;
const pagina = c => `<!DOCTYPE html><meta charset="utf-8"><base href="/"><style>@layer core{${nucleo}}</style><link rel="stylesheet" href="/fa/css/all.min.css"><style>@import url("/systems/${ID}/styles/${ID}.css") layer(system);</style><body>${c}`;
const ventana = (cl, tit, w, h, c) => `<form class="application ${ID} ${cl}" style="width:${w}px;${h ? `height:${h}px` : ""}"><header class="window-header"><span>${tit}</span></header><section class="window-content"><div data-application-part="cuerpo">${c}</div></section></form>`;
const hoja = async (C, a, t, w, h, op = {}, cl = "") => { const x = Object.assign(new C(a), op); return ventana(`pr-hoja pr-actor ${cl}`, a.name, w, h, pintar(`templates/${t}.hbs`, await x._prepareContext({}))); };
const obj = async (p, n, w, h) => { const i = new CONFIG.Item.documentClass(structuredClone(leerPack(p).find(x => x.name === n))); return ventana("pr-hoja pr-objeto", n, w, h, pintar("templates/objeto.hbs", await new B.HojaObjeto(i)._prepareContext({}))); };
const chat = l => `<div class="chat" style="width:290px">${l.map(m => `<li class="chat-message pr-mensaje" style="list-style:none"><header style="display:flex;justify-content:space-between;margin-bottom:6px"><b>${m._source.speaker?.alias ?? ""}</b><time>ahora</time></header><div class="message-content">${m.content}</div></li>`).join("")}</div>`;
const dlg = async (f, w) => { sim.respuestas.push(null); await f(); const o = sim.ultimoDialogo; return `<div class="application ${ID} pr-dialogo" style="width:${w}px"><header class="window-header">${o.window.title}</header><section class="window-content"><div class="dialog-content">${o.content}</div><footer class="form-footer">${o.buttons.map(b => `<button type="button" class="${b.default ? "default" : ""}"><i class="${b.icon}"></i>${b.label}</button>`).join("")}</footer></section></div>`; };
const nada = new CONFIG.Actor.documentClass({ name: "Recluta nuevo", type: "ranger" }), cr = new B.Creacion({ actor: nada }); await cr._prepareContext(); const q = (l, n) => cr.docs[l].find(x => x.name === n).id;
Object.assign(cr.e, { concepto: "Repartidora en bici que conoce cada callejón", origen: q("origenes", "Curioso"), mejora: "social", rol: q("roles", "Espectro rosa"), influencias: [q("influencias", "Nómada"), q("influencias", "Artista")] });
const largo = nuevo("amenazas", "Soldado de masilla cambiante"), fila = (...x) => `<div style="display:flex;gap:18px;padding:18px;align-items:flex-start">${x.join("")}</div>`, panel = ventana("pr-ventana pr-panel", "Sala de mando", 640, 860, pintar("templates/panel.hbs", await new B.Panel()._prepareContext()));
const blanca = nuevo("rangers", "Iria Montenegro"); await blanca.ponerUnico(structuredClone(leerPack("espectro").find(r => r.name.includes("blanco")))); await blanca.transformar(true);
const E = {
  hoja: [await hoja(B.HojaRanger, nadia, "ranger", 900, 3000), 900, 3000], civil: [await hoja(B.HojaRanger, civil, "ranger", 900, 940), 900, 940], editar: [await hoja(B.HojaRanger, nadia, "ranger", 900, 1900, { editando: true }), 900, 1900], estrecha: [await hoja(B.HojaRanger, nadia, "ranger", 560, 1900), 560, 1900], nueva: [await hoja(B.HojaRanger, nada, "ranger", 900, 900), 900, 900], blanca: [await hoja(B.HojaRanger, blanca, "ranger", 900, 940), 900, 940],
  amenaza: [await hoja(B.HojaAmenaza, pin, "amenaza", 760, 1250), 760, 1250], amenaza2: [await hoja(B.HojaAmenaza, largo, "amenaza", 560, 1100, { editando: true }), 560, 1100],
  zord: [fila(await hoja(B.HojaMaquina, rex, "maquina", 740, 1040), await hoja(B.HojaMaquina, mega, "maquina", 740, 1040)), 1534, 1076], vehiculo: [await hoja(B.HojaMaquina, jeep, "maquina", 780, 1150, { editando: true }), 780, 1150],
  creacion: [ventana("pr-ventana pr-creacion", "Nuevo recluta", 860, 1900, pintar("templates/creacion.hbs", await cr._prepareContext())), 860, 1900], panel: [fila(panel, await hoja(B.HojaAmenaza, pin, "amenaza", 700, 860)), 1394, 896],
  objetos: [fila(await obj("equipo", "Espada de poder", 600, 900), await obj("espectro", "Espectro azul", 640, 900), await obj("influencias", "Artista marcial", 520, 900)), 1832, 936], chat: [fila(chat([T[0], T[3]]), chat([T[1], T[4]]), chat([T[2], T[5]])), 972, 10],
  dialogos: [fila(await dlg(() => B.probar(iria, "persuasion"), 460), await dlg(() => B.atacar(nadia, nadia.items.find(i => i.name === "Espada de poder"), 1), 520), await dlg(() => B.crearZord(nadia), 560)), 1612, 10]
};
E.portada = [fila(await hoja(B.HojaRanger, nadia, "ranger", 900, 940), chat([T[0], T[1]])), 1254, 976];
/** Todo lo publicado, con sus nombres y textos reales. */
async function todo() {
  const r = {}, clase = { ranger: B.HojaRanger, amenaza: B.HojaAmenaza }, W = process.env.AUDITAR === "2" ? [640] : [900, 560];
  for (const p of ["rangers", "amenazas", "zords", "vehiculos"]) for (const d of leerPack(p)) for (const w of W) for (const editando of [false, true]) {
    if (editando && w === 900 && p === "zords") continue; const a = nuevo(p, d.name); if (a.type === "ranger") await a.transformar(d.name.length % 2 === 0); for (const e of ["agarrado", "impedido"]) await a.poner(e, true); await a.ponerTemporal({ nombre: "Corazón del equipo", clave: "escalon.todo", valor: 1, hasta: "prueba" });
    r[`${p}/${d.name}/${w}${editando ? "/edita" : ""}`] = [await hoja(clase[a.type] ?? B.HojaMaquina, a, a.type === "ranger" ? "ranger" : a.type === "amenaza" ? "amenaza" : "maquina", w, 0, { editando }), w, 400];
  }
  for (const rol of leerPack("espectro")) { const a = nuevo("rangers", "Iria Montenegro"); await a.ponerUnico(structuredClone(rol)); for (const x of ["poderes", "dotes"]) await a.createEmbeddedDocuments("Item", leerPack(x).filter(i => !i._key.startsWith("!folders")).slice(0, 30).map(i => structuredClone(i))); await a.update({ "system.nivel": 20 }); await a.transformar(); r[`color/${rol.name}`] = [await hoja(B.HojaRanger, a, "ranger", 900, 0), 900, 400]; await a.transformar(); r[`color/${rol.name}/civil`] = [await hoja(B.HojaRanger, a, "ranger", 620, 0), 620, 400]; }
  for (const p of ["origenes", "espectro", "influencias", "dotes", "poderes", "equipo", "mejoras", "rasgosZord"]) for (const d of leerPack(p).filter(d => !d._key.startsWith("!folders"))) r[`${p}/${d.name}`] = [await obj(p, d.name, 560, 0), 560, 400];
  return r;
}
if (process.env.AUDITAR) { const x = await todo(); for (const k of ["creacion", "panel", "chat", "dialogos"]) x[k] = [E[k][0].replace(/;?height:\d+px/g, ""), E[k][1], 400]; for (const k in E) delete E[k]; Object.assign(E, x); }
const MIME = { ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".mjs": "text/javascript" };
const srv = http.createServer((r, s) => { const u = decodeURIComponent(r.url.split("?")[0]); if (u.startsWith("/v/")) { s.setHeader("content-type", "text/html"); return s.end(pagina(E[u.slice(3)][0])); } const f = u.startsWith("/powerrangersrpg-manual/") ? path.join(process.env.ARTE ?? "/nada", u.slice(24)) : u.startsWith("/fa/") ? path.join(process.env.FA ?? "/nada", u.slice(4)) : path.join(raiz, u.replace(`/systems/${ID}/`, "/")); if (!fs.existsSync(f)) { s.statusCode = 404; if (!u.startsWith("/fa/") && !u.includes("favicon")) console.log("404", u); return s.end(); } s.setHeader("content-type", MIME[path.extname(f)] ?? "application/octet-stream"); s.end(fs.readFileSync(f)); }).listen(0);
const nav = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--no-sandbox"] }), p = await nav.newPage({ deviceScaleFactor: Number(process.env.ESCALA ?? 1.4) }), solo = process.env.SOLO?.split(",");
const lupa = await nav.newPage(); let avisos = 0; const vistos = new Map();
async function auditar(nombre, width) {
  const alto = await p.evaluate(() => document.documentElement.scrollHeight); await p.setViewportSize({ width, height: Math.min(alto, 16000) });
  await p.addStyleTag({ content: ".pr-rotulo, .morfar h3 { transform: none !important }" });
  const l = await p.evaluate(() => {
    const r = [], opaco = e => { let o = 1; for (; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; }, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const pon = (e, q, t) => { const s = getComputedStyle(e); if (!q.width || s.visibility === "hidden") return; const punto = x => document.elementsFromPoint(x, q.top + q.height / 2).includes(e); r.push({ t: t.slice(0, 40), c: e.className || e.parentElement?.className || e.tagName, x: q.left, y: q.top, w: q.width, h: q.height, color: s.color, op: opaco(e), size: parseFloat(s.fontSize), peso: Number(s.fontWeight), trazo: parseFloat(s.webkitTextStrokeWidth) > 2, off: !!e.closest("[disabled]"), corta: !punto(q.left + 2) || !punto(q.right - 3), giro: !!e.closest(".pr-rotulo, .morfar") }); };
    for (let n; (n = w.nextNode());) { const t = n.data.trim(), e = n.parentElement; if (!t || !e.offsetParent || ["STYLE", "OPTION", "SCRIPT"].includes(e.tagName)) continue; const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) pon(e, q, t); }
    for (const e of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]), select")) if (e.offsetParent) { const v = e.tagName === "SELECT" ? e.selectedOptions[0]?.text ?? "" : e.value; const q = e.getBoundingClientRect(); if (v) { pon(e, { left: q.left + 6, right: q.right - 6, top: q.top + 4, width: q.width - 12, height: q.height - 8 }, v); r.at(-1).corta = e.scrollWidth > e.clientWidth + 2; } }
    return r;
  });
  const di = (q, x) => { const k = `${q} ${x.c} ${Math.round((x.k ?? 0) * 10)}`; vistos.set(k, (vistos.get(k) ?? 0) + 1); if (vistos.get(k) <= 2) console.log(`${nombre}: ${q}${x.k ? ` ${x.k.toFixed(1)}` : ""} · ${x.c} · «${x.t}»`); avisos++; };
  for (const x of l) if (x.corta) di("cortado", x);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.giro || b.giro) continue; const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (dx > 3 && dy > Math.min(a.h, b.h) * .5 && Math.max(a.size, b.size) < 30) di("montado", { ...a, t: `${a.t} / ${b.t}` }); }
  await p.addStyleTag({ content: "*, *::before, *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; -webkit-text-stroke-color: transparent !important; text-shadow: none !important }" });
  const png = (await p.screenshot({ type: "png" })).toString("base64");
  const malos = await lupa.evaluate(async ({ png, l, esc }) => {
    const im = new Image(); im.src = `data:image/png;base64,${png}`; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const lin = v => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), L = (r, gg, b) => .2126 * lin(r) + .7152 * lin(gg) + .0722 * lin(b), sal = [];
    for (const x of l) { if (x.off || x.trazo) continue; const m = x.color.match(/[\d.]+/g).map(Number), a = (m[3] ?? 1) * x.op, d = g.getImageData(Math.max(0, x.x * esc), Math.max(0, x.y * esc), Math.max(1, x.w * esc), Math.max(1, x.h * esc)).data, k = []; if (x.color.startsWith("color(")) { m[0] *= 255; m[1] *= 255; m[2] *= 255; }
      for (let i = 0; i < d.length; i += 4 * 13) { const F = L(...[0, 1, 2].map(q => m[q] * a + d[i + q] * (1 - a))), H = L(d[i], d[i + 1], d[i + 2]); k.push((Math.max(F, H) + .05) / (Math.min(F, H) + .05)); }
      k.sort((p, q) => p - q); const v = k[Math.floor(k.length * .12)]; if (v < (x.size >= 24 || (x.size >= 18.6 && x.peso >= 700) ? 3 : 4.5)) sal.push({ ...x, k: v }); }
    return sal;
  }, { png, l, esc: Number(process.env.ESCALA ?? 1.4) });
  for (const x of malos) di("contraste", x);
}
for (const [n, [, width, height]] of Object.entries(E)) {
  if (solo && !solo.includes(n)) continue;
  await p.setViewportSize({ width, height }); await p.goto(`http://127.0.0.1:${srv.address().port}/v/${encodeURIComponent(n)}`); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(async id => { const { encoger, encogerCampo, integrar } = await import(`/systems/${id}/module/imagen.mjs`); for (const n of document.querySelectorAll(".pr-nombre")) encoger(n); for (const n of document.querySelectorAll(".pr-nombre-campo")) encogerCampo(n); for (const f of document.querySelectorAll(".pr-figura")) await integrar(f); for (const g of document.querySelectorAll(".pr-botones")) if (!g.children.length) g.remove(); }, ID); await p.waitForTimeout(400);
  if (process.env.AUDITAR) { await auditar(n, width); continue; }
  const mal = await p.evaluate(() => [...document.querySelectorAll("button,span,h1,h2,h3,h4,b,p,input,select,li,strong,em,dd,dt,td")].filter(e => e.offsetParent && !e.closest(".pr-escalera") && getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 2).map(e => `${e.className || e.tagName}: ${(e.value ?? e.textContent).trim().slice(0, 40)}`));
  if (mal.length) console.log(n, "cortado →", [...new Set(mal)].slice(0, 10));
  const chico = await p.evaluate(() => [...document.querySelectorAll("*")].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11).map(e => e.textContent.trim().slice(0, 20))); if (chico.length) console.log(n, "letra < 11 px →", chico.slice(0, 5));
  await p.screenshot({ path: `${salida}/${n}.jpg`, type: "jpeg", quality: 84, fullPage: ["chat", "dialogos"].includes(n) });
}
await nav.close(); srv.close(); if (process.env.AUDITAR) console.log([...vistos].sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, n]) => `${n} × ${k}`).join("\n"));
console.log(process.env.AUDITAR ? `${Object.keys(E).length} ventanas, ${avisos} avisos` : `Capturas en ${salida}`); process.exit(0);
