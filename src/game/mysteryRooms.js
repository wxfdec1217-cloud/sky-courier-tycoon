import * as THREE from 'three';
import {hitsObstacle} from './collision.js';
import {block, disk, finish, glow, glowMap, group, light, oval, post, ring, rod} from './mysteryJoinery.js';

const PI = Math.PI;
const gold = '#d9a856', brass = '#9d6741', pale = '#fee3a0', ink = '#261f30';
const dark = '#3d2430', oak = '#754332', honey = '#ac6941', vellum = '#f3dfb1';
const bindings = ['#37536e','#a85746','#435c54','#a37246','#682c46','#54476a'];
const rooms = {
  school: {width: 13, depth: 12, plaster: '#bbc1bd', velvet: '#23606a', glass: '#73e0ff',
    npc: [3.6, -3.35], clue: [0, -5.73], clueHeight: 2.48, build: school},
  library: {width: 14, depth: 13, plaster: '#77637a', velvet: '#593d77', glass: '#b5aefa',
    npc: [-3.55, -2.2], clue: [0, -3.32], clueHeight: 1.42, build: library},
  manor: {width: 13, depth: 11, plaster: '#823943', velvet: '#8b263a', glass: '#ffbd85',
    npc: [3.2, -2.35], clue: [0, -2.52], clueHeight: 1.5, build: manor},
  shop: {width: 11, depth: 10, plaster: '#eed0a1', velvet: '#286b5e', glass: '#6df1cc',
    npc: [-2.95, -2.13], clue: [0, -1.72], clueHeight: 1.68, build: shop},
};

function candle(parent, x, y, z, height = .32) {
  post(parent, brass, x, y + .04, z, .13, .08, true);
  post(parent, gold, x, y + .11, z, .045, .14);
  post(parent, gold, x, y + .19, z, .1, .05);
  post(parent, vellum, x, y + .2 + height / 2, z, .058, height);
  oval(parent, '#ffeba5', x, y + .3 + height, z, .052, .105, .052, true);
  glow(parent,x,y + .316 + height,z + .035,1.68);
}

function books(parent, x, y, z, count) {
  const stack = group(parent, x, y, z);
  for (let i = 0; i < count; i++) {
    const book = group(stack, 0, i * .089, 0, Math.sin(i * 5 + x) * .25);
    block(book, bindings[(i + 2) % bindings.length], 0, .045, 0, .48, .09, .36);
    block(book, vellum, .014, .045, .008, .452, .055, .36);
    for (const offset of [-.15, .15]) block(book, gold, offset, .09, 0, .021, .004, .36);
  }
}

function desk(parent, x, z, width, depth, height = .92) {
  const table = group(parent, x, 0, z);
  block(table, oak, 0, height - .14, 0, width - .12, .19, depth - .1);
  block(table, gold, 0, height - .1, 0, width, .035, depth);
  block(table, honey, 0, height - .044, 0, width + .04, .088, depth + .04);
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const px = side * (width / 2 - .13), pz = end * (depth / 2 - .13);
    post(table, oak, px, height / 2, pz, .087, height, true);
    for (const y of [.09, height - .32]) post(table, brass, px, y, pz, .102, .085);
    oval(table, oak, px, height - .21, pz, .123);
  }
  return table;
}

function chair(parent, x, z, color, angle = PI) {
  const chair = group(parent, x, 0, z, angle);
  for (const side of [-1, 1]) {
    block(chair, oak, side * .31, .29, .29, .072, .58, .072);
    block(chair, oak, side * .31, .59, -.29, .077, 1.18, .077);
    oval(chair, gold, side * .31, 1.18, -.29, .063);
  }
  block(chair, oak, 0, .48, 0, .73, .105, .68);
  block(chair, color, 0, .56, 0, .67, .1, .63);
  block(chair, honey, 0, 1, -.29, .64, .29, .09);
  block(chair, color, 0, 1, -.29, .51, .19, .108);
}

function globe(parent, x, y, z, radius) {
  const stand = group(parent, x, y, z);
  post(stand, oak, 0, .12, 0, radius * .74, .24, true);
  post(stand, gold, 0, .24, 0, radius * .58, .055);
  post(stand, brass, 0, .42, 0, .072, .41);
  const orb = group(stand, 0, .55 + radius, 0);
  orb.rotation.z = -.38;
  oval(orb, '#386283', 0, 0, 0, radius);
  ring(orb, gold, 0, 0, 0, radius * 1.08);
  for (const angle of [0, PI / 3, -PI / 3]) ring(orb, brass, 0, 0, 0, radius).rotation.y = angle;
  for (const offset of [-.48, 0, .48]) {
    ring(orb, gold, 0, radius * offset, 0, radius * Math.sqrt(1 - offset ** 2)).rotation.x = PI / 2;
  }
  post(orb, gold, 0, 0, 0, .04, radius * 2.55);
}

