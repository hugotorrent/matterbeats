# Manual de usuario — MA77ER · Beatmaker

MA77ER es un estudio de beats que funciona en el navegador, inspirado en el **Channel Rack** y el **Piano Roll** de FL Studio. Todos los sonidos se generan en tiempo real (no usa samples), así que no necesitás descargar nada más.

![Pantalla principal de MA77ER](docs/pulse.png)

---

## 1. Cómo abrir el programa

1. Abrí una terminal (PowerShell) en la carpeta del proyecto:
   ```powershell
   cd d:\DATOS\Videos\mu
   npm run dev
   ```
2. Se abre el navegador solo. Si no se abre, entrá a **http://localhost:5173/**.
3. Para cerrarlo, volvé a la terminal y apretá **Ctrl + C**.

> **Importante:** el navegador no deja reproducir audio hasta que hacés clic en la página. La primera vez que apretás **Play** (o la barra espaciadora) se enciende el motor de audio. En la barra de abajo vas a ver la frecuencia de muestreo (por ejemplo, `48.0 kHz`) cuando ya está activo.

Se recomienda usar **Chrome** o **Edge** actualizados.

---

## 2. Vista general de la pantalla

La pantalla tiene cuatro zonas, de arriba hacia abajo:

| Zona | Para qué sirve |
|---|---|
| **Barra de transporte** (arriba) | Play/Stop, tempo, swing, patrones, volumen master, medidores y exportación a WAV |
| **Channel Rack** (centro) | Secuenciador de 16 pasos con los 7 instrumentos |
| **Panel inferior** | Pestañas **Piano Roll** (melodías y sonido) y **Mixer** (mezcla) |
| **Barra de estado** (abajo de todo) | Estado (PLAY/STOP), patrón, BPM, swing y estado del audio |

---

## 3. Barra de transporte

| Control | Qué hace | Cómo se usa |
|---|---|---|
| ▶ / ❚❚ **Play/Pausa** | Reproduce o pausa el loop | Clic o **Espacio**. Al pausar, sigue desde donde quedó |
| ■ **Stop** | Detiene y vuelve al paso 1 | Clic o **Shift + Espacio** |
| **Posición** `1:2:3` | Compás : tiempo : semicorchea que suena | Solo muestra la posición |
| **BPM** | Velocidad (60 a 180) | Botones **−/+**, arrastrar el número hacia arriba/abajo, rueda del mouse o flechas **↑/↓** |
| **Tempo** | Lo mismo que BPM, con deslizador | Arrastrar |
| **Swing** (0–50 %) | Atrasa las semicorcheas pares para dar groove “humano” | Deslizador o flechas **←/→** |
| **Patrón** | Carga un beat de ejemplo | Elegir de la lista (ver sección 7) |
| **Master** | Volumen general (muestra los dB) | Deslizador |
| **Visualizador** | Muestra la onda (osciloscopio) o el espectro | **Clic** encima para cambiar de modo |
| **Vúmetro L/R** | Nivel de salida de cada canal. Si llega a 0 dB, bajá el volumen | Solo muestra el nivel |
| **Exportar** | Guarda el beat como archivo `.WAV` | Ver sección 8 |
| ⌨ **Atajos** | Abre la ayuda con los atajos de teclado | Clic |

---

## 4. Channel Rack (secuenciador de pasos)

Es donde armás el ritmo. Cada fila es un instrumento y cada cuadrado es una **semicorchea**. Hay 16 pasos, que equivalen a **1 compás**, agrupados de a 4 (un tiempo cada grupo; los colores gris/rojizo alternados ayudan a ubicarse).

### Instrumentos

| # | Canal | Tipo |
|---|---|---|
| 1 | **Kick** | Bombo |
| 2 | **Snare** | Caja / redoblante |
| 3 | **Closed Hat** | Hi-hat cerrado |
| 4 | **Open Hat** | Hi-hat abierto (el cerrado lo “corta”, como en una batería real) |
| 5 | **Clap** | Aplauso |
| 6 | **808 Bass** | Bajo 808 (sintetizador) |
| 7 | **Lead Synth** | Sintetizador melódico |

### Cómo programar pasos

- **Clic** en un cuadrado: lo activa (se ilumina con el color del canal) o lo apaga.
- **Clic y arrastrar** por la fila: “pinta” varios pasos de una vez (o los borra si empezaste sobre uno encendido).
- **Clic derecho**: borra el paso.
- La fila de luces **PASO** de arriba muestra en verde el paso que está sonando.
- En los canales **808 Bass** y **Lead Synth**, los pasos muestran el nombre de la nota (por ejemplo `C3`) y una barra cuando la nota se sostiene en los pasos siguientes. Al activar un paso desde acá se usa una nota por defecto (C3 para el 808, C4 para el Lead). Para cambiar la nota usá el Piano Roll.

### Controles de cada canal (a la izquierda de cada fila)

