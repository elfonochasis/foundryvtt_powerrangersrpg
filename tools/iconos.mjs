// Extrae de game-icons.net (CC BY 3.0) los iconos del sistema. Uso: node tools/iconos.mjs <ruta a @iconify-json/game-icons>
import fs from "node:fs";
import { ESTADOS, SUELTAS } from "../module/config.mjs";
const base = process.argv[2] ?? "node_modules/@iconify-json/game-icons", G = JSON.parse(fs.readFileSync(`${base}/icons.json`, "utf8"));
const LISTA = {
  ranger: "person", casco: "full-motorcycle-helmet", amenaza: "gooey-molecule", vehiculo: "jeep", zord: "robot-golem", megaforma: "battle-mech", rol: "prism", origen: "backpack", influencia: "discussion", dote: "upgrade", poder: "lightning-arc", arma: "crossed-swords", mejora: "gears", equipo: "swiss-army-knife", rasgo: "sparkles", rasgoZord: "mechanical-arm",
  "arma-natural": "punch-blast", "arma-poder": "energy-sword", "arma-blaster": "ray-gun", "arma-distancia": "laser-blast", "arma-otra": "broadsword", "arma-incorporada": "claw-slashes", "arma-arco": "high-shot", "arma-hacha": "battle-axe", "arma-lanza": "trident", "arma-dagas": "daggers", "arma-explosivo": "grenade", "arma-canon": "laser-turret",
  strength: "biceps", speed: "sprint", smarts: "brain", social: "conversation", soldado: "minions", monstruo: "gluttonous-smile", planta: "carnivorous-plant", reptil: "gecko", moto: "scooter", nave: "spaceship", tanque: "tank", botiquin: "first-aid-kit", tabla: "rolling-dices", regla: "open-book"
};
for (const [k, v] of Object.entries(ESTADOS)) LISTA[`estado-${k}`] = v;
const busca = n => G.icons[n]?.body ?? (G.aliases?.[n] ? G.icons[G.aliases[n].parent].body : null), faltan = [];
fs.mkdirSync("assets/iconos", { recursive: true }); fs.mkdirSync("assets/figuras", { recursive: true });
for (const [n, i] of Object.entries(LISTA)) {
  const b = busca(i); if (!b) { faltan.push(`${n}: ${i}`); continue; }
  const est = n.startsWith("estado-");
  if (SUELTAS.includes(n)) fs.writeFileSync(`assets/figuras/${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><g color="#f4f7ff">${b}</g></svg>`);
  // Ficha en losange cortado; los estados van en blanco sobre negro para que se lean en el token.
  fs.writeFileSync(`assets/iconos/${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${est ? `<path d="M90 16h406v316l-90 164H16V180z" fill="#10131f"/>` : `<path d="M96 0h416v400L416 512H0V112z" fill="#1a2036"/><path d="M96 0h416v400L416 512H0V112z" fill="none" stroke="#e8edf9" stroke-width="14"/>`}<g transform="translate(${est ? "76 76) scale(.703" : "82 82) scale(.68"})" color="#f4f7ff">${b}</g></svg>`);
}
if (faltan.length) { console.log("Faltan:", faltan); process.exitCode = 1; }
console.log(Object.keys(LISTA).length - faltan.length, "iconos");