function starMark(parent, x, y, z, radius, color) {
  const star = group(parent, x, y, z);
  disk(star, color, 0, 0, 0, .28 * radius, true);
  for (let i = 0; i < 4; i++) {
    const ray = oval(star, color, 0, 0, 0, radius * .1, i % 2 ? radius * .62 : radius, .013, true);
    ray.rotation.z = PI * i / 4;
  }
}

function roseWindow(parent, x, y, z, radius, glass) {
  const rose = group(parent, x, y, z);
  disk(rose, '#22365f', 0, 0, 0, radius, true);
  ring(rose, gold, 0, 0, 0, radius);
  ring(rose, dark, 0, 0, 0, radius * 1.06);
  ring(rose, gold, 0, 0, 0, radius * .9);
  for (let i = 0; i < 12; i++) {
    const petal = group(rose);
    petal.rotation.z = i * PI / 6;
    oval(petal, i % 2 ? glass : '#f7b685', 0, radius * .56, .019, radius * .12, radius * .3, .014, true);
    rod(petal, gold, [0,0,.05], [radius * .25, radius * .92,.05], radius * .014);
    disk(petal, '#fff4b5', 0, radius * .56, .046, radius * .062, true);
  }
  disk(rose, '#46385f', 0, 0, .064, .29 * radius, true);
  ring(rose, gold, 0, 0, .078, radius * .3);
  starMark(rose, 0, 0, .1, .24 * radius, pale);
  glow(rose,0,0,.125,radius * 3.65);
}

function lancet(parent, x, glass) {
  const window = group(parent, x, 1.5, .025);
  block(window, '#344976', 0, 1.08, .015, 1.86, 2.16, .04, true);
  for (const side of [-1, 1]) {
    block(window, oak, side * .96, 1.1, .06, .145, 2.35, .16);
    block(window, gold, side * .82, 1.05, .07, .04, 2.12, .06);
  }
  for (const col of [-1, 0, 1]) {
    for (let row = 0; row < 3; row++) {
      const tile = block(window, row + col === 1 ? '#ffd5a0' : glass, col * .52, .36 + row * .67, .052, .33, .33, .024, true);
      tile.rotation.z = PI / 4;
      disk(window, '#ffdfae', col * .52, row * .67, .08, .045, true);
    }
  }
  block(window, dark, 0, .02, .07, 2.24, .16, .38);
  block(window, honey, 0, .12, .07, 2.32, .08, .46);
  roseWindow(window, 0, 2.44, .08, .97, glass);
}

function entrance(wall, glass) {
  const door = group(wall, 0, 0, .18);
  block(door, dark, 0, 1.37, 0, 2.59, 2.76, .27);
  disk(door, dark, 0, 2.69, .02, 1.3);
  disk(door, honey, 0, 2.69, .06, 1.14);
  for (const side of [-1, 1]) {
    block(door, oak, .55 * side, 1.35, .139, 1.08, 2.7, .08);
    for (const y of [.62, 1.86]) {
      block(door, honey, .56 * side, y, .18, .84, 1.04, .08);
      block(door, oak, .56 * side, y, .22, .72, .92, .08);
    }
    oval(door, gold, side * .19, 1.26, .31, .078);
    post(door, oak, side * 1.31, 1.38, .06, .132, 2.76);
  }
  block(door, brass, 0, 2.65, .19, 2.45, .1, .11);
  roseWindow(door, 0, 2.86, .24, .67, glass);
}

function shell(parent, width, {plaster, velvet}) {
  block(parent, plaster, 0, 3, -.09, width + .14, 6, .18);
  block(parent, oak, 0, .63, .02, width, 1.27, .072);
  for (const [y, thickness, color] of [[.12,.22,dark],[1.17,.11,honey],[1.26,.052,gold],[5.4,.11,gold],[5.6,.29,oak],[5.86,.25,dark]]) {
    block(parent, color, 0, y, .067, width, thickness, .16);
  }
  const count = Math.round(width / 1.24);
  const spacing = width / count;
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + spacing * (i + .5);
    block(parent, dark, x, .68, .055, spacing - .09, .86, .036);
    block(parent, oak, x, .68, .079, spacing - .21, .74, .023);
    block(parent, velvet, x, 5.06, .013, .26, .26, .035).rotation.z = PI / 4;
  }
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - .2);
    post(parent, oak, x, 3, .13, .21, 6);
    for (const y of [.24, 1.23, 5.3, 5.52]) {
      post(parent, y === 1.23 ? gold : honey, x, y, .13, .27, .15);
    }
  }
}