| Control | Función |
|---|---|
| **LED verde** | Se enciende cuando el canal suena. Se ve rojo oscuro si el canal está silenciado |
| **M** (Mute) | Silencia el canal |
| **S** (Solo) | Escucha solo ese canal (podés activar varios solos a la vez) |
| Perilla celeste (**Pan**) | Ubicación izquierda/derecha. Doble clic = centro |
| Perilla naranja (**Volumen**) | Volumen del canal. Doble clic = 0 dB |
| **Nombre** del canal | Abre su Piano Roll |
| Botón 🎹 (a la derecha) | Abre su Piano Roll |

---

## 5. Piano Roll

Sirve para escribir **melodías, bajos y acordes** y para **diseñar el sonido** del canal elegido. Tiene 2 octavas (de **C3 a B4**) por 16 pasos.

Para abrirlo:
- Clic en el nombre del canal o en 🎹 en el Channel Rack.
- Teclas **1 a 7** (un número por canal).
- Tecla **P**.
- Los botones con nombres de canales al lado de la pestaña “Piano Roll”.

### Editar notas

| Acción | Resultado |
|---|---|
| **Clic** en un lugar vacío | Crea una nota (y la escuchás) |
| **Clic y arrastrar** hacia la derecha al crear | Define la duración de la nota |
| **Arrastrar** una nota | La mueve (de tiempo y/o de altura) |
| Arrastrar el **borde derecho** de una nota (el cursor cambia a ↔) | Cambia la duración |
| **Clic** simple sobre una nota | La borra |
| **Clic derecho** (o clic derecho y arrastrar) | Borra notas |
| Clic en las **teclas del piano** (izquierda) | Escuchás esa nota sin escribirla |

- Podés poner **varias notas en el mismo paso** para hacer acordes (en el Lead Synth).
- Las notas nuevas toman la última duración que usaste.
- El contador **“N notas”** muestra cuántas notas tiene el canal.

### Herramientas

| Botón | Función |
|---|---|
| **Transponer −12 / −1 / +1 / +12** | Sube o baja todas las notas del canal (±1 semitono o ±1 octava) |
| **Limpiar** | Borra todas las notas del canal (no se puede deshacer) |

### Diseño de sonido (canales 808 Bass y Lead Synth)

| Control | Qué cambia |
|---|---|
| **Preset** | Sonidos listos (ver tabla abajo). Si tocás perillas, igual podés volver a un preset |
| **Forma de onda** | Seno (suave), triángulo, sierra (brillante) y cuadrada (retro/hueca) |
| **Cutoff** | Filtro paso bajos: más bajo = sonido más oscuro/apagado |
| **Reso** | Resonancia del filtro: realza la frecuencia de corte (sonido más “chillón”) |
| **Atk** (Attack) | Cuánto tarda en llegar al volumen máximo |
| **Dec** (Decay) | Cuánto tarda en bajar al nivel de sustain |
| **Sus** (Sustain) | Volumen mientras la nota se mantiene |
| **Rel** (Release) | Cuánto tarda en apagarse después de soltar la nota |
| **Detune** | Desafina osciladores entre sí: sonido más ancho/gordo |
| **Drive** | Saturación/distorsión |
| **Glide** (solo voces mono, como el 808) | Deslizamiento de tono entre notas seguidas |

**Presets de sintetizador**

- **808 Bass:** 808 Clásico, 808 Distorsión, Sub Profundo, Bajo Cuadrado, Reese Saw.
- **Lead Synth:** Pluck Campana, Supersaw, Cuadrada Retro, Keys Suaves, Pad Oscuro, Stab House.

> El **808 Bass** suena una octava más grave de lo que indica el Piano Roll, para que funcione como sub-bajo.

### Canales de batería en el Piano Roll

En los canales de batería (Kick, Snare, Hats, Clap), la **altura de la nota cambia la afinación del golpe**: **C4 es el tono original**, las notas más agudas suenan más agudas y las más graves, más graves. Los controles son:
- **Cutoff** y **Reso**: filtro del canal.
- **Decay**: alarga o acorta la cola del golpe (×0.25 a ×2.5).

---

## 6. Mixer (mezclador)

Abrilo con la pestaña **Mixer** o la tecla **X**.

Cada canal tiene su tira con:
- **Pan** (perilla).
- **Medidor de nivel** y **fader de volumen** (arrastrar verticalmente; **Shift** = ajuste fino; **doble clic** = 0 dB).
- Valor en **dB**.
- Botones **M** (mute) y **S** (solo).
- Clic en el **nombre** del canal: abre su Piano Roll.

### Master

- **Fader master** con vúmetro estéreo.
- **Compresor** master: el interruptor lo activa o lo saltea (bypass).
  - **Thresh** (umbral): a partir de qué nivel empieza a comprimir.
  - **Ratio**: cuánto comprime (4:1 es un valor moderado).
  - **GR**: medidor de cuánta reducción de volumen está aplicando.

El compresor “pega” la mezcla y evita picos. Si el beat suena aplastado, subí el Thresh o bajá el Ratio.

---

## 7. Patrones precargados

Elegilos en **Patrón** (barra superior). Cada uno carga su ritmo, BPM, swing, notas y sonidos de sintetizador.

