/** Distancias en el mapa, contadas entre bordes para que un zord de 4×4 no parezca lejos de quien tiene al lado. */
const paso = () => canvas?.grid?.distance ?? 5;
export function pies(a, b) {
  try {
    if (!a || !b || !canvas?.grid) return null;
    const d = canvas.grid.measurePath([a.center, b.center]).distance, w = k => Math.max(k.document?.width ?? 1, k.document?.height ?? 1);
    return Math.max(0, Math.round(d - ((w(a) + w(b)) / 2 - 1) * paso()));
  } catch { return null; }
}
const fichas = () => (canvas?.tokens?.placeables ?? []).filter(k => k.actor && !k.document?.hidden);
/** Fichas a esos pies o menos del borde de otra. */
export const cercanas = (k, n) => (k ? fichas().filter(x => x !== k && (pies(k, x) ?? Infinity) <= n + paso()) : []);
export const adyacentes = k => cercanas(k, 0);
/** Lo que cubre un cuadrado de ese lado centrado en una ficha. */
export function enArea(k, lado) {
  if (!k?.center || !canvas?.grid?.size) return [];
  const r = (lado / paso()) * canvas.grid.size / 2 + 1; return fichas().filter(x => x !== k && Math.abs(x.center.x - k.center.x) <= r && Math.abs(x.center.y - k.center.y) <= r);
}
/** Enemigos en pie: quien ya ha caído ni estorba ni es blanco. */
export const rivales = (a, b) => !b?.actor?.statuses?.has("derrotado") && Math.sign(a?.document?.disposition ?? 0) * Math.sign(b?.document?.disposition ?? 0) < 0;