function rug(parent, x, z, width, depth, velvet) {
  const carpet = group(parent, x, .009, z);
  for (const [i,color] of [dark, gold, velvet, gold, velvet].entries()) {
    block(carpet, color, 0, i * .004, 0, width - i * .102, .005, depth - i * .102);
  }
  for (const side of [-1, 1]) {
    for (let i = .35; i < depth - .28; i += .32) {
      block(carpet, gold, side * (width / 2 - .126), .02, i - depth / 2, .069, .004, .069).rotation.y = PI / 4;
    }
    for (let i = .12; i < width - .07; i += .09) {
      block(carpet, vellum, i - width / 2, .001, side * depth / 2, .043, .006, .14);
    }
  }
}

function flooring(parent, {width, depth, velvet}, id) {
  block(parent, dark, 0, -.13, 0, width + .24, .22, depth + .24);
  const stone = id === 'shop' || id === 'library';
  const colors = stone ? ['#a69381','#b09b86','#ad967c','#a38f7f'] : ['#945d46','#8b583f','#956044','#88533d'];
  const rows = Math.round(depth / (stone ? .77 : .38));
  const cols = Math.round(width / (stone ? .77 : 3.12));
  const dx = width / cols, dz = depth / rows;
  for (let row = 0; row < rows; row++) {
    const offset = !stone && row % 2 ? .5 : 0;
    for (let col = 0; col < cols + offset; col++) {
      const start = Math.max(0, col - offset), end = Math.min(cols, col + 1 - offset);
      const color = colors[(row * row + col * 3 + col * row) % colors.length];
      block(parent, color, dx * (start + end) / 2 - width / 2, -.011, dz * (row + .5) - depth / 2, dx * (end - start) - .01, .022, dz - .01);
      if (stone && row && col) {
        block(parent, ink, dx * col - width / 2, .001, dz * row - depth / 2, .154, .003, .154).rotation.y = PI / 4;
      }
    }
  }
  rug(parent, 0, 0, id === 'manor' ? 5.3 : 2.6, depth - 1.25, velvet);
  for (let row = -1; row <= 1; row++) {
    const seal = group(parent, 0, .033, row * depth * .27);
    seal.rotation.x = -PI / 2;
    ring(seal, gold, 0, 0, 0, .73);
    ring(seal, brass, 0, 0, 0, .61);
    for (let i = 0; i < 4; i++) {
      block(seal, gold, 0, 0, .002, .106, i % 2 ? .67 : .93, .007).rotation.z = i * PI / 4;
    }
  }
}

function cupboard(parent, x, width, rows, apothecary = false) {
  const cabinet = group(parent, x, 0, .19);
  const step = apothecary ? .63 : .47;
  const height = rows * step + .65;
  block(cabinet, dark, 0, height / 2, .025, width, height, .13);
  block(cabinet, oak, 0, .27, .24, width, .54, .48);
  for (const side of [-1, 1]) {
    const px = side * (width / 2 - .07);
    block(cabinet, oak, px, height / 2, .27, .14, height, .54);
    block(cabinet, honey, px, height / 2, .55, .07, height, .035);
    for (const py of [.14, height - .14]) block(cabinet, gold, px, py, .55, .145, .082, .048);
    block(cabinet, honey, side * width / 4, .265, .505, width / 2 - .24, .31, .06);
    oval(cabinet, gold, side * width / 4, .265, .57, .05);
  }
  for (let row = 0; row <= rows; row++) {
    const y = .58 + row * step;
    block(cabinet, oak, 0, y - .043, .32, width, .086, .54);
    block(cabinet, brass, 0, y - .021, .593, width, .033, .019);
    if (row === rows) break;
    const count = Math.floor((width - .31) / (apothecary ? .37 : .118));
    const stride = (width - .31) / count;
    for (let i = 0; i < count; i++) {
      const px = (i - (count - 1) / 2) * stride;
      const variant = (i * 19 + row * 11 + Math.floor(x * x * 33) + i * row) % 17;
      if (apothecary) {
        bottle(cabinet, px, y, .34, variant);
      } else {
        if (variant === 5) continue;
        const h = .245 + variant * .008;
        const z = .33 + .019 * Math.sin(variant * 4.52);
        block(cabinet, bindings[variant % 6], px, y + h / 2, z, stride - .008, h, .327);
        for (const band of [.16,.85]) block(cabinet, gold, px, y + h * band, z + .166, stride * .88, .016, .009);
      }
    }
  }
  block(cabinet, honey, 0, height, .32, width + .11, .14, .67);
  block(cabinet, gold, 0, height + .07, .32, width + .15, .042, .68);
}

