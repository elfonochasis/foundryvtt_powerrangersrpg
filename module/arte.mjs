/**
 * Ilustraciones del manual. El sistema no las reparte: quien dirige elige su propio PDF, se recortan en su navegador
 * y se guardan en su carpeta de datos, compartida por todos sus mundos.
 */
import { ID, RUTA } from "./config.mjs";
import { avisar, boton, dialogo, t } from "./util.mjs";

const CARPETA = `${ID}-manual`, PAGINAS = 262;
/** Aquí no hay imágenes, solo dónde están: página del PDF y recorte [x, y, ancho, alto] en fracciones de página. */
const RECORTES = {
  "rol-black": [32, .45, .3, .55, .5], "rol-blue": [37, 0, .28, .55, .5], "rol-green": [43, .02, .3, .54, .5], "rol-pink": [47, 0, .31, .56, .5], "rol-red": [51, .02, .32, .53, .5], "rol-yellow": [55, 0, .4, .6, .5], "rol-white": [60, .42, .3, .56, .5],
  "Tyrannosaurus": [142, .5, .07, .49, .84], "Pterodactyl": [144, .5, .04, .5, .53], "Dragonzord": [145, .5, .05, .48, .49], "Dino Megazord": [145, 0, .4, .5, .55], "Sabretooth Tiger": [144, 0, .42, .5, .53], "Mastodon": [143, 0, .42, .49, .51], "Triceratops": [143, .5, .17, .5, .36], "White Tigerzord": [146, .5, .12, .5, .83],
  "Chunky Chicken": [208, .3, .28, .66, .65], "Finster": [210, .15, .08, .85, .86], "Soldado de masilla": [212, .52, .05, .48, .4], "Soldado de masilla cambiante": [212, .52, .05, .48, .4], "Z-Putty": [211, .08, .52, .47, .42], "Pineapple the Clown": [213, 0, .42, .49, .5], "Pineoctopus": [214, .5, .05, .5, .56], "Rito Revolto": [217, 0, .51, .49, .42], "Slippery Shark": [218, .46, .43, .54, .49], "Snizzard": [220, .27, .07, .7, .85], "Spit Flower": [221, 0, .42, .5, .5], "Terror Toad": [223, 0, .51, .5, .42]
};
const base = n => n.replace(/ \((gigante|crecida)\)$/, "");
const slug = n => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const Archivos = () => foundry.applications.apps.FilePicker.implementation;
const ruta = n => `${CARPETA}/${slug(n)}.webp`, hay = () => !!game.settings.get(ID, "arte").listo;
const lienzo = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });

export async function extraer(archivo, alHallar) {
  const lib = await import("../lib/pdfjs/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("../lib/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
  const url = URL.createObjectURL(archivo), tarea = lib.getDocument({ url, verbosity: 0 });
  try {
    const pdf = await tarea.promise; if (pdf.numPages !== PAGINAS) return null;
    const l = Object.entries(RECORTES).sort((a, b) => a[1][0] - b[1][0]); let n = 0, ultima = 0, c;
    for (const [nombre, [pag, x, y, w, h]] of l) {
      if (pag !== ultima) { const p = await pdf.getPage(pag), v = p.getViewport({ scale: 1300 / p.getViewport({ scale: 1 }).width }); c = lienzo(v.width, v.height); await p.render({ canvasContext: c.getContext("2d"), canvas: c, viewport: v }).promise; p.cleanup(); ultima = pag; }
      const r = lienzo(w * c.width, h * c.height); r.getContext("2d").drawImage(c, x * c.width, y * c.height, r.width, r.height, 0, 0, r.width, r.height);
      const blob = await new Promise(s => r.toBlob(s, "image/webp", .86)); await alHallar(nombre, new File([blob], `${slug(nombre)}.webp`, { type: "image/webp" }), ++n / l.length);
    }
    return n;
  } finally { await tarea.destroy(); URL.revokeObjectURL(url); }
}
function cambiosDe(a) {
  const img = a._source?.img ?? a.img; if (!hay() || (img && !img.startsWith(`${RUTA}/assets/`))) return null;
  const n = base(a.name); return n in RECORTES ? { img: ruta(n), "prototypeToken.texture.src": ruta(n) } : null;
}
export function alImportarActor(a) { const c = cambiosDe(a); if (c) a.updateSource(c); }
export function aplicarArte() {
  if (!hay()) return;
  for (const p of ["amenazas", "zords"]) for (const e of game.packs.get(`${ID}.${p}`)?.index ?? []) e.img = cambiosDe(e)?.img ?? e.img;
}
/** Retrato del espectro para un Ranger que aún no tiene el suyo. */
export const retratoDeRol = clave => (hay() && `rol-${clave}` in RECORTES ? ruta(`rol-${clave}`) : null);
export async function buscarArte() {
  if (game.user !== game.users.activeGM || hay()) return;
  const b = await Archivos().browse("data", CARPETA).catch(() => null);
  if (b?.files.some(f => f.endsWith("/rol-red.webp"))) await game.settings.set(ID, "arte", { listo: true });
}
export async function importarArte() {
  const archivo = await dialogo(t("Arte.menu"), `<p>${t("Arte.texto", { n: PAGINAS })}</p><label class="pr-campo"><span>${t("Arte.archivo")}</span><input type="file" name="pdf" accept="application/pdf"></label>`, [boton("ok", "Arte.boton", "fa-scissors", f => f.elements.pdf.files[0] ?? null, { default: true })], { icon: "fa-solid fa-image" });
  if (!(archivo instanceof File)) return;
  await Archivos().createDirectory("data", CARPETA).catch(() => { /* ya existe */ });
  const aviso = ui.notifications.info(t("Arte.abriendo"), { progress: true });
  try {
    const n = await extraer(archivo, async (nombre, f, pct) => { if (!(await Archivos().upload("data", CARPETA, f, {}, { notify: false }))?.path) throw new Error(t("Arte.error", { nombre })); aviso.update({ pct, message: nombre }); });
    if (n === null) return avisar("Arte.noEs", { nombre: archivo.name, n: PAGINAS });
    await game.settings.set(ID, "arte", { listo: true }); aplicarArte();
    for (const a of game.actors) { const c = cambiosDe(a); if (c) await a.update(c); }
    ui.notifications.info(t("Arte.listo", { n }));
  } catch (e) { console.error(`${ID} |`, e); ui.notifications.error(e.message); } finally { ui.notifications.remove?.(aviso); }
}
export class MenuArte extends foundry.applications.api.ApplicationV2 { async render() { importarArte(); return this; } }
