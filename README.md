# Asedio de Trapo

Juego de arqueros medievales con física de muñeco de trapo (canvas 2D, JavaScript sin frameworks).
Modos: **Campaña** contra la IA y **Duelo** para 2 jugadores en el mismo teclado.

## Requisitos

- Node.js 20 o superior

## Comandos

```bash
npm install       # una vez
npm run dev       # servidor de desarrollo con recarga en caliente
npm run build     # versión de producción en dist/
npm run preview   # sirve dist/ para probarla
npm run lint      # ESLint
npm run format    # Prettier
npm run check     # lint + formato + build (antes de hacer commit)
```

> Con módulos ES, `index.html` ya no se puede abrir con doble clic (`file://`): usa `npm run dev`.
> La carpeta `dist/` sí se puede subir tal cual a cualquier hosting estático (itch.io, GitHub Pages, Netlify).

## Estructura

```
index.html        marcado: canvas, botones y overlay
src/
  main.js         arranque y bucle principal (60 pasos/s fijos)
  config.js       constantes del mundo y enemigos de la campaña
  state.js        estado de la partida, mejoras y munición
  canvas.js       canvas, contexto y escalado a la ventana
  utils.js        rand, clamp, distancia a segmento
  audio.js        efectos de sonido sintetizados (Web Audio)
  ragdoll.js      muñeco de trapo (Verlet) y colisiones
  combat.js       flechas, impactos, armaduras y cuervos
  ai.js           puntería y escudo del enemigo
  input.js        ratón, táctil y teclado
  game.js         flujo de partida (campaña, duelo, rondas) y simulación
  ui.js           menú, tienda, overlay y botones HTML
  render.js       todo el dibujo en canvas
  effects.js      partículas y textos flotantes
  style.css       estilos de la interfaz
```
