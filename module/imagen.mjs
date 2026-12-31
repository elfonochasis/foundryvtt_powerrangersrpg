/** Cómo entra cada retrato en la escena. No usa Foundry: también lo cargan las capturas. */
const VISTAS = new Map();

/** silueta: icono del sistema. recorte: figura con fondo transparente. foto: imagen rectangular. */
export async function clasificar(src, img) {
  if (/\/assets\/figuras\/[\w-]+\.svg$/.test(src)) return "silueta";
  if (VISTAS.has(src)) return VISTAS.get(src);
  let r = "foto";
  try {
    await img.decode(); const n = 24, c = Object.assign(document.createElement("canvas"), { width: n, height: n }), x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data; let vacios = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 40) vacios++;
    if (vacios > n * n * 0.08) r = "recorte"; // Unas esquinas redondeadas no bastan.
  } catch { /* de otro dominio no se puede leer: se trata como foto */ }
  VISTAS.set(src, r); return r;
}
/** Una figura del manual lleva un lado cortado a ras de página: lejos del borde de la ventana, ese corte se funde. */
const soltar = figura => { const e = k => Number(figura.style.getPropertyValue(k)) || 0; figura.classList.toggle("suelta", /-manual\/figuras\//.test(figura.querySelector("img")?.getAttribute("src") ?? "") && (e("--ix") !== 0 || e("--iv") < 0)); };
export async function integrar(figura) {
  const img = figura?.querySelector("img"); if (!img) return; soltar(figura);
  const src = img.getAttribute("src") ?? "", pon = k => { figura.classList.remove("silueta", "recorte", "foto"); figura.classList.add(k); };
  if (VISTAS.has(src)) return pon(VISTAS.get(src));
  pon(await clasificar(src, img));
}
/** El nombre largo se encoge hasta caber; nunca se corta. */
export function encoger(n) {
  let s = Number(n.dataset.max ?? 92); const caja = n.parentElement, alto = Number(n.dataset.alto ?? 190); n.style.fontSize = `${s}px`;
  while (s > 26 && (n.scrollWidth > caja.clientWidth + 1 || n.offsetHeight > alto)) n.style.fontSize = `${(s -= 3)}px`;
}
/** Lo mismo con el nombre cuando se edita. */
export function encogerCampo(i) { if (!i) return; i.style.fontSize = ""; let s = parseFloat(getComputedStyle(i).fontSize); while (s > 15 && i.scrollWidth > i.clientWidth + 1) i.style.fontSize = `${(s -= 1)}px`; }
/** Arrastrar la figura la mueve; la rueda la amplía. guardar recibe { x, y, z }. */
export function encuadrar(figura, { x, y, z }, guardar) {
  const limite = (n, a, b) => Math.min(b, Math.max(a, Math.round(n))), v = { x, y, z }, pinta = () => { figura.style.setProperty("--ix", v.x); figura.style.setProperty("--iy", v.y); figura.style.setProperty("--iz", v.z / 100); soltar(figura); };
  figura.classList.add("moviendo"); let de = null, movida = false, espera;
  figura.addEventListener("pointerdown", e => { if (e.button) return; de = { cx: e.clientX, cy: e.clientY, x: v.x, y: v.y }; movida = false; figura.setPointerCapture?.(e.pointerId); e.preventDefault(); });
  figura.addEventListener("pointermove", e => { if (!de) return; const r = figura.getBoundingClientRect(), dx = (e.clientX - de.cx) / r.width * 100, dy = (e.clientY - de.cy) / r.height * 100; if (Math.abs(dx) + Math.abs(dy) > 1) movida = true; v.x = limite(de.x + dx, -100, 100); v.y = limite(de.y + dy, -100, 100); pinta(); });
  figura.addEventListener("pointerup", () => { if (de && movida) guardar({ ...v }); de = null; });
  figura.addEventListener("click", e => { if (movida) { e.stopPropagation(); e.preventDefault(); movida = false; } }, true);
  figura.addEventListener("wheel", e => { e.preventDefault(); v.z = limite(v.z - Math.sign(e.deltaY) * 5, 50, 300); pinta(); clearTimeout(espera); espera = setTimeout(() => guardar({ ...v }), 350); }, { passive: false });
}
