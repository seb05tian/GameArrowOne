# Asedio de Trapo

Juego de arqueros medievales con física de muñeco de trapo (canvas 2D, JavaScript sin frameworks).
Modos: **Campaña** contra la IA, **Duelo** al mejor de cinco y **Cooperativo** contra oleadas. Los modos locales usan el mismo teclado.

## Requisitos

- Node.js 20 o superior

## Comandos

```bash
npm install       # una vez
npx vite --port 5199 --strictPort # servidor de desarrollo con recarga en caliente
npm run build     # versión de producción en dist/
npm run preview   # sirve dist/ para probarla
npm run lint      # ESLint
npm run format    # Prettier
npm run check     # lint + formato + build (antes de hacer commit)
node --test       # pruebas del progreso y las estrellas
```

> Abre `http://localhost:5199` después de iniciar Vite.
> La carpeta `dist/` sí se puede subir tal cual a cualquier hosting estático (itch.io, GitHub Pages, Netlify).

En desarrollo, abre `http://localhost:5199/?entrenamiento` para probar el combate con equipo y condiciones configurables. El panel incluye un impacto dirigido por zona y vistas de colisiones, articulaciones, trayectoria y rendimiento. El informe de la etapa describe las pruebas y los parámetros. [Etapa A](docs/etapa-a.md)

## Estructura

```
index.html        marcado: canvas, botones y overlay
src/
  main.js         arranque y bucle principal (60 pasos/s fijos)
  config.js       dimensiones y gravedad del mundo
  balance.js      enemigos, economía, daño, viento y dificultad
  state.js        estado de la partida, mejoras y munición
  progress.js     estrellas y guardado local
  canvas.js       canvas, contexto y escalado a la ventana
  utils.js        rand, clamp, distancia a segmento
  audio.js        música en bucle y efectos sintetizados (Web Audio)
  ragdoll.js      muñeco de trapo (Verlet) y colisiones
  combat.js       flechas, impactos, armaduras y cuervos
  field.js        barricadas, aceite y heno
  ai.js           puntería y escudo del enemigo
  input.js        ratón, táctil y teclado
  game.js         flujo de partida (campaña, duelo, rondas) y simulación
  ui.js           menú, tienda, overlay y botones HTML
  render.js       todo el dibujo en canvas
  effects.js      partículas y textos flotantes
  style.css       estilos de la interfaz
```
