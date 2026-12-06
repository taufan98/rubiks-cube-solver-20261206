// A Rubik's Cube solver for rubiks-cube-solver-01: Herbert Kociemba's two-phase algorithm as cubejs 1.3.2
// implements it (cube.mjs, twophase.mjs; MIT, see NOTICE), run three times per cube, once per choice of U/D axis
// (the cube re-oriented so U/D is U/D, F/B, or R/L), with a fixed node budget per run, keeping the shortest
// solution. Deterministic: the search counts nodes, never the clock, so two runs write the same bytes.
//
// The house baseline takes the first solution of at most 22 moves in one orientation; searching on for shorter
// solutions in three orientations finds 18-20 moves on the practice set (baseline: 22 everywhere).
// Budget: 10,000,000 nodes per orientation, 30,000,000 per cube, about 15 seconds for a set of 10 locally,
// inside the 60-second wall with headroom. A cube that finds no solution in budget falls back to the first
// solution of at most 22 moves, as the baseline does.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const NODES_PER_AXIS = 10000000;
const MAX_LENGTH = 22;

const FACES = 'URFDLB';

// Whole-cube rotations, as facelet-position permutations plus face maps, derived from the net geometry in
// program/scorer/checker/cube.mjs's header: a rotation maps each facelet (face, row, col) to a new facelet, and
// renames each colour by the face map so the centres match their faces again (a valid Kociemba facelet string).
// rotX turns the cube about the R axis (U->F, F->D, D->B, B->U); rotY about the U axis (F->R, R->B, B->L, L->F);
// rotZ, the rotation about the F axis, is x . y . x^-1.
function table(fn) {
  const pos = new Array(54);
  const face = new Array(6);
  for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const [df, dr, dc] = fn(f, r, c);
    pos[9 * f + 3 * r + c] = 9 * df + 3 * dr + dc;
    if (r === 1 && c === 1) face[f] = df;
  }
  return { pos, face };
}
const mapX = (f, r, c) => [[2, r, c], [1, 2 - c, r], [3, r, c], [5, 2 - r, 2 - c], [4, c, 2 - r], [0, 2 - r, 2 - c]][f];
const mapY = (f, r, c) => [[0, 2 - c, r], [5, r, c], [1, r, c], [3, c, 2 - r], [2, r, c], [4, r, c]][f];
const rotX = table(mapX);
const rotY = table(mapY);
const invert = (a) => {
  const o = new Array(a.length);
  for (let i = 0; i < a.length; i++) o[a[i]] = i;
  return o;
};
// compose(A, B): apply B first, then A.
const compose = (A, B) => ({ pos: B.pos.map((p) => A.pos[p]), face: B.face.map((f) => A.face[f]) });
const rotXi = { pos: invert(rotX.pos), face: invert(rotX.face) };
const rotZ = compose(rotX, compose(rotY, rotXi));

const IDENTITY = { pos: Array.from({ length: 54 }, (_, i) => i), face: [0, 1, 2, 3, 4, 5] };
const ROTATIONS = [IDENTITY, rotX, rotZ];

/** The facelet string of the cube rotated by `rot` (identity when rot is IDENTITY). */
function rotateFacelets(s, rot) {
  if (rot === IDENTITY) return s;
  const tmp = new Array(54);
  for (let i = 0; i < 54; i++) tmp[rot.pos[i]] = s[i];
  return tmp.map((ch) => FACES[rot.face[FACES.indexOf(ch)]]).join('');
}

/** Moves on the rotated cube, mapped back to moves on the original cube. */
function unrotateMoves(moves, rot) {
  if (rot === IDENTITY) return moves;
  const fi = invert(rot.face);
  return moves.map((m) => fi[(m / 3) | 0] * 3 + (m % 3));
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = null;
  for (const rot of ROTATIONS) {
    const oriented = Cube.fromFacelets(rotateFacelets(facelets, rot));
    const { moves } = solve(oriented, { maxLength: MAX_LENGTH, nodes: NODES_PER_AXIS, first: false });
    if (moves !== null && (best === null || moves.length < best.length)) best = unrotateMoves(moves, rot);
  }
  if (best === null) {
    const { moves } = solve(cube, { maxLength: MAX_LENGTH, first: true });
    best = moves ?? [];
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
