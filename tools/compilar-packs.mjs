// Compila contenido/ al formato LevelDB de Foundry. Uso: node tools/compilar-packs.mjs [carpeta]
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { compendios } from "./compendios.mjs";

const destino = path.resolve(process.argv[2] ?? new URL("../packs", import.meta.url).pathname), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pr-"));
fs.rmSync(destino, { recursive: true, force: true });
for (const [pack, docs] of Object.entries(compendios())) {
  const d = path.join(tmp, pack);
  fs.mkdirSync(d);
  for (const x of docs) fs.writeFileSync(path.join(d, `${x._id}.json`), JSON.stringify(x));
  await compilePack(d, path.join(destino, pack), { log: false });
  console.log(`✔ ${pack}: ${docs.length} documentos`);
}
fs.rmSync(tmp, { recursive: true, force: true });
