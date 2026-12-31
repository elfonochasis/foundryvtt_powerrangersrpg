/**
 * Ilustraciones del manual. El sistema no las reparte: quien dirige elige su propio PDF y su navegador saca de él las figuras,
 * con la transparencia que ya traen, y una ficha redonda de cada una. Se guardan en su carpeta de datos, para todos sus mundos.
 */
import { COLORES, ID, RUTA } from "./config.mjs";
import { avisar, boton, dialogo, t } from "./util.mjs";

const CARPETA = `${ID}-manual`, PAGINAS = 262, VERSION = 2;
/**
 * Aquí no hay imágenes, solo dónde están: página, zona [x, y, ancho, alto] y cara [x, y, radio], en fracciones de página.
 * El último valor es el lado hacia el que debe quedar el corte de la página: d, i o nada.
 */
const TODA = [0, 0, 1, 1];
const FIGURAS = {
  "rol-black": [32, TODA, [.686, .405, .13], "d"], "rol-blue": [37, TODA, [.24, .4, .13], "d"], "rol-green": [43, TODA, [.285, .41, .13], "d"], "rol-pink": [47, TODA, [.305, .39, .13], "d"], "rol-red": [51, TODA, [.306, .45, .13], "d"], "rol-yellow": [55, TODA, [.18, .515, .14], "d"], "rol-white": [60, TODA, [.711, .425, .12], "d"],
  "Tyrannosaurus": [142, TODA, [.78, .155, .17]], "Mastodon": [143, [.01, .36, .5, .64], [.28, .6, .2]], "Triceratops": [143, [.5, 0, .5, .62], [.74, .31, .17]], "Sabretooth Tiger": [144, [.01, .3, .47, .7], [.3, .49, .14]], "Pterodactyl": [144, [.48, 0, .52, .66], [.76, .31, .2]],
  "Dino Megazord": [145, [.01, .3, .48, .7], [.255, .48, .15]], "Dragonzord": [145, [.51, 0, .49, .62], [.73, .16, .15]], "White Tigerzord": [146, TODA, [.77, .45, .2]],
  "Chunky Chicken": [208, TODA, [.68, .29, .14], "i"], "Finster": [210, TODA, [.66, .29, .18], "i"], "Soldado de masilla": [211, TODA, [.28, .56, .12], "i"], "Soldado de masilla cambiante": [211, TODA, [.28, .56, .12], "i"], "Z-Putty": [212, TODA, [.69, .17, .13]], "Pineapple the Clown": [213, [0, 0, .315, 1], [.195, .485, .11], "i"], "Pineoctopus": [214, TODA, [.72, .28, .2], "i"],
  "Polluticorn": [216, TODA, [.625, .445, .15], "i"], "Rito Revolto": [217, TODA, [.21, .635, .17], "i"], "Slippery Shark": [218, TODA, [.704, .47, .14], "i"], "Snizzard": [220, TODA, [.657, .29, .16], "i"], "Spit Flower": [221, TODA, [.28, .57, .17], "i"], "Terror Toad": [223, TODA, [.25, .65, .18], "i"]
};
const base = n => n.replace(/ \((gigante|crecida)\)$/, "");
const slug = n => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const Archivos = () => foundry.applications.apps.FilePicker.implementation;
const ruta = (n, k = "figuras") => `${CARPETA}/${k}/${slug(n)}.webp`, hay = () => (game.settings.get(ID, "arte").version ?? 0) >= VERSION;
const lienzo = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const aBlob = (c, q) => new Promise(s => c.toBlob(s, "image/webp", q));

