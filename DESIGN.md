# Diseño de Power Rangers RPG

- **Escena en una frase:** el instante de la transformación. Un corte en diagonal parte la hoja: papel blanco a un lado, el color del Ranger reventando al otro.
- **Eje de la composición:** diagonal de 4°. El nombre cruza el corte y pisa el retrato; de ahí para abajo, bandas cortadas en el mismo sentido.
- **Datos convertidos en cosas:** la transformación es la propia cabecera (el color ocupa media hoja o toda); salud, placas de armadura; poder, cristales; habilidad, escalera de dados; tamaño del zord, una regla sobre la ciudad; megaforma, torre de piezas con su salud.
- **Desproporción:** el nombre a 96 px y las esencias a 112 px frente a un texto de 15. En amenazas manda el nivel, a 178.
- **Tratamiento principal y recurso prestado:** líneas de velocidad de los créditos de serie de acción y rótulo inclinado con contorno grueso.
- **Paleta:** papel `#f3f5fa`, tinta `#131829`, noche `#0c1020`, tenue `#4b546e`. Cada espectro trae cuatro valores: `--c` (color), `--e` (estallido, si difiere), `--o` (sombra), `--letra` (el color oscurecido para que se lea sobre papel). El negro usa oro como acento. Amenazas: verde ácido `#9be22b` y violeta `#6a1fb0` sobre `#1a0f2c`. Aviso `#ffe169`, peligro `#b3121f`.
- **Fuentes:** Kanit Black Italic para títulos y cifras; Barlow 15 px para leer. Nada por debajo de 11 px.
- **Borde:** recto, 2 px, sin radio. Los botones que hacen algo grande van cortados en paralelogramo.
- **Forma de cada tipo de dato:** cifra grande e itálica para lo que se consulta cada turno; línea fina para listas; caja con borde solo para lo que se pulsa o se escribe.
- **Rincones de la misma escena:** amenazas con el corte al revés y la señal rota; zords y vehículos sobre la ciudad al atardecer; objetos con la cabecera nocturna; en el chat, transformarse ocupa una tarjeta entera.
- **Retratos:** tres entradas según la imagen (`module/imagen.mjs`). *Recorte*, de pie delante del estallido y con sombra dura del color; *foto*, a sangre dentro del corte, con filo blanco (verde en amenazas) y teñida hacia el estallido; *silueta*, el icono sin marco. Zords detrás de la primera línea de edificios; vehículos, delante. En tarjetas y listas, ficha redonda.
- **Etiquetas:** amarillo, estados; azul claro `#c9f3ff`, efectos breves.
- **Contraste:** mínimo 4,5 (3 en texto grande), medido en píxeles con `AUDITAR=1`.
- **Iconos:** game-icons.net, blanco sobre ficha recortada.
- **Prohibido:** logotipo, rayo, cascos o rombos de la serie; resplandores; tarjetas redondeadas; degradado en el texto; pestañas.
- **Descartado:** hoja sobre fondo oscuro (se confundía con cualquier HUD y restaba fuerza a transformarse); rejilla de la Red Mórfica de fondo (ruido detrás de las cifras).