function curtains(parent, x, radius, fabric) {
  const panel = group(parent, x, 0, .29);
  rod(panel, brass, [-radius - .5,5.16,0], [radius + .5,5.16,0], .047);
  for (const side of [-1, 1]) {
    oval(panel, gold, side * (radius + .51), 5.16, 0, .107);
    for (let i = -2; i <= 2; i++) {
      const hem = side * (radius + i * .133);
      const tie = side * (radius + .17 + i * .055);
      const depth = i % 2 ? .095 : 0;
      const tone = i % 2 ? fabric : '#5f233b';
      rod(panel, tone, [hem,.15,depth], [tie,2.1,depth], .123);
      rod(panel, tone, [tie,2.1,depth], [hem,5.16,depth], .123);
    }
    oval(panel, gold, side * (radius + .17), 2.08, .055, .28, .093, .21);
    rod(panel, gold, [side * radius,2.08,.16], [side * (radius - .09),1.64,.18], .02);
    post(panel, gold, side * (radius - .09), 1.59, .18, .066, .16, true);
  }
}

function chalkboard(parent) {
  const board = group(parent, 0, 2.48, .21);
  const slate = '#173840';
  block(board, dark, 0, 0, 0, 5.57, 3.17, .16);
  block(board, gold, 0, 0, .086, 5.35, 2.97, .032);
  block(board, slate, 0, 0, .109, 5.27, 2.89, .017, true);
  block(board, honey, 0, -1.53, .175, 5.94, .14, .34);
  block(board, vellum, .65, -1.43, .26, .29, .044, .049);
  block(board, dark, -1.36, -1.39, .2, .36, .12, .16);
  for (const y of [-.435,.435]) block(board, '#466465', 0, y, .124, 4.93, .012, .006);
  // Read down the slate: solar, lunar and stellar registers. Only the marks
  // beyond the gold divider are counted by the astronomy puzzle.
  block(board, brass, -1.33, 0, .126, .021, 2.56, .008);
  disk(board, '#ffd375', -1.98, .872, .13, .182, true);
  for (let i = 0; i < 10; i++) {
    const ray = group(board, -1.98, .872, .13);
    ray.rotation.z = i * PI / 5;
    block(ray, '#ffd375', 0, .284, 0, .034, .106, .01, true);
  }
  disk(board, '#d6eaff', -1.98, 0, .131, .28, true);
  disk(board, slate, -1.86, .061, .135, .242, true);
  starMark(board, -1.98, -.872, .142, .347, '#b6f6e4');
  for (const [row, count] of [4,2,5].entries()) {
    for (let i = 0; i < count; i++) starMark(board, -.85 + i * .696, (1 - row) * .872, .142, .203, '#fff3c1');
  }
}

function school({root, back, props, spec, obstacle}) {
  chalkboard(back);
  for (const side of [-1,1]) {
    lancet(back, side * 4.73, spec.glass);
    const x = side * 2.95;
    for (let row = 0; row < 3; row++) {
      const z = -1.65 + 2.11 * row;
      desk(props, x, z, 2.7, .88);
      for (const seat of [-1,1]) chair(props, x + seat * .655, z + .79, spec.velvet);
      books(props, x + side * .79, .92, z, row + 1);
      block(props, vellum, x - side * .59, .93, z, .573, .012, .46).rotation.y = side * .273;
      post(props, ink, x + side * .18, .99, z - .125, .085, .14);
      rod(props, gold, [x + side * .18,1,z - .125], [x + side * .34,1.38,z - .124], .017);
      obstacle(x,z,2.7,.88);
      for (const seat of [-1,1]) obstacle(x + seat * .655,z + .79,.74,.73);
    }
  }
  globe(props, -4.67, 0, -4.07, .79);
  obstacle(-4.67,-4.07,1.44,1.44);
  // The principal has collected thirteen workbooks from twelve seats.
  const lectern = desk(props, -2.64,-4.07,1.766,.932,1.043);
  books(lectern,-.454,1.043,.052,6);
  books(lectern,.329,1.043,-.063,7);
  block(lectern,vellum,.329,1.678,-.063,.164,.012,.098);
  obstacle(-2.64,-4.07,1.78,.96);
  const orrery = group(root, 0, 4.65, -1.3);
  post(orrery, brass, 0, .646, 0, .032, 1.29);
  oval(orrery, '#ffdc80', 0, 0, 0, .27,.27,.27,true);
  glow(orrery,0,0,.24,2.2);
  for (let i = 0; i < 4; i++) {
    const orbit = group(orrery,0,0,0,i * PI / 3);
    const r = .58 + i * .34;
    orbit.rotation.x = PI / 2 + (i % 2 ? .23 : -.23);
    ring(orbit, gold, 0, 0, 0, r);
    oval(orbit, [honey,'#f9cc96',spec.glass,'#ed886b'][i], r,0,0,.091 + i * .02);
  }
  finish(orrery);
  return (time, solved, camera) => {
    orrery.visible = camera.position.y < 4.13;
    orrery.rotation.y = time * (solved ? .143 : .075);
  };
}

