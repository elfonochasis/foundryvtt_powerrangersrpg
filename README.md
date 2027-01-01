[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/B0B83H7BQ)

# Power Rangers RPG · Foundry VTT

> **No oficial.** Sistema hecho por un aficionado, sin relación con la editorial. *Power Rangers RPG* y sus textos pertenecen a sus autores y editoriales; para jugar necesitas los manuales originales. El sistema lo recuerda al iniciar un mundo.

[![Última versión](https://img.shields.io/github/v/release/elfonochasis/foundryvtt_powerrangersrpg?label=versi%C3%B3n)](https://github.com/elfonochasis/foundryvtt_powerrangersrpg/releases/latest)
![Foundry v13–v14](https://img.shields.io/badge/Foundry-v13%20%E2%80%93%20v14-orange)
[![Descargas](https://img.shields.io/github/downloads/elfonochasis/foundryvtt_powerrangersrpg/total?label=descargas)](https://github.com/elfonochasis/foundryvtt_powerrangersrpg/releases)

Sistema no oficial para jugar a *Power Rangers Roleplaying Game* (Essence20) en **Foundry VTT v14**, compatible con v13. Interfaz en español. Hace falta el manual básico.

![Hoja y tarjetas de chat](docs/capturas/portada.jpg)

## Instalación

En Foundry VTT: **Configuración → Sistemas de juego → Instalar sistema** y pega la URL de manifiesto:

```
https://github.com/elfonochasis/foundryvtt_powerrangersrpg/releases/latest/download/system.json
```

Cada commit en `main` publica una versión nueva y Foundry avisa de la actualización.

La [wiki](https://github.com/elfonochasis/foundryvtt_powerrangersrpg/wiki) explica cómo se usa el sistema en Foundry: la hoja, las tiradas, las herramientas del director y los ajustes.

## Las ilustraciones del manual

El sistema no las reparte. Si tienes el PDF, en **Configurar ajustes → Power Rangers RPG → Ilustraciones del manual** eliges el archivo y salen 28 figuras sin fondo, con su ficha redonda para el mapa: los siete espectros, los zords y las amenazas. Tarda unos segundos, se hace en tu ordenador y sirve para todos tus mundos.

## La hoja

![Sin transformar](docs/capturas/civil.jpg)

Una página con desplazamiento vertical. **Transformarse** la tiñe entera de tu color, suma la armadura y habilita las armas de poder.

- **Clic en una habilidad o en un modo de ataque** para tirar. **Mayús+clic** se salta el diálogo.
- **Salud y poder:** pulsa las placas y cristales, o escribe `-2` o `+3`.
- **Arrastra** habilidades, armas, rasgos y poderes a la barra de macros.
- **Mayús+R** abre tu Ranger, **Alt+Mayús+T** lo transforma y **Mayús+M** abre la sala de mando.

Tu imagen se integra sola: si tiene fondo transparente, la figura sale delante del estallido; si es una foto, llena el corte en diagonal. En edición se arrastra, se amplía y se voltea.

## Qué trae

- **Tiradas:** escalera de dados con ↑ y ↓, ventaja y desventaja, especialidades, críticos, pifias, y repetir un 1 con un punto de historia.
- **Turnos:** las acciones se apuntan solas y los efectos breves se ponen, cuentan y caducan sin tocar nada.
- **Reacciones:** caídas, explosiones y poderes de área piden su tirada a cada afectado.
- **Ataques:** contra la defensa del blanco marcado, con alcance, cobertura, tamaño, estados, daño doble o triple y botón para aplicarlo.
- **Creación guiada** y subida de nivel, con los siete espectros hasta nivel 20.
- **Zords:** se construyen a tu nivel, se llaman, se pilotan y se combinan. En la megaforma cada pieza lleva su salud.
- **Amenazas** que crecen con sus datos nuevos, puntos débiles, resistencias e inmunidades.
- **Sala de mando** para quien dirige: equipo, puntos de historia, tiradas pedidas, escenas, sesiones y daño a varias fichas.

![Zord y megaforma](docs/capturas/zord.jpg)
![Sala de mando y amenaza](docs/capturas/panel.jpg)
![Tarjetas de chat](docs/capturas/chat.jpg)

**Compendios:** 10 orígenes, 7 espectros, 10 influencias, 70 dotes, 22 poderes, 48 armas, 35 mejoras, equipo, 9 vehículos, 28 rasgos de zord, 30 zords, 7 megaformas, 22 amenazas, tres Rangers de ejemplo, tablas y pantalla de dirección. Los textos son resúmenes propios y cada entrada indica su página.

La [wiki](docs/wiki/Home.md) lo explica todo.

## Dudas del manual

Dónde el manual se contradice o calla, y qué hace el sistema: [Dudas del manual](docs/wiki/Dudas-del-manual.md).

## Qué falta por probar

Las reglas pasan pruebas automáticas con los ejemplos resueltos del manual y las ventanas se han revisado en un navegador, pero con un Foundry simulado. Falta una partida real en v14 y v13, sobre todo con varios jugadores conectados, medición de distancias en el mapa e importación del PDF. Si algo falla, avisa.

## Traducir

Todo el texto del sistema está en `lang/es.json`. Para traducirlo, copia ese archivo como `lang/xx.json` (con el código del idioma), traduce los textos sin tocar las claves ni lo que va entre llaves, como `{nombre}`, y añádelo a `languages` en `system.json`. Los pasos y detalles están en la [wiki](https://github.com/elfonochasis/foundryvtt_powerrangersrpg/wiki/Traducir). Las traducciones son bienvenidas como *pull request*.

## Soporte y otros sistemas

En Foundry, **Configurar ajustes → Soporte y otros sistemas** prepara el informe del error con tus versiones y módulos. También puedes abrir una [incidencia](https://github.com/elfonochasis/foundryvtt_powerrangersrpg/issues).

El resto de sistemas y módulos está en el [recopilatorio](https://github.com/elfonochasis/recopilatorio_foundryvtt).

## Desarrollo

```
npm install
npm test
AUDITAR=1 node tools/capturas.mjs   # busca texto cortado, montado o con poco contraste en todas las ventanas
node tools/montar.mjs   # deja el paquete en dist/
```

El contenido está en `contenido/*.mjs` y los compendios se compilan al montar. El diseño, en [`DESIGN.md`](DESIGN.md).

## Licencia

Código bajo MIT. *Power Rangers Roleplaying Game* es de Renegade Game Studios; Power Rangers, de SCG Power Rangers LLC y Hasbro. Proyecto de aficionados, gratuito y sin relación con ellos. [Créditos](assets/CREDITOS.md).
