# Etapa A de Asedio de Trapo

## Estado inicial y prioridades

La revisión partió del commit **c861f92** con el árbol de trabajo limpio. Ya estaban activos la campaña con guardado local, el duelo, el cooperativo, el herrero, las cuatro municiones del arco, el virote y la vasija de la IA. El proyecto usaba módulos ES, Canvas 2D, WebAudio y un paso fijo de 60 Hz. La compilación y la prueba de progreso pasaban. En Chrome se compraron flechas y estamina y se llegó a la tercera batalla.

| Evidencia inicial                                                                                                                                                   | Prioridad de la etapa                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Una flecha de 45 px/paso pasó a 10,96 px del centro de una cabeza de radio 11 px. Los puntos de muestreo separados 5 px dejaron al rival con sus 60 puntos de vida. | Detectar el primer contacto del recorrido.                                      |
| La pose pedía 45,35 px entre pelvis y pie para dos tramos que sumaban 44 px. Los puntos tenían la misma masa y el terreno se corregía tras resolver los huesos.     | Dar una pose alcanzable y resolver articulaciones y terreno juntos.             |
| Cabeza y torso ya tenían armadura. Los brazos y piernas compartían multiplicador y reacción.                                                                        | Diferenciar las consecuencias temporales sin modificar el inventario guardado.  |
| La IA y las colisiones estaban entrelazadas con la partida. Para repetir una prueba había que preparar una partida desde fuera.                                     | Añadir un campo dev que ejecute el mismo combate con condiciones configurables. |

## Implementación

- **Verlet.** Cada punto tiene masa inversa y las piezas existentes añaden peso donde se fijan. Los enlaces distribuyen correcciones según esa masa. Cuello, codos y rodillas tienen límites de flexión. La pose activa conserva un apoyo alcanzable de 42,45 px para esos 44 px de pierna. Los codos y rodillas se separan del eje del torso cuando se acercan demasiado. La muerte suelta la pose activa y conserva las velocidades con amortiguación.
- **Contactos.** El proyectil barre el segmento de un paso contra círculos, cápsulas y rectángulos. Se resuelve el contacto más cercano, también cuando hay una barricada fina delante de un arquero. El suelo, las torres y las barricadas se usan en el barrido de las partículas del muñeco y de los fragmentos. El impacto reparte impulso entre los extremos del hueso de acuerdo con el punto de contacto y limita la velocidad introducida. El casco, el peto y el escudo existentes conservan sus reglas de desgaste y se desprenden como fragmentos.
- **Daño localizado.** La cabeza impide disparar durante 30 pasos. El torso reduce el sostén de la pose durante 42. Un brazo herido hace oscilar la puntería y reduce al 72 % el ritmo de carga de teclado e IA durante 90 pasos. Una pierna herida deja el siguiente paso lateral al 55 % de su alcance durante 100 pasos. Las lesiones renuevan su contador al repetirse. La armadura que absorbe el golpe aplica desgaste y daño residual. La vida, la munición y el avance mantienen el formato de guardado anterior.
- **Campo de entrenamiento.** El campo se carga por separado en Vite de desarrollo con el parámetro `?entrenamiento`. Permite cambiar entre arco, ballesta y vasija, elegir un rival pasivo o con IA, configurar su armadura, variar el viento y habilitar los objetos actuales. El arco tiene las cuatro flechas sin consumir el inventario de campaña. El campo sigue activo tras un derribo para poder observar la caída y volver a empezar. Pantallas, estilos y dibujos de diagnóstico quedan fuera de la compilación de producción.

## Archivos

| Función                                   | Archivos                                                                                                        |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Nuevos módulos de simulación              | `src/geometry.js`, `src/world-collision.js`, `src/projectile-contact.js`, `src/skeleton.js`, `src/verlet.js`    |
| Módulos actualizados de combate y partida | `src/ragdoll.js`, `src/combat.js`, `src/field.js`, `src/balance.js`, `src/game.js`, `src/ai.js`, `src/utils.js` |
| Campo de entrenamiento                    | `src/training.js`, `src/training-debug.js`, `src/training.css`                                                  |
| Integración de entrada, HUD y bucle       | `src/input.js`, `src/render.js`, `src/state.js`, `src/ui.js`, `src/main.js`                                     |
| Regresiones                               | `tests/geometry.test.js`, `tests/physics.test.js`, `tests/combat.test.js`, `tests/game-fixture.js`              |