function library({root, back, sides, props, spec, obstacle}) {
  roseWindow(back, 0, 3.73, .23, 1.47, spec.glass);
  for (const side of [-1,1]) {
    for (const distance of [2.91,5.38]) cupboard(back, side * distance, 2.42, 9);
    for (const distance of [-4.65,-2.17,2.17,4.65]) {
      cupboard(sides[side], distance, 2.45, 9);
    }
    const ladder = group(back, 4.13 * side, 0, 1.62);
    ladder.rotation.x = -.22;
    for (const rail of [-.403,.403]) post(ladder, honey, rail, 2.11, 0, .055, 4.22);
    for (let i = 1; i < 12; i++) rod(ladder, brass, [-.4,i * .35,0],[.4,i * .35,0],.047);
    obstacle(4.13 * side,-5.26,.92,.89);
    desk(props, side * 3.83, 1.37, 2.95, 1.43);
    books(props, side * 4.32, .92, 1.47, 5);
    books(props, side * 3.85, .92, 1.05, 3);
    candle(props, side * 3.02, .92, 1.14);
    chair(props, side * 3.39, 2.48, spec.velvet);
    obstacle(side * 3.83,1.37,3,1.45);
    obstacle(side * 3.39,2.48,.74,.73);
  }
  const z = spec.clue[1];
  desk(props, 0, z, 2.6, 1.29, 1.06);
  obstacle(0,z,2.65,1.34);
  const tome = group(props, 0, 1.303, z);
  tome.rotation.x = .29;
  for (const side of [-1,1]) {
    candle(props, side * 1.07, 1.06, z, .547);
    const page = group(tome);
    page.rotation.z = side * .13;
    block(page, '#63304b', side * .402, -.122,0,.811,.192,1.012);
    block(page, vellum, side * .387, 0,0,.753,.121,.956);
    for (let i = 0; i < 9; i++) {
      block(page, oak, side * .39, .063, -.32 + i * .076, .535 - (i % 3) * .051, .005,.019);
    }
    for (const offset of [-.3,.3]) block(page, gold, side * .8, -.062, offset, .121,.296,.144);
  }
  block(tome, '#be4850', .082,.07,.221,.067,.025,.849);
  light(root, '#acbfff', 0, 3.5, -5.37, 12, 6);
}

function bottle(parent, x, y, z, variant) {
  const color = ['#54c6ae','#ba6f88','#849ccb','#dda457','#538f88'][variant % 5];
  const jar = group(parent,x,y,z);
  const radius = .128 + (variant % 3) * .011;
  const height = .205 + (variant % 4) * .035;
  post(jar, color, 0, height / 2, 0, radius, height);
  oval(jar, color, 0, height, 0, radius, .093, radius);
  post(jar, color, 0, height + .088, 0, .069, .133);
  post(jar, gold, 0, height + .144, 0, .087, .037);
  post(jar, oak, 0, height + .183, 0, .061, .056);
  block(jar, vellum, 0, height * .57, radius, radius, .1, .018);
  block(jar, brass, 0, height * .57, radius + .015, .05, .05, .008).rotation.z = PI / 4;
}

function portrait(parent, x, size, facing) {
  const frame = group(parent, x, 3.37, .212);
  frame.scale.setScalar(size);
  for (const [i, color] of [dark, gold, brass, gold, ink].entries()) {
    block(frame,color,0,0,i * .026,2.35 - i * .109,3.05 - i * .109,.06);
  }
  oval(frame, '#923949', 0,0,.142,.87,1.183,.021);
  oval(frame, '#461e37', -.023,0,.168,.786,1.098,.014);
  const figure = group(frame,0,0,.203);
  const hair = x > 0 ? '#c5ab93' : ink;
  oval(figure,'#622436',0,-.627,.006,.69,.436,.014);
  oval(figure,gold,0,-.435,.016,.534,.301,.014);
  oval(figure,dark,0,-.412,.03,.494,.249,.013);
  oval(figure,hair,-facing * .05,.239,.04,.416,.56,.016);
  oval(figure,'#b57f5d',facing * .046,.201,.057,.333,.401,.019);
  oval(figure,hair,-facing * .146,.509,.077,.325,.165,.015).rotation.z = facing * .325;
  if (x < 0) {
    oval(figure,hair,-.224,.692,.056,.21,.201,.034);
    oval(figure,'#8f3a40',.069,.055,.086,.107,.031,.011);
  } else {
    oval(figure,hair,0,.036,.086,.267,.085,.012);
    oval(figure,hair,0,-.039,.084,.192,.137,.01);
  }
  for (const side of [-1,1]) {
    const px = side * .152 + facing * .065;
    block(figure,dark,px,.327,.086,.168,.041,.013).rotation.z = side * .15;
    oval(figure,ink,px,.241,.088,.045,.028,.014);
    block(figure,gold,side * .236,-.626,.062,.49,.026,.011).rotation.z = side * .664;
    for (const y of [-1.31,1.31]) {
      block(frame, pale, side * .97,y,.161,.144,.144,.043).rotation.z = PI / 4;
    }
  }
  block(figure, gold,0,-.78,.098,.191,.191,.018).rotation.z = PI / 4;
  oval(figure,'#71bbc6',0,-.78,.114,.071,.071,.018,true);
}

