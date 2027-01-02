// "Type it": words to characters drawn ahead of time. No service, no key: the words are read here.
const oval = (cx, cy, rx, ry, turn = 0, n = 28) => { const c = Math.cos(turn), s = Math.sin(turn); return Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * Math.PI * 2, x = rx * Math.cos(a), y = ry * Math.sin(a); return [cx + x * c - y * s, cy + x * s + y * c]; }); };
const path = (...p) => p;
const line = (color, points, thin) => ({ color, points, ...(thin && { thin: true }) });

// Heads, in a box 100 wide with y down, centred on (50, 40).
const HEADS = {
  cat: [[50, 16], [62, 17], [72, 5], [80, 4], [82, 16], [83, 28], [88, 42], [84, 56], [70, 66], [50, 69], [30, 66], [16, 56], [12, 42], [17, 28], [18, 16], [20, 4], [28, 5], [38, 17], [50, 16]],
  bear: [[50, 14], [64, 16], [70, 6], [82, 5], [88, 16], [83, 27], [88, 42], [82, 58], [66, 68], [50, 69], [34, 68], [18, 58], [12, 42], [17, 27], [12, 16], [18, 5], [30, 6], [36, 16], [50, 14]],
  dog: oval(50, 40, 33, 29), koala: oval(50, 42, 33, 28), panda: oval(50, 40, 35, 30), polar: oval(50, 42, 32, 28), teddy: oval(50, 40, 34, 30), bunny: oval(50, 44, 31, 27), bird: oval(50, 40, 30, 28), frog: [[50, 24], [62, 22], [68, 10], [80, 10], [85, 24], [90, 42], [80, 60], [50, 68], [20, 60], [10, 42], [15, 24], [20, 10], [32, 10], [38, 22], [50, 24]],
};
const extras = {
  cat: (c, accent) => [line(accent, path([23, 20], [24, 10], [32, 18]), true), line(accent, path([77, 20], [76, 10], [68, 18]), true),
    ...[-1, 1].flatMap((s) => [line(c.ink, path([50 + s * 24, 49], [50 + s * 60, 40]), true), line(c.ink, path([50 + s * 24, 56], [50 + s * 60, 59]), true)])],
  bear: (c) => [line(c.soft, path([17, 19], [19, 11], [28, 12]), true), line(c.soft, path([83, 19], [81, 11], [72, 12]), true)],
  koala: (c) => [...[-1, 1].flatMap((s) => [line(c.coat, oval(50 + s * 36, 20, 17, 17)), line(c.accent, oval(50 + s * 38, 19, 8, 8, 0, 12).slice(2, 11), true)]), line(c.ink, path([50, 45], [50, 56]))],
  panda: (c) => [line(c.ink, oval(19, 14, 12, 12)), line(c.ink, oval(81, 14, 12, 12)), ...[-1, 1].flatMap((s) => [line(c.ink, path([50 + s * 14, 29], [50 + s * 24, 38], [50 + s * 24, 50])), line(c.ink, path([50 + s * 14, 30], [50 + s * 22, 48]))]), line(c.ink, path([47, 51], [53, 51]))],
  polar: (c) => [line(c.coat, oval(24, 17, 9, 9)), line(c.coat, oval(76, 17, 9, 9)), line(c.ink, path([46, 50], [54, 50]))],
  teddy: (c) => [...[-1, 1].flatMap((s) => [line(c.coat, oval(50 + s * 30, 14, 13, 13)), line(c.soft, oval(50 + s * 31, 13, 7, 7, 0, 12).slice(0, 13), true)]), line(c.ink, path([47, 49], [53, 49])), line(c.soft, path([50, 72], [50, 92]), true), line(c.soft, path([45, 77], [55, 77]), true), line(c.soft, path([45, 86], [55, 86]), true)],
  dog: (c) => [line(c.ink, oval(15, 40, 9, 22, 0.25)), line(c.ink, oval(85, 40, 9, 22, -0.25))],
  bunny: (c) => [line(c.coat, oval(36, 4, 8, 22, -0.18)), line(c.coat, oval(64, 4, 8, 22, 0.18)), line(c.accent, oval(36, 3, 3, 13, -0.18), true), line(c.accent, oval(64, 3, 3, 13, 0.18), true),
    ...[-1, 1].flatMap((s) => [line(c.ink, path([50 + s * 22, 53], [50 + s * 40, 51]), true)])],
  bird: (c) => [line('mustard', path([43, 45], [57, 45], [50, 56], [43, 45])), line(c.coat, path([46, 14], [43, 3], [50, 10], [56, 0], [55, 13]))],
  frog: () => [],
};
// What is under the head: sitting, crouched to pounce, and rolled over with its paws up.
const limbs = (c, ls) => ls.map((l, i) => (i && c.limb && l.color === c.coat ? { ...l, color: c.limb } : l));   // all but the body
const POSES = {
  sit: (c) => [line(c.coat, oval(50, 80, 23, 19)), line(c.soft, oval(50, 82, 10, 12)), line(c.coat, oval(36, 97, 10, 6)), line(c.coat, oval(64, 97, 10, 6)), line(c.coat, path([70, 90], [88, 90], [96, 78], [92, 64], [99, 58]))],
  pounce: (c) => [line(c.coat, oval(74, 76, 28, 16, -0.18)), line(c.coat, oval(28, 88, 12, 6, -0.3)), line(c.coat, oval(50, 95, 12, 6)), line(c.coat, oval(92, 94, 10, 7)), line(c.coat, path([98, 70], [108, 54], [104, 38], [112, 28]))],
  wave: (c) => [line(c.coat, oval(50, 80, 22, 19)), line(c.coat, oval(38, 98, 9, 6)), line(c.coat, oval(62, 98, 9, 6)), line(c.coat, path([32, 76], [14, 68], [8, 50])), line(c.soft, oval(8, 48, 7, 7)), line(c.coat, path([70, 90], [90, 86], [94, 70]))],
};
const COATS = { tomato: 'mustard', mustard: 'bone', leaf: 'bone', sky: 'bone', plum: 'pink', pink: 'bone', bone: 'mustard', liquorice: 'bone', grey: 'snow', brown: 'bone', snow: 'bone' };
const USUAL = { cat: ['mustard', 'tomato', 'liquorice', 'bone', 'plum'], dog: ['bone', 'mustard'], bear: ['brown', 'liquorice'], bunny: ['bone', 'pink'], bird: ['sky', 'mustard'], frog: ['leaf'], koala: ['grey'], panda: ['snow'], polar: ['snow'], teddy: ['brown', 'mustard'] };