`HIT_ZONES` y `PHYSICS` de `src/balance.js` reúnen los radios, multiplicadores, duración de lesiones, masas, flexión e impulso. Las duraciones se miden en pasos de 1/60 s. Los ángulos se expresan en radianes y las velocidades en píxeles de mundo por paso.

## Cómo probar

1. Inicia Vite con `npx vite --port 5199 --strictPort` y abre el juego en `http://localhost:5199`. Abre `http://localhost:5199/?entrenamiento` para acceder al campo. Si ya hay otro Vite de este proyecto y el bloqueo impide iniciar uno independiente, `--bypass-lock` permite conservar ambos procesos con `--strictPort`.
2. En el campo elige **Sin armadura** y deja **IA activa** desmarcada. Prueba cada región con **Lanzar impacto** y observa la etiqueta junto al daño. Reinicia entre golpes para aislar los efectos. Prueba después con casco y con obstáculos y compara el desgaste y la caída.
3. Activa **Áreas de impacto**, **Puntos y uniones**, **Trayectoria** o **Métricas e IA**. Usa la fuerza de prueba para mover el recorrido a velocidades superiores a las de partida. Con un arma elegida, pulsa **Reiniciar campo**. El viento y los diagnósticos se aplican al cambiarlos.
4. Pliega el panel para comprobar los disparos con ratón, un gesto táctil o **W/S** y **Mayús izq.**. Usa **A/D** para el paso lateral. Para ver la respuesta propia a una herida, activa la IA y deja que el rival acierte. Con **P** o **Esc** puedes volver al menú y continuar la campaña.
5. Ejecuta `npm run check` y `node --test`. Las pruebas cubren el roce entre dos muestras, ambos extremos de una cápsula, la intercepción por cobertura fina, las lesiones y su recuperación, el casco desprendido, una flecha que desprende y recoge una bolsa, una pose estable y 320 pasos bajo un impulso extremo frente a una barricada.

## Resultados y límites

Se completaron dos batallas de campaña con compras y avance, un duelo 3–0 y la primera oleada cooperativa en Chrome. Se probaron pausa, ajustes, táctil horizontal y la recuperación de un guardado previo tras usar el campo. Las pruebas del navegador registraron mensajes de consola y excepciones del juego.

La medición se hizo en Chrome 157.0.8103.52 sin interfaz, en Windows con un Intel Core i7-12700KF. Se emuló una pantalla horizontal de 844 × 390 CSS, DPR 2 y CPU ralentizada 4×. El área interna del lienzo era de 1387 × 780 px. Se midieron intervalos de `requestAnimationFrame` en ventanas de 120 cuadros, o 180 en el campo con las dos cargas combinadas.

| Caso                                                 | P95 entre cuadros | Peor intervalo |
| ---------------------------------------------------- | ----------------: | -------------: |
| Antes, escena de campaña                             |           10,1 ms |        10,2 ms |
| Antes, 240 partículas                                |           10,1 ms |        10,2 ms |
| Después, escena de campaña                           |           10,1 ms |        10,1 ms |
| Después, 240 partículas                              |           10,1 ms |        19,9 ms |
| Después, 48 proyectiles y 240 partículas en el campo |           10,1 ms |        10,2 ms |

El monitor del campo indicó 0,54 ms por paso en la última ventana del caso combinado. Estas cifras corresponden al equipo y a la emulación descritos. Falta validar un teléfono físico y comparar otros navegadores.

El barrido usa la postura al final del paso. Falta modelar el movimiento relativo durante ese mismo paso si una futura arma o personaje lo requiere. El cuerpo usa contactos puntuales con holgura y separación del eje del torso. Pueden solaparse siluetas o tramos intermedios durante una caída en 2D. El contacto con el terreno puede permitir un margen breve de flexión antes de que el solucionador lo corrija. La vista de trayectoria toma el viento y la postura actuales y dibuja la flecha central de una triple.

## Hoja de ruta

- **B.** Definir primero un arco corto y uno largo con alcances, recargas y costes de resistencia distintos. Pasar el arco actual, el virote y la vasija a datos compartidos por disparo, IA y vista previa. Probar la compatibilidad de munición y migrar las piezas existentes sin perder el guardado.
- **C.** Medir duración, aciertos y estamina en una matriz de enfrentamientos con semillas repetibles. Añadir decisiones de recuperación, cobertura y anticipación sobre la máquina de estados actual. Ajustar los perfiles con esas métricas.
- **D.** Reutilizar los contactos y los fragmentos para cuerdas, objetos suspendidos y derribos. Introducir una regla de propagación de fuego con presupuesto de entidades y después revisar señales audiovisuales y accesibilidad.