function stagSeal(parent, x, y, z) {
  const seal = group(parent,x,y,z);
  for (const side of [-1,1]) {
    const antler = group(seal,side * .084,.035,0);
    oval(antler,gold,side * .037,0,0,.084,.039,.018).rotation.z = -side * .36;
    rod(antler,gold,[0,0,0],[0,.091,0],.012);
    rod(antler,gold,[0,.055,0],[side * .063,.112,0],.011);
    rod(antler,gold,[0,.059,0],[-side * .037,.112,0],.011);
    rod(antler,gold,[0,0,0],[-side * .084,-.137,0],.028);
  }
}

function manor({root, back, sides, props, spec, obstacle}) {
  portrait(back,0,1,1);
  curtains(back,0,1.87,'#942440');
  for (const side of [-1,1]) {
    portrait(back,side * 3.25,.57,-side);
    lancet(back,side * 4.99,spec.glass);
    for (const offset of [-3.5,3.5]) {
      lancet(sides[side],offset,spec.glass);
      curtains(sides[side],offset,1.08,spec.velvet);
    }
    chair(props,side * 3.5,1.54,spec.velvet,PI + side * .6);
    obstacle(side * 3.5,1.54,.89,.91);
    const sconce = group(back,side * 2.97,1.69,.39);
    for (const offset of [-.23,0,.23]) {
      candle(sconce,offset,0,0,offset === 0 ? .53 : .35);
      rod(sconce,gold,[0,-.24,0],[offset,.06,0],.03);
    }
    rod(sconce,gold,[0,-.24,0],[0,-.24,-.38],.034);
  }
  globe(props,4.84,0,-3.91,.7);
  obstacle(4.84,-3.91,1.39,1.39);
  const hearth = group(sides[-1],0,0,.146);
  block(hearth,ink,0,.977,.181,3.22,1.955,.29);
  block(hearth,'#ae895d',0,.125,.603,3.59,.248,1.18);
  block(hearth,dark,0,2.054,.437,3.531,.194,.854);
  block(hearth,'#e2ba83',0,1.884,.449,3.389,.155,.798);
  for (const side of [-1,1]) {
    candle(hearth,side * 1.28,2.149,.437);
    for (let j = 0; j < 5; j++) {
      block(hearth,j % 2 ? '#be906e' : '#ac805c',side * 1.32,.38 + j * .324,.447,.55,.31,.77);
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .255;
    const h = .62 + .235 * Math.cos(i * 4);
    oval(hearth,'#ff8229',x,.513,.498,.153,h,.117,true);
    oval(hearth,'#ffda66',x,.494,.572,.103,h * .71,.084,true);
    post(hearth,ink,x,.507,.814,.031,.75);
  }
  obstacle(-5.77,0,1.421,3.6);
  glow(hearth,0,.79,.87,4.26);
  light(root,'#ff9e55',-5.26,1.24,0,9.85,5.52);
  cupboard(sides[1],0,3.43,7);
  const z = spec.clue[1];
  desk(props,0,z,3.73,1.7,1.04);
  obstacle(0,z,3.73,1.7);
  block(props,dark,0,.506,z + .564,3.24,.762,.093);
  for (let i = -2; i <= 2; i++) {
    block(props,oak,i * .626,.512,z + .617,.596,.674,.067);
    block(props,brass,i * .626,.512,z + .656,.286,.286,.022).rotation.z = PI / 4;
  }
  block(props,'#36504b',0,1.05,z,2.253,.023,1.251);
  books(props,-1.339,1.04,z - .413,3);
  candle(props,1.35,1.04,z - .345,.473);
  block(props,vellum,1.082,1.079,z + .233,.658,.014,.465).rotation.y = -.24;
  oval(props,'#ab2432',1.19,1.109,z + .36,.068,.037,.069);
  for (let i = 0; i < 4; i++) {
    block(props,oak,1.03,1.089,z + .12 + i * .046,.375,.005,.012).rotation.y = -.24;
  }
  const casket = group(props,0,1.066,z);
  block(casket,dark,0,.194,0,1.074,.386,.744);
  block(casket,'#872f40',0,.212,0,1.044,.257,.765);
  block(casket,gold,0,.389,0,1.097,.045,.762);
  block(casket,'#60334a',0,.417,0,.947,.016,.634);
  block(casket,vellum,0,.437,0,.747,.023,.501).rotation.y = .138;
  for (let i = 0; i < 6; i++) {
    block(casket,oak,0,.452,(i - 2.5) * .056,.557,.006,.013).rotation.y = .138;
  }
  stagSeal(casket,0,.185,.387);
  const lid = group(root,0,1.488,z - .381);
  block(lid,dark,0,.087,.38,1.114,.181,.776);
  for (const side of [-1,1]) {
    block(casket,gold,side * .38,.2,0,.096,.419,.778);
    block(lid,gold,side * .38,.089,.38,.093,.21,.792);
  }
  block(lid,gold,0,.025,.8,.188,.228,.061);
  disk(lid,ink,0,.001,.839,.041);
  finish(lid,true);
  return (time, solved) => {lid.rotation.x = solved ? -1.5 : 0;};
}

function shop({root,back,sides,props,spec,obstacle}) {
  for (const side of [-1,1]) {
    for (const x of [1.18,3.53]) cupboard(back,side * x,2.32,5,true);
    for (const offset of [-3.28,3.28]) lancet(sides[side],offset,spec.glass);
    cupboard(sides[side],0,3.13,4,true);
    for (const z of [1,2.45]) {
      const x = side * 3.8;
      const crate = group(props,x,0,z);
      block(crate,oak,0,.276,0,1.34,.54,1.227);
      for (const edge of [-1,1]) {
        for (const h of [.14,.396,.642]) {
          block(crate,honey,0,h,edge * .602,1.37,.194,.052);
          block(crate,honey,edge * .664,h,0,.063,.194,1.149);
        }
      }
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const fruit = z === 1 ? (side < 0 ? '#cc4f3b' : '#b4b947') : (side < 0 ? '#ec9e3c' : '#8b568a');
        const height = i || j ? .657 : .83;
        oval(crate,fruit,.374 * i,height,.35 * j,.187,.18,.184);
        oval(crate,'#84a663',.374 * i + .063,height + .167,.35 * j,.083,.043,.051).rotation.z = .275;
      }
      obstacle(x,z,1.38,1.24);
    }
  }
  for (let i = -8; i <= 8; i++) {
    const color = i % 2 ? spec.velvet : vellum;
    block(back,color,i * .55,4.28,.858,.56,.097,1.774).rotation.x = .266;
    block(back,color,i * .55,3.951,1.712,.553,.224,.076);
    oval(back,color,i * .55,3.827,1.717,.276,.187,.043);
  }
  const z = spec.clue[1];
  const counter = group(props,.3,0,z);
  block(counter,oak,0,.516,0,4.224,1.03,1.422);
  block(counter,honey,0,1.06,0,4.466,.126,1.583);
  block(counter,gold,0,.914,0,4.335,.073,1.446);
  for (let i = -2; i <= 2; i++) {
    block(counter,spec.velvet,i * .792,.488,.728,.721,.7,.044);
    block(counter,gold,i * .792,.488,.757,.265,.265,.037).rotation.z = PI / 4;
  }
  obstacle(.3,z,4.48,1.59);
  books(counter,-1.81,1.136,-.088,3);
  for (let i = 0; i < 3; i++) bottle(counter,1.094 + i * .375,1.134,.029,i);
  post(props,brass,0,1.212,z,.275,.176,true);
  post(props,gold,0,1.7,z,.052,.949);
  oval(props,pale,0,2.23,z,.101);
  const scale = group(root,0,2.078,z);
  rod(scale,gold,[-.764,0,0],[.764,0,0],.039);
  const pans = [];
  for (const side of [-1,1]) {
    const pan = group(root,.638 * side,2.078,z);
    for (let i = 0; i < 3; i++) {
      const chain = group(pan,0,0,0,i * PI * 2 / 3);
      rod(chain,gold,[0,0,0],[0,-.617,.271],.012);
    }
    oval(pan,gold,0,-.644,0,.29,.068,.29);
    if (side < 0) bottle(pan,0,-.596,0,0);
    else post(pan,brass,0,-.494,0,.148,.219,true);
    finish(pan);
    pans.push(pan);
  }
  finish(scale);
  return (time,solved) => {
    const tilt = solved ? 0 : .115 + .032 * Math.sin(time * 1.8);
    scale.rotation.z = tilt;
    for (const pan of pans) pan.position.y = 2.078 + Math.tan(tilt) * pan.position.x;
  };
}