export function toy(kind, coat, pose = 'sit', mirror = false) {
  const c = { coat, soft: COATS[coat], ink: coat === 'liquorice' ? 'bone' : 'liquorice', accent: coat === 'pink' ? 'tomato' : 'pink' };
  if (kind === 'panda') Object.assign(c, { limb: 'liquorice', soft: coat });
  // The head comes first, so the face is on it.
  const lines = [line(coat, HEADS[kind]), ...(pose === 'face' ? [] : limbs(c, POSES[pose](c).slice(0, pose === 'face' || /cat|dog|bunny|bird|frog/.test(kind) ? undefined : -1))), ...extras[kind](c, c.accent).map((l) => (pose === 'face' && l.color === c.ink && l.thin ? { ...l, points: [l.points[0], l.points[1].map((v, i) => v + (l.points[0][i] - v) * 0.3)] } : l))];
  return mirror ? lines.map((l) => ({ ...l, points: l.points.map(([x, y]) => [100 - x, y]) })) : lines;
}
const ball = (coat) => [line(coat, oval(50, 72, 28, 28)), line(COATS[coat], path([26, 66], [44, 54], [70, 60]), true), line(COATS[coat], path([26, 82], [50, 70], [74, 80]), true), line(COATS[coat], path([40, 94], [60, 84], [76, 88]), true), line(coat, path([72, 94], [92, 100], [110, 94], [122, 100]), true)];

