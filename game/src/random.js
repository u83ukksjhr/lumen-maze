// Small, fast, fully seeded PRNG (xorshift32). Every procedural choice in Lumen Run comes from
// this generator, so a seed reproduces a maze, its prisms, the patrols and the shot-mode frame.

export function createRandom(seed) {
  let state = (Number(seed) >>> 0) || 0x9e3779b9;
  return function random() {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

export function shuffle(random, list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const value = list[index];
    list[index] = list[swap];
    list[swap] = value;
  }
  return list;
}