/** La capa de dibujo de la página, ya con su transparencia. */
async function capaDe(pdf, lib, n) {
  const p = await pdf.getPage(n), ops = await p.getOperatorList(), ids = new Set(ops.fnArray.flatMap((f, i) => (f === lib.OPS.paintImageXObject ? [ops.argsArray[i][0]] : []))); let mejor = null;
  for (const id of ids) {
    const im = await new Promise(z => (id.startsWith("g_") ? p.commonObjs : p.objs).get(id, z)); if (!im?.bitmap || im.height < im.width) continue;
    const c = lienzo(im.width, im.height), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im.bitmap, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let llenos = 0, total = 0; for (let i = 3; i < d.length; i += 64) { total++; if (d[i] > 40) llenos++; }
    const q = llenos / total; if (q > .03 && q < .97 && (!mejor || c.width * c.height * q > mejor.area)) mejor = { c, area: c.width * c.height * q };
  }
  p.cleanup(); return mejor?.c ?? null;
}
/** Recorta la zona, la ciñe a lo dibujado, difumina el corte de página y la voltea si queda del lado que no es. */
function figuraDe(capa, [x, y, w, h], lado) {
  const W = capa.width, H = capa.height, z = lienzo(w * W, h * H), g = z.getContext("2d", { willReadFrequently: true }); g.drawImage(capa, -x * W, -y * H);
  const d = g.getImageData(0, 0, z.width, z.height).data; let x0 = z.width, y0 = z.height, x1 = 0, y1 = 0;
  for (let j = 0; j < z.height; j += 2) for (let i = 0; i < z.width; i += 2) if (d[(j * z.width + i) * 4 + 3] > 60) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  const c = lienzo(x1 - x0 + 2, y1 - y0 + 2), k = c.getContext("2d"), izq = x0 < 6 && x < .05, der = x1 > z.width - 8 && x + w > .95, voltea = (lado === "d" && izq && !der) || (lado === "i" && der && !izq);
  if (voltea) { k.translate(c.width, 0); k.scale(-1, 1); }
  k.drawImage(z, -x0, -y0); k.setTransform(1, 0, 0, 1, 0, 0);
  if (!lado) { // Sin lado al que arrimarse, el corte se deshace.
    k.globalCompositeOperation = "destination-out"; const a = c.width * .16;
    for (const [si, de] of [[izq, 0], [der, c.width]]) if (si) { const r = k.createLinearGradient(de, 0, de ? de - a : a, 0); r.addColorStop(0, "#000"); r.addColorStop(1, "#0000"); k.fillStyle = r; k.fillRect(0, 0, c.width, c.height); }
  }
  return c;
}
/** Ficha redonda: la cara sobre el color de su bando, con aro. */
function fichaDe(capa, [cx, cy, r], nombre) {
  const n = 400, c = lienzo(n, n), k = c.getContext("2d"), rol = COLORES[nombre.replace("rol-", "")], esRol = nombre.startsWith("rol-"), W = capa.width, lado = 2 * r * W, [a, b] = esRol ? [rol.c, rol.o] : /^(Tyr|Mas|Tri|Sab|Pte|Din|Dra|White)/.test(nombre) ? ["#ff9a5a", "#35265e"] : ["#6a1fb0", "#12071f"];
  const f = k.createRadialGradient(n / 2, n * .4, 10, n / 2, n / 2, n / 2); f.addColorStop(0, a); f.addColorStop(1, b);
  k.save(); k.beginPath(); k.arc(n / 2, n / 2, n / 2 - 8, 0, 7); k.clip(); k.fillStyle = f; k.fillRect(0, 0, n, n); k.imageSmoothingQuality = "high";
  k.drawImage(capa, cx * W - lado / 2, cy * capa.height - lado / 2, lado, lado, 0, 0, n, n); k.restore();
  for (const [ancho, color, radio] of [[16, "#0c1020", n / 2 - 9], [8, esRol ? a : /^#ff/.test(a) ? "#fff" : "#9be22b", n / 2 - 9]]) { k.lineWidth = ancho; k.strokeStyle = color; k.beginPath(); k.arc(n / 2, n / 2, radio, 0, 7); k.stroke(); }
  return c;
}
/** alHallar(nombre, figura, ficha, avance). Devuelve cuántas salieron, o null si no es el manual. */
export async function extraer(archivo, alHallar) {
  const lib = await import("../lib/pdfjs/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("../lib/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
  const url = URL.createObjectURL(archivo), tarea = lib.getDocument({ url, verbosity: 0 });
  try {
    const pdf = await tarea.promise; if (pdf.numPages !== PAGINAS) return null;
    const l = Object.entries(FIGURAS).sort((a, b) => a[1][0] - b[1][0]); let n = 0, vistos = 0, ultima = 0, capa = null;
    for (const [nombre, [pag, zona, cara, lado]] of l) {
      if (pag !== ultima) { capa = await capaDe(pdf, lib, pag); ultima = pag; } vistos++;
      if (!capa) { console.warn(`${ID} | sin figura en la página ${pag}: ${nombre}`); continue; }
      const [a, b] = await Promise.all([aBlob(figuraDe(capa, zona, lado), .88), aBlob(fichaDe(capa, cara, nombre), .88)]), archivoDe = x => new File([x], `${slug(nombre)}.webp`, { type: "image/webp" });
      await alHallar(nombre, archivoDe(a), archivoDe(b), vistos / l.length); n++;
    }
    return n;
  } finally { await tarea.destroy(); URL.revokeObjectURL(url); }
}
/** Solo se cambia lo que seguía con un icono del sistema o con un recorte de la versión anterior. */
const nuestra = img => !img || img.startsWith(`${RUTA}/assets/`) || new RegExp(`^${CARPETA}/[^/]+$`).test(img);
function cambiosDe(a) {
  const img = a._source?.img ?? a.img; if (!hay() || !nuestra(img)) return null;
  const n = a.type === "ranger" ? `rol-${a.rol?.system?.clave ?? ""}` : base(a.name); if (!(n in FIGURAS)) return null;
  const token = a._source?.prototypeToken?.texture?.src ?? ""; return { img: ruta(n), ...(nuestra(token) ? { "prototypeToken.texture.src": ruta(n, "fichas") } : {}) };
}
export function alImportarActor(a) { const c = cambiosDe(a); if (c) a.updateSource(c); }
export function aplicarArte() {
  if (!hay()) return;
  for (const p of ["amenazas", "zords"]) for (const e of game.packs.get(`${ID}.${p}`)?.index ?? []) if (nuestra(e.img) && base(e.name) in FIGURAS) e.img = ruta(base(e.name));
}
/** Retrato y ficha del espectro para un Ranger que aún no tiene los suyos. */
export const retratoDeRol = clave => (hay() && `rol-${clave}` in FIGURAS ? { img: ruta(`rol-${clave}`), "prototypeToken.texture.src": ruta(`rol-${clave}`, "fichas") } : null);
export const esNuestra = nuestra;
export async function buscarArte() {
  if (game.user !== game.users.activeGM || hay()) return;
  const b = await Archivos().browse("data", `${CARPETA}/fichas`).catch(() => null);
  if (b?.files.some(f => f.endsWith("/rol-red.webp"))) return game.settings.set(ID, "arte", { version: VERSION });
  if (game.settings.get(ID, "arte").listo) ui.notifications.info(t("Arte.renovar"), { permanent: true });
}
export async function importarArte() {
  const archivo = await dialogo(t("Arte.menu"), `<p>${t("Arte.texto", { n: PAGINAS })}</p><label class="pr-campo"><span>${t("Arte.archivo")}</span><input type="file" name="pdf" accept="application/pdf"></label>`, [boton("ok", "Arte.boton", "fa-scissors", f => f.elements.pdf.files[0] ?? null, { default: true })], { icon: "fa-solid fa-image" });
  if (!(archivo instanceof File)) return;
  for (const c of [CARPETA, `${CARPETA}/figuras`, `${CARPETA}/fichas`]) await Archivos().createDirectory("data", c).catch(() => { /* ya existe */ });
  const aviso = ui.notifications.info(t("Arte.abriendo"), { progress: true }), sube = async (k, f) => { if (!(await Archivos().upload("data", `${CARPETA}/${k}`, f, {}, { notify: false }))?.path) throw new Error(t("Arte.error", { nombre: f.name })); };
  try {
    const n = await extraer(archivo, async (nombre, fig, fic, pct) => { await sube("figuras", fig); await sube("fichas", fic); aviso.update({ pct, message: nombre }); });
    if (n === null) return avisar("Arte.noEs", { nombre: archivo.name, n: PAGINAS });
    await game.settings.set(ID, "arte", { version: VERSION }); aplicarArte();
    for (const a of game.actors) { const c = cambiosDe(a); if (c) await a.update(c); }
    for (const s of game.scenes) { const c = s.tokens.filter(k => k.actor && nuestra(k.texture.src)).map(k => ({ _id: k.id, "texture.src": k.actor.prototypeToken.texture.src })).filter(k => !nuestra(k["texture.src"])); if (c.length) await s.updateEmbeddedDocuments("Token", c); }
    ui.notifications.info(t("Arte.listo", { n }));
  } catch (e) { console.error(`${ID} |`, e); ui.notifications.error(e.message); } finally { ui.notifications.remove?.(aviso); }
}
export class MenuArte extends foundry.applications.api.ApplicationV2 { async render() { importarArte(); return this; } }