const KINDS = { cat: 'cat|kitten|kitty|kitties', dog: 'dog|pupp(?:y|ies)|pup', bunny: 'bunn(?:y|ies)|rabbit', bear: 'bear|teddy', bird: 'bird|chick|duckling', frog: 'frog|toad', koala: 'koala', panda: 'panda', polar: 'polar', teddy: 'teddy|teddies' };
const COLOURS = { tomato: 'red', mustard: 'orange|yellow|ginger|gold', leaf: 'green', sky: 'blue', plum: 'purple', pink: 'pink', bone: 'cream|beige', liquorice: 'black|dark', grey: 'gr[ae]y', brown: 'brown|tan', snow: 'white|snowy' };
const NUMBERS = { one: 1, a: 1, an: 1, two: 2, pair: 2, couple: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, group: 3, few: 3, some: 3, litter: 4 };
const WEAR = { crown: 'crown', 'top ?hat': 'tophat', 'party|birthday': 'party', 'sunglasses|shades': 'shades', glasses: 'glasses', 'bow ?tie|bow': 'bow', tie: 'tie', flower: 'flower', 'mo?ustache': 'moustache', shoes: 'shoes' };
const has = (text, words) => new RegExp(`\\b(?:${words})(?:e?s)?\\b`).test(text);
export const CAN = 'cats, dogs, bunnies, bears, polar bears, pandas, koalas, teddy bears, birds, frogs and balls';

// Returns [{ size, lines, stickers }], or null when nothing in the words is known.
export function read(words) {
  const t = words.toLowerCase(), named = Object.keys(KINDS).filter((k) => has(t, KINDS[k])), balls = has(t, 'ball|yarn|wool');
  // "panda bear" is a panda, not a panda and a bear
  const kinds = named.filter((k) => k !== 'bear' || !has(t, '(?:koala|panda|polar|teddy) bear'));
  if (!kinds.length && !balls) return null;
  const counted = t.match(/\b(\d+|one|two|three|four|five|six|seven)\b/) ?? t.match(/\b(pair|couple|group|few|some|litter)\b/);
  const plural = /\b(cats|kittens|kitties|dogs|puppies|pups|bunnies|rabbits|bears|birds|chicks|ducklings|frogs|toads|koalas|pandas|teddies|teddys)\b/.test(t);
  const count = Math.max(1, Math.min(7 - (balls ? 1 : 0), counted ? Number(counted[1]) || NUMBERS[counted[1]] : plural ? 3 : 1));
  const colours = Object.keys(COLOURS).filter((c) => has(t, COLOURS[c]));
  const face = has(t, 'face|head'), size = face ? 'big' : has(t, 'tiny|little|small|baby|mini') || has(t, 'kitten|kitties|pupp(?:y|ies)|duckling|chick') ? 'small' : has(t, 'big|large|giant|huge') ? 'big' : 'medium';
  const playing = has(t, 'play|playing|pounce|pouncing|jump|jumping|together|chasing');
  const pose = face ? 'face' : has(t, 'wave|waving|hello') ? 'wave' : has(t, 'pounce|pouncing|jump|jumping|chasing') ? 'pounce' : has(t, 'sit|sitting') ? 'sit' : null;
  const stickers = Object.entries(WEAR).filter(([w]) => has(t, w)).map(([, s]) => s);
  const cast = kinds.length ? Array.from({ length: Math.max(count, kinds.length) }, (_, i) => {
    const kind = kinds[i % kinds.length], coat = colours.length ? colours[i % colours.length] : USUAL[kind][Math.floor(i / kinds.length) % USUAL[kind].length];
    const p = pose ?? (playing ? ['pounce', 'wave', 'sit'][i % 3] : 'sit');
    return { size, stickers, eyes: kind !== 'frog', lines: toy(kind, coat, p, playing ? i % 2 === 1 || (count === 2 && i === 1) : false) };
  }) : [];
  if (balls || (playing && cast.length > 1 && cast.length < 7)) cast.splice(Math.ceil(cast.length / 2), 0, { size: 'tiny', stickers: [], lines: ball(kinds.length ? 'sky' : colours[0] ?? 'tomato') });
  return cast.slice(0, 7);
}