function groundShadows(root, obstacles) {
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    color:'#170e21', map:glowMap, opacity:.72, transparent:true, depthWrite:false,
  }),obstacles.length);
  obstacles.forEach(({x,z,w,d,radius},i) => {
    const matrix = new THREE.Matrix4().makeRotationX(-PI / 2);
    matrix.scale(new THREE.Vector3((radius || w) * 3.7 + 1,(radius || d) * 3.7 + 1,1));
    shadows.setMatrixAt(i,matrix.setPosition(x,.045,z));
  });
  root.add(shadows);
}

function atmosphere(root, {depth, glass, clue, clueHeight}) {
  root.add(new THREE.HemisphereLight('#e1eaff','#bea4bd',1.04));
  const key = new THREE.DirectionalLight('#f9e4d0',1.08);
  key.position.set(-5,10,4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:28});
  key.shadow.bias = -.00023;
  key.shadow.normalBias = .017;
  key.shadow.intensity = .52;
  root.add(key,key.target);
  const lantern = light(root,'#ffd199',1.54,3.65,clue[1] + 1.53,25,8);
  light(root,glass,-3.91,3.22,.74,20,7.8);
  light(root,'#ffbe8d',2.57,3.31,depth / 3,21,7.4);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map:glowMap,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  halo.position.set(clue[0],clueHeight + .21,clue[1] + .21);
  halo.scale.set(2.3,2.3,1);
  root.add(halo);
  const dust = new THREE.BufferGeometry();
  const particles = [];
  for (let i = 0; i < 115; i++) {
    particles.push(4.32 * Math.sin(i * 123.45),.45 + 3.853 * (i * .73 % 1),depth * .417 * Math.sin(i * 87.9));
  }
  dust.setAttribute('position',new THREE.Float32BufferAttribute(particles,3));
  const motes = new THREE.Points(dust,new THREE.PointsMaterial({
    map:glowMap,color:'#ffe9ac',size:.069,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  root.add(motes);
  return (time, solved) => {
    lantern.intensity = 25 + .48 * Math.sin(5.3 * time) + .26 * Math.sin(8.5 * time);
    halo.material.opacity = solved ? .24 : .4 + .142 * Math.sin(time * 2.52);
    halo.material.color.set(solved ? '#6ae3cb' : '#ffcb76');
    motes.position.y = .21 * Math.sin(.37 * time);
    motes.rotation.y = Math.sin(.168 * time) * .115;
  };
}

export function createMysteryRoom(id) {
  const spec = rooms[id];
  if (!spec) throw new Error('没有该房间 ' + id);
  const {width,depth,glass,npc,clue,clueHeight} = spec;
  const root = new THREE.Group();
  root.name = 'interior-' + id;
  const floor = group(root);
  const props = group(root);
  const roof = group(root);
  const back = group(root,0,0,-depth / 2);
  const front = group(root,0,0,depth / 2,PI);
  const sides = {};
  const obstacles = [{x:npc[0],z:npc[1],radius:.285}];
  function obstacle(x,z,w,d) {
    obstacles.push({x,z,w:w / 2,d:d / 2});
  }
  shell(front,width,spec);
  shell(back,width,spec);
  entrance(front,glass);
  flooring(floor,spec,id);
  for (const side of [-1,1]) {
    const wall = group(root,side * width / 2,0,0,-side * PI / 2);
    sides[side] = wall;
    shell(wall,depth,spec);
    lancet(front,side * width * .306,glass);
    if (id === 'school') {
      for (const x of [-3.65,0,3.65]) lancet(wall,x,glass);
    }
    if (id === 'library') lancet(wall,0,glass);
  }
  if (id === 'library' || id === 'shop') obstacle(0,-depth / 2 + .417,width - 1,.82);
  if (id !== 'school') {
    for (const side of [-1,1]) {
      obstacle(side * (width / 2 - .38),0,.82,id === 'library' ? depth - 1 : 3.56);
    }
  }
  block(roof,oak,0,6,0,width,.17,depth);
  for (let i = -2; i <= 2; i++) {
    const z = i * depth / 5;
    block(roof,dark,0,5.72,z,width,.44,.25);
    block(roof,brass,0,5.46,z,width,.04,.23);
    for (const side of [-1,1]) {
      const x = side * width / 2;
      rod(roof,oak,[x,4.25,z],[x - side * 2,5.68,z],.126);
      oval(roof,gold,x - side * 1.58,5.401,z,.147);
    }
  }
  const animate = spec.build({root,back,sides,props,spec,obstacle});
  finish(props,true);
  for (const section of [floor,roof,front,back,sides[-1],sides[1]]) finish(section);
  groundShadows(root,obstacles);
  const illuminate = atmosphere(root,spec);
  return {
    root, spawn:[0,depth / 2 - 2.32], door:[0,depth / 2 - .21], npc, clue, clueHeight,
    canWalk(x,z) {
      return Math.abs(x) < width / 2 - .46 && Math.abs(z) < depth / 2 - .46 &&
        !obstacles.some(obstacle => hitsObstacle(x,z,obstacle,.26));
    },
    update(time,camera,solved) {
      const {x,y,z} = camera.position;
      const margin = id === 'school' ? .39 : 1;
      front.visible = z < depth / 2 - .43;
      back.visible = z > -depth / 2 + margin;
      sides[-1].visible = x > -width / 2 + margin;
      sides[1].visible = x < width / 2 - margin;
      roof.visible = y < 5.29;
      animate?.(time,solved,camera);
      illuminate(time,solved);
    },
  };
}
