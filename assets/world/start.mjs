// Puts the world together, part by part. The page asks for it once it knows that things may move.
import { createWorld } from './engine.mjs';
import { seen } from './gl.mjs';
import { scramble } from './letters.mjs';
import { createSound } from './sound.mjs';
import mountain from './mountain.mjs';
import dome from './dome.mjs';
import snow from './snow.mjs';
import crystals from './crystals.mjs';
import { points } from './crystals.mjs';
import rings from './rings.mjs';
import room from './room.mjs';
import grains from './grains.mjs';
import { ready } from './grains.mjs';

const rest = () => new Promise((go) => setTimeout(go));
/** Null if the browser can't draw it. first() is called as soon as the mountains can be shown, the rest follows in small steps. */
export async function begin(canvas, { small, model, first }) {
  const world = createWorld(canvas, { small }); if (!world) return null;
  const him = model ? ready(model).then(() => true, () => false) : false;
  for (const part of [mountain, dome, snow]) { if (!await world.grow(part, rest)) return null; await rest(); }
  first(world);
  for (const part of [rings, room, crystals]) { if (!await world.grow(part, rest)) return null; await rest(); }
  const robot = await him ? await world.grow(grains, rest) : null;
  return { world, robot };
}
export { createSound, points, scramble, seen };
