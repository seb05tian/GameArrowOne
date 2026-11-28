import './training.css';
import { AI, FOES } from './balance.js';
import { S } from './state.js';
import { makeTowers, resetWorld, player, makeEnemy, beginBattle } from './game.js';
import { makeField } from './field.js';
import { selectedProjectile, clearInput } from './input.js';
import { gravityOf } from './combat.js';
import { audio } from './audio.js';
import { drawTraining, PARTS } from './training-debug.js';

function openTraining() {
  const panel = document.createElement('details');
  panel.id = 'training';
  panel.open = true;
  panel.innerHTML =
    '<summary>Campo de entrenamiento</summary>' +
    '<div class="training-sheet"><form id="trainingSetup">' +
    '<fieldset><legend>Preparar la ronda</legend><div class="training-fields">' +
    '<label for="trainingTarget">Rival</label><select id="trainingTarget">' +
    FOES.map((foe, i) => '<option value="' + i + '">' + foe.name + '</option>').join('') +
    '</select>' +
    '<label for="trainingWeapon">Arma</label><select id="trainingWeapon">' +
    '<option value="normal">Arco</option><option value="bolt">Ballesta</option><option value="pot">Vasija incendiaria</option></select>' +
    '<label for="trainingArmor">Armadura rival</label><select id="trainingArmor">' +
    '<option value="original">Original</option><option value="none">Sin armadura</option><option value="full">Casco, peto y escudo</option></select>' +
    '<label for="trainingWind">Viento <output id="trainingWindValue" for="trainingWind">0</output></label>' +
    '<input type="range" id="trainingWind" min="-60" max="60" value="0"></div>' +
    '<div class="training-checks"><label><input type="checkbox" id="trainingAI"> IA activa</label>' +
    '<label><input type="checkbox" id="trainingField" checked> Obstáculos</label></div>' +
    '<button class="btn alt" id="trainingReset">Reiniciar campo</button></fieldset></form>' +
    '<fieldset><legend>Impacto de prueba</legend><div class="training-fields">' +
    '<label for="trainingZone">Zona</label><select id="trainingZone">' +
    Object.entries(PARTS)
      .filter(([key]) => key !== 'shield')
      .map(([key, part]) => '<option value="' + key + '">' + part + '</option>')
      .join('') +
    '</select><label for="trainingForce">Velocidad <output id="trainingForceValue" for="trainingForce">42</output></label>' +
    '<input id="trainingForce" type="range" min="18" max="160" value="42"></div>' +
    '<button type="button" class="btn" id="trainingImpact">Lanzar impacto</button></fieldset>' +
    '<fieldset><legend>Diagnóstico</legend><div class="training-checks">' +
    '<label><input type="checkbox" id="trainingBoxes"> Áreas de impacto</label>' +
    '<label><input type="checkbox" id="trainingRig"> Puntos y uniones</label>' +
    '<label><input type="checkbox" id="trainingTrace"> Trayectoria</label>' +
    '<label><input type="checkbox" id="trainingMetrics"> Métricas e IA</label></div>' +
    '<output id="trainingInfo" hidden aria-live="off"></output></fieldset></div>';
  document.body.append(panel);
  const $ = (id) => document.getElementById('training' + id);
  const controls = Object.fromEntries(
    [
      'Target',
      'Weapon',
      'Armor',
      'Wind',
      'AI',
      'Field',
      'Zone',
      'Force',
      'Boxes',
      'Rig',
      'Trace',
      'Metrics',
      'Info',
    ].map((id) => [id, $(id)]),
  );
  let samples = 0;
  let simMs = 0;
  let steps = 0;
  let since = 0;

  const session = {
    contact: null,
    close: () => panel.remove(),
    setInactive(inactive) {
      panel.inert = inactive;
      panel.hidden = inactive;
    },
    monitor: () => controls.Metrics.checked,
    draw: () => drawTraining(controls.Boxes.checked, controls.Rig.checked, controls.Trace.checked, session.contact),
    frame(now, ms, ticks) {
      since ||= now;
      samples++;
      simMs += ms;
      steps += ticks;
      if (now - since < 420) return;
      const enemy = S.chars[1];
      const ia = enemy.dead
        ? 'Caído'
        : enemy.ctrl === 'dummy'
          ? 'Pasiva'
          : enemy.stunned
            ? 'Aturdida'
            : enemy.shield
              ? 'Cubriéndose'
              : enemy.ai.phase === 'draw'
                ? 'Apuntando'
                : 'Recargando';
      const count =
        S.chars.length +
        S.arrows.length +
        S.parts.length +
        S.debris.length +
        S.bags.length +
        S.ravens.length +
        S.field.filter((o) => !o.spent).length +
        S.towers.length;
      const fps = Math.round((samples * 1000) / (now - since));
      controls.Info.value =
        'FPS ' +
        fps +
        ' · Entidades ' +
        count +
        '\nSimulación ' +
        (steps ? (simMs / steps).toFixed(2) : '0.00') +
        ' ms/paso · IA ' +
        ia;
      since = now;
      samples = simMs = steps = 0;
    },
  };
  const wind = () => {
    const value = controls.Wind.valueAsNumber;
    $('WindValue').value = String(value);
    S.windBase = value / 1000;
  };
  function setup() {
    resetWorld();
    S.training = session;
    S.mode = 'training';
    S.wave = 1;
    S.region = 'village';
    S.ravenT = Infinity;
    S.cur = 'normal';
    S.aiErr = AI.aimError;
    S.windKnow = AI.windKnowledge;
    S.shieldSkill = AI.shieldChance;
    session.contact = null;
    wind();
    const index = Number(controls.Target.value);
    const foe = { ...FOES[index] };
    foe.look ??= index;
    if (controls.Armor.value === 'none') foe.helmet = foe.chest = foe.shield = 0;
    if (controls.Armor.value === 'full') {
      foe.helmet = Math.max(foe.helmet, 2);
      foe.chest = Math.max(foe.chest, 3);
      foe.shield = Math.max(foe.shield, 5);
    }
    makeTowers(foe.boss);
    const [left, right] = S.towers;
    const trainingWeapon = { bolt: 'crossbow', pot: 'potter' }[controls.Weapon.value];
    S.chars = [
      player(left, 1, {
        name: 'Tú',
        ctrl: 'mouse',
        kind: trainingWeapon,
        helmet: 0,
        color: '#2b4f9e',
        accent: '#f2c230',
      }),
      makeEnemy(right, foe, 1, controls.AI.checked ? 'ai' : 'dummy'),
    ];
    if (controls.Field.checked) makeField();
    beginBattle('');
  }
  panel.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    audio();
    setup();
    $('Reset').focus({ preventScroll: true });
  });
  panel.addEventListener('focusin', clearInput);
  controls.Wind.addEventListener('input', wind);
  controls.Force.addEventListener('input', () => {
    $('ForceValue').value = controls.Force.value;
  });
  controls.Metrics.addEventListener('change', () => {
    samples = simMs = steps = since = 0;
    controls.Info.hidden = !controls.Metrics.checked;
    controls.Info.value = 'Midiendo la simulación…';
  });
  $('Impact').addEventListener('click', () => {
    if (S.state !== 'play') return;
    audio();
    const [archer, enemy] = S.chars;
    const zone = controls.Zone.value;
    const p = enemy.pts[{ head: 0, torso: 2, arm: 4, leg: 8 }[zone]];
    const speed = controls.Force.valueAsNumber;
    const type = selectedProjectile(archer);
    const vx = zone === 'head' ? 0 : zone === 'torso' ? -speed : speed;
    const dy = zone === 'head' ? speed : 0;
    S.arrows.push({
      owner: archer,
      type,
      state: 'fly',
      t: 0,
      x: p.x - vx * 0.8,
      y: p.y - dy * 0.8 - (zone === 'leg' ? 7 * enemy.s : zone === 'torso' ? 9 * enemy.s : 0),
      vx: vx - S.wind,
      vy: dy - gravityOf(type),
      ang: Math.atan2(dy, vx),
    });
  });
  setup();
}

export { openTraining };
