# Motor

Web app que hace sonar otro motor en el coche según la velocidad real del GPS, con su caja de cambios. Uso personal.

El sonido se calcula en directo, sin grabaciones. El método está inspirado en [keir.is/revving](https://keir.is/revving), de @probabletrain; el código de este proyecto es propio.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub, por ejemplo `motor`. Con una cuenta gratuita, Pages necesita que sea público.
2. Sube todo el contenido de esta carpeta a la raíz del repositorio, con sus subcarpetas.
3. En el repositorio: Settings, Pages, Source: *Deploy from a branch*, rama `main`, carpeta `/ (root)`, Save.
4. En un par de minutos estará en `https://TU-USUARIO.github.io/motor/`.

La dirección debe ser `https://`: sin ella el móvil no da ni GPS ni acelerómetro.

## Usarla en el coche

1. Abre la dirección en el móvil (Safari en iPhone, Chrome en Android) y añádela a la pantalla de inicio.
2. Conecta el móvil al coche por CarPlay, Android Auto o Bluetooth.
3. Pon la música en Spotify.
4. Abre Motor, pulsa **Arrancar** y acepta los permisos de ubicación y movimiento.
5. Deja Motor visible en el móvil, fijo en un soporte. En la pantalla del coche puedes tener el mapa o Spotify.

Configúralo parado. No manejes el móvil mientras conduces.

### Límites que ponen los móviles y los coches

- CarPlay y Android Auto no muestran páginas web como aplicación. El sonido llega a los altavoces porque el móvil los usa como salida.
- Con la pantalla bloqueada o la app en segundo plano, el móvil corta el GPS a las webs y Motor se calla. La app mantiene la pantalla encendida.
- La radio FM o DAB del coche es otra fuente: mientras suena, el coche no reproduce el móvil. Para mezclar radio y motor, escucha la emisora desde una aplicación del móvil.
- En iPhone, con la mezcla activada, el modo silencio puede callar el motor.

### Si algo falla

| Síntoma | Qué hacer |
| --- | --- |
| Spotify se para al arrancar | iPhone: Ajustes, Mezclar con Spotify y otras. Después vuelve a darle a reproducir en Spotify |
| No se oye el motor | Quita el modo silencio, sube el volumen y comprueba que la fuente del coche es el móvil |
| Las marchas llegan tarde | Activa el acelerómetro y deja el móvil fijo: aprende en unas cuantas aceleraciones y frenadas |
| Va siempre en marchas cortas o muy bajo de vueltas | Cambia el estilo, o sube la velocidad que oye el motor |

## Cómo funciona

- `audio/engine-worklet.js`: el sonido y la caja. Cada cilindro dispara en su ángulo de cigüeñal; al abrir la válvula suelta su presión en un tubo con reflexiones (colector, silencioso y cola). El orden de encendido y las longitudes dan a cada motor su voz. Encima van admisión, turbo, compresor, engranajes y petardeos. `DriveModel` deduce el gas a partir de la aceleración y decide las marchas. `BOXES` tiene el carácter de cada tipo de caja (manual, automática, doble embrague, secuencial, de pedal) y el campo `tr` de cada coche en `js/engines.js` corrige lo suyo.
- `js/engines.js`: los motores. Para añadir uno, copia una línea y cambia los datos. Las relaciones son aproximadas.
- `js/speed.js`: convierte el GPS de un dato por segundo en una velocidad continua, con ayuda del acelerómetro.
- `js/dash.js`: el cuentavueltas.
- `js/engine-view.js`: el motor en movimiento. Lo fijo se pinta una vez; en cada fotograma, solo lo que se mueve.
- `js/app.js`, `css/style.css`, `index.html`: la pantalla.
- `fonts/motor.ttf`: la letra, generada por `tools/make-font.mjs`.
- `js/commander.js`: lectura opcional del S3XY Commander por Bluetooth, solo en Chrome para Android. Protocolo documentado por la comunidad en [S3XYCommander](https://github.com/niklaswa/S3XYCommander) (MIT); no es oficial.
- `sw.js`: permite abrirla sin cobertura.

Los coches creados y los ajustes se guardan solo en el móvil. La posición no sale de él.

Pruebas: `node test/run.mjs`