| Patrón | BPM | Estilo |
|---|---|---|
| **Trap** | 140 | Half-time, hi-hats en semicorcheas, 808 con glide en Do menor |
| **Boom Bap** | 90 | Groove de los 90 con swing, ghost notes y acordes de keys en Re menor |
| **Reggaetón** | 95 | Dembow clásico con bajo y melodía en La menor |
| **House** | 124 | Four-on-the-floor, open hats en contratiempo y stabs de acordes |
| **Init (vacío)** | 120 | Proyecto en blanco para empezar de cero |

> **Atención:** cargar un patrón **reemplaza todas las notas actuales** y los sonidos del 808 y el Lead. La mezcla (volúmenes, pan, mute y solo) se mantiene. Si te gusta lo que hiciste, exportalo antes a WAV.

---

## 8. Exportar a WAV

1. En **Exportar**, elegí cuántas veces se repite el loop: **1, 2, 4 u 8 loops**.
2. Apretá **.WAV**. Mientras se genera, el botón dice “Renderizando…”.
3. El archivo se descarga en tu carpeta de **Descargas** con un nombre como `ma77er-trap-140bpm-2x.wav`.

Detalles:
- Formato **WAV estéreo, 44.1 kHz, 16 bits**: lo podés abrir en cualquier editor o DAW (FL Studio, Audacity, etc.).
- La exportación es **offline**, así que la calidad no depende de la potencia de tu PC y no hace falta que esté sonando.
- El loop sale **sin cortes**: la cola de los sonidos que pasa del final se suma al principio, para que puedas repetirlo en bucle sin saltos.
- Se respetan los mute y solo: lo que no escuchás no se exporta.

---

## 9. Atajos de teclado

| Tecla | Acción |
|---|---|
| **Espacio** | Play / Pausa |
| **Shift + Espacio** | Stop (vuelve al paso 1) |
| **↑ / ↓** | BPM ±1 (con **Shift**: ±5) |
| **← / →** | Swing ±1 % |
| **1 – 7** | Abrir el Piano Roll del canal correspondiente |
| **P** | Mostrar Piano Roll |
| **X** | Mostrar Mixer |
| **Esc** | Ocultar el panel inferior / cerrar la ayuda |

### Uso de perillas y faders

- **Arrastrar hacia arriba/abajo**: cambia el valor.
- **Shift + arrastrar**: ajuste fino.
- **Rueda del mouse** sobre la perilla: ajuste por pasos (con **Shift**, más fino).
- **Doble clic**: vuelve al valor por defecto.
- Pasá el mouse por encima para ver el valor exacto.

---

## 10. Tu primer beat en 5 minutos

1. En **Patrón** elegí **Init (vacío)** y poné el BPM en **140**.
2. **Kick:** activá los pasos 1, 8 y 11.
3. **Snare** y **Clap:** activá el paso 9 (el tiempo 3).
4. **Closed Hat:** pintá arrastrando todos los pasos impares (1, 3, 5…).
5. Apretá **Espacio** para escuchar.
6. Apretá **6** para abrir el Piano Roll del **808 Bass**. Escribí una nota larga en C3 en el paso 1 (clic y arrastrar hasta el paso 6) y otra en D#3 en el paso 11.
7. Apretá **7** (**Lead Synth**), elegí el preset **Supersaw** y escribí una melodía corta entre C4 y G4.
8. Apretá **X** y ajustá los volúmenes en el Mixer, mirando que el vúmetro master no llegue a 0 dB.
9. Subí un poco el **Swing** (10–20 %) para darle groove.
10. Exportá con **.WAV** → **4 loops**.

---

## 11. Guardado automático

- El proyecto se **guarda solo** en el navegador cada vez que hacés un cambio. Si cerrás y volvés a abrir la página, sigue donde lo dejaste.
- El guardado es **por navegador**: si abrís MA77ER en otro navegador o en una ventana de incógnito, empieza de cero.
- Si borrás los datos de navegación del sitio, se pierde el proyecto. Para conservar un beat, **exportalo a WAV**.
- Para empezar de nuevo, elegí el patrón **Init (vacío)**.

---

## 12. Problemas frecuentes

| Problema | Solución |
|---|---|
| No suena nada | Hacé clic en **Play** (el navegador exige un clic antes de habilitar el audio). Revisá el volumen **Master**, que no haya un **Solo** activo en otro canal y el volumen de Windows |
| Un canal no suena | Revisá que no esté en **Mute** (M en rojo) y que no haya otro canal en **Solo** (S en amarillo). El LED del canal en rojo oscuro indica que está silenciado |
| La barra espaciadora no hace Play | Hacé clic en una zona vacía de la página (si el cursor está en una lista desplegable, la tecla va a esa lista) |
| El sonido distorsiona | Bajá los volúmenes de los canales o el Master. Activá el compresor. Bajá el **Drive** del sintetizador |
| La página no abre | Verificá que la terminal con `npm run dev` siga abierta. Si cerraste la terminal, volvé a ejecutar el comando |
| Me equivoqué y quiero empezar de cero | Patrón → **Init (vacío)**, o **Limpiar** en el Piano Roll para un solo canal |

> No existe la opción **Deshacer (Ctrl+Z)**. Usá **Limpiar** con cuidado y exportá a WAV las versiones que te gusten.
