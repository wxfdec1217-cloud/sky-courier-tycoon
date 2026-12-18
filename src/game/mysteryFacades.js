import {baseStone, bronze, clock, gold, ink, iron, lamp, limestone, marble, slate, tau, timber, wood} from './mysteryMasonry.js';

const azure = '#87c4e6', peach = '#ffc081', honey = '#ffe6a8';
const towers = '#605572';
const palettes = {
  library: {plaster: '#b2a5ac', frame: '#7a6571', roof: '#50456c', height: 7.9},
  school: {plaster: '#e2c5a0', frame: '#714047', roof: '#36606d', height: 6.65},
  shop: {plaster: '#ecc19a', frame: '#643539', roof: '#873e4e', height: 5.64},
  manor: {plaster: '#cbc0b5', frame: '#655569', roof: '#344066', height: 7.3},
};

// In local coordinates the front elevation is z = 0. A round-headed opening
// uses a straight jamb and a half ellipse so the masonry and glass meet.
function archedPanel(p, width, height, rise, color, lit = false) {
  p.form('box', color, [0, height / 2, 0], [width, height, .055], null, lit);
  p.form('glass', color, [0, height, 0], [width / 2, rise, .055], null, lit);
}

function windowBay(p, width, height, color, tall = false) {
  const r = width / 2, rise = r * (tall ? 1.6 : 1);
  archedPanel(p.at(0, 0, .038), width + .2, height, rise + .1, ink);
  archedPanel(p.at(0, 0, .075), width, height, rise, color, true);
  p.box(timber, 0, height / 2, .121, width * .064, height, .057);
  for (const dy of [height * .55, height]) p.box(timber, 0, dy, .117, width, .05, .058);
  p.form('arch', bronze, [0, height, .121], [r, rise, .52]);
  p.form('arch', marble, [0, height, .13], [r + .11, rise + .11, 1.14]);
  for (const side of [-1, 1]) {
    p.box(marble, side * (r + .11), height / 2, .104, .112, height, .17);
    p.beam(timber, [side * r * .74, height + rise * .69, .118], [0, height, .118], .032);
    if (!tall && width > .93) {
      const trim = p.at(side * .48 * r, height * .55, .153);
      for (const dir of [-1, 1]) {
        trim.beam(bronze, [0, .188, 0], [dir * .13, 0, 0], .026);
        trim.beam(bronze, [0, -.188, 0], [dir * .13, 0, 0], .026);
      }
      trim.form('box', '#db8c4f', [0, 0, .016], [.107, .107, .032], [0, 0, Math.PI / 4], true);
    }
    if (tall) {
      p.box(iron, side * r * .52, height * .5, .108, .024, height, .055);
      for (let i = 0; i < 4; i++) {
        const y = (i + .5) * height / 4;
        p.form('box', i % 2 ? '#dd876e' : '#8baecc', [side * r * .5, y, .128], [.175, .175, .012], [0, 0, Math.PI / 4], true);
      }
    }
  }
  p.box(marble, 0, -.025, .092, width + .53, .13, .35);
  p.box(limestone, 0, -.127, .055, width + .32, .075, .25);
}

function door(p, color) {
  archedPanel(p.at(0, 0, .04), 2.68, 2.05, 1.33, baseStone);
  archedPanel(p.at(0, 0, .095), 2.22, 2.05, 1.11, iron);
  archedPanel(p.at(0, 0, .154), 2, 2.05, 1, color);
  for (let i = -4; i <= 4; i++) {
    const x = .216 * i;
    const h = 2.05 + Math.sqrt(1 - x * x);
    p.box(i ? timber : bronze, x, h * .5, .188, i ? .014 : .05, h, .025);
  }
  for (const side of [-1, 1]) {
    p.box(marble, side * 1.177, 1, .18, .292, 2.04, .34);
    for (const y of [.18, 1.94]) p.box(limestone, side * 1.168, y, .22, .41, .23, .45);
    for (const y of [.41, 1.73]) {
      p.box(iron, side * .63, y, .214, .73, .083, .054);
      p.box(bronze, side * .26, y, .25, .113, .113, .044, [0, 0, Math.PI / 4]);
      for (let j = 0; j < 3; j++) p.post(gold, side * (.46 + j * .21), y, .251, .025, .047);
    }
    p.box(gold, side * .164, 1.17, .228, .118, .118, .053, [0, 0, Math.PI / 4]);
    p.form('ring', gold, [side * .164, 1.047, .28], [.093, .128, .265]);
    lamp(p.at(side * 1.58, 0, .5), 2.05);
    p.box(iron, side * 1.58, 2.463, .28, .07, .07, .54);
  }
  for (let i = 0; i < 15; i++) {
    const a = (i + .5) * Math.PI / 15;
    const key = i === 7;
    p.box(key ? gold : i % 2 ? limestone : marble, 1.2 * Math.cos(a), 2.05 + 1.2 * Math.sin(a), .182,
      key ? .47 : .29, .236, key ? .46 : .32, [0, 0, a]);
  }
  p.form('arch', gold, [0, 2.05, .224], [1.005, 1.005, .74]);
  p.form('ring', bronze, [0, 2.333, .24], [.365, .365, .45]);
  p.form('star', honey, [0, 2.333, .274], [.298, .298, .022], null, true);
  p.glow('#ffaf54', 0, .033, 1, 6.5, .41, true);
}

function pitchedRoof(p, color, width, depth, rise) {
  const half = depth / 2, length = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    const rotation = [side * angle, 0, 0];
    p.box(color, 0, rise / 2, side * half / 2, width, .225, length, rotation);
    p.box(timber, 0, -.147, side * (half - .083), width + .06, .23, .22);
    p.box(gold, 0, -.078, side * (half + .04), width + .08, .04, .047);
    for (let row = 1; row < 11; row++) {
      const t = row / 11;
      p.box(color, 0, t * rise + .15, side * (1 - t) * half, width, .11, .081, rotation);
    }
    for (let i = -4; i <= 4; i++) {
      p.box(i % 4 ? color : bronze, i * width / 8, rise / 2 + .124, side * half / 2, .085, .166, length, rotation);
    }
  }
  p.box(bronze, 0, rise + .12, 0, width + .1, .17, .21);
}

function spire(p, color, r, h) {
  p.post(bronze, 0, 0, 0, r + .045, .145);
  p.post(color, 0, h / 2, 0, r, h, 'spire');
  for (const t of [.12, .47, .77]) p.post(color, 0, h * t, 0, r * (1 - t) + .04, .076);
  for (let i = 0; i < 10; i++) {
    const a = tau * i / 10;
    p.beam(i % 2 ? color : bronze, [0, h, 0], [Math.sin(a) * r, 0, Math.cos(a) * r], .04);
  }
  p.post(bronze, 0, h + .268, 0, .034, .7);
  p.post(gold, 0, h, 0, .135, .185);
  p.form('ball', gold, [0, h + .544, 0], [.097, .135, .097]);
}

function schoolBelfry(p) {
  p.box(marble, 0, 4.05, 0, 3.15, 8.1, 3.15);
  for (const height of [.234, 3.45, 6.45, 7.96]) p.box(limestone, 0, height, 0, 3.44, .265, 3.44);
  for (let i = 0; i < 4; i++) {
    const face = p.at(0, 0, 0, i * Math.PI / 2).at(0, 0, 1.578);
    clock(face.at(0, 5.044, .132), 1.106);
    for (const side of [-1, 1]) {
      face.box(wood, side * 1.389, 4.07, .022, .15, 7.408, .136);
      windowBay(face.at(side * .616, .86, 0), .61, 1.54, honey);
      for (let j = 0; j < 5; j++) face.box(timber, side * .61, 6.83 + j * .175, .083, .825, .1, .16, [.42, 0, 0]);
    }
  }
  p.post('#467879', 0, 8.53, 0, 2.34, 1.14, 'taper');
  p.post(gold, 0, 9.103, 0, 1.57, .143);
  p.post(ink, 0, 9.704, 0, 1.02, 1.23);
  for (let i = 0; i < 10; i++) {
    const a = tau * i / 10;
    p.post(marble, 1.15 * Math.sin(a), 9.704, 1.15 * Math.cos(a), .098, 1.25);
  }
  spire(p.at(0, 10.34, 0), '#377373', 1.74, 3.48);
}

function roseWindow(p, radius) {
  const r = radius;
  p.form('post', ink, [0, 0, .034], [r, .165, r], [Math.PI / 2, 0, 0]);
  for (const ring of [1, .868, .297]) {
    p.form('ring', ring === 1 ? marble : gold, [0, 0, .164], [r * ring, r * ring, .99]);
  }
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12, x = Math.sin(a) * r, y = Math.cos(a) * r;
    p.form('ball', [azure, '#ec9e9d', '#f5cd96'][i % 3], [x * .56, y * .56, .13], [.111 * r, .244 * r, .04], [0, 0, -a], true);
    p.form('ball', gold, [x * .935, y * .935, .175], [.047, .047, .07]);
  }
  p.form('star', honey, [0, 0, .188], [r * .30, r * .30, .083], null, true);
  p.glow(azure, 0, 0, .34, r * 4, .195);
}

function libraryFront(p) {
  p.box(limestone, 0, 4.06, .15, 4.44, 8.12, .336);
  p.form('gable', limestone, [0, 8.109, -1.23], [4.45, 3.298, 3.091]);
  const gable = p.at(0, 8.072, -1.42, Math.PI / 2);
  pitchedRoof(gable, '#585076', 3.95, 5.24, 3.35);
  const face = p.at(0, 0, .328);
  roseWindow(face.at(0, 5.86, 0), 1.745);
  face.form('star', gold, [0, 8.73, .1], [.424, .684, .12]);
  door(face, '#553344');
  for (const side of [-1, 1]) {
    for (const x of [2.16, 5.88]) {
      const buttress = p.at(side * x, 0, .235);
      buttress.box(marble, 0, 4, 0, .511, 8, .68);
      for (const h of [.245, 1, 4.076, 7.908]) buttress.box(limestone, 0, h, 0, .656, .176, .788);
      spire(buttress.at(0, 8.12, 0), slate, .574, 1.55);
    }
    for (const x of [3.34, 4.801]) {
      windowBay(p.at(side * x, .937, 0), .95, 1.493, azure, true);
      windowBay(p.at(side * x, 4.701, 0), .973, 1.728, honey, true);
    }
  }
}

function manorFront(p) {
  door(p, '#46344a');
  for (const side of [-1, 1]) {
    const tower = p.at(side * 5.04, 0, -.844);
    tower.post(limestone, 0, 4.374, 0, 1.557, 8.748);
    for (const h of [.4, 3.75, 7.255, 8.408, 8.801]) {
      tower.post(h === 8.801 ? bronze : towers, 0, h, 0, 1.696, .226);
    }
    for (let i = 0; i < 10; i++) {
      const face = tower.at(0, 0, 0, tau * (i + .5) / 10).at(0, 0, 1.476);
      face.box(marble, 0, 8.048, 0, .533, .672, .302);
      if (i === 4 || i === 5 || i === 3 || i === 6) continue;
      for (const h of [1.14, 4.72]) windowBay(face.at(0, h, 0), .468, 1.467, i % 2 ? peach : '#785a72');
    }
    spire(tower.at(0, 8.94, 0), '#363d68', 1.857, 4.62);
    for (const x of [1.94, 3.13]) {
      p.post(marble, side * x, 1.83, .392, .176, 3.52);
      for (const h of [.24, 3.458]) p.box(limestone, side * x, h, .392, .526, .34, .561);
    }
    const bay = p.at(side * 2.57, 4.18, 0);
    windowBay(bay, 1.07, 1.814, peach, true);
    p.box('#682736', side * 2.458, 2.26, .483, .707, 1.995, .09);
    const crest = p.at(side * 2.458, 2.127, .556);
    // Twin stag seal repeated on the mayor's private ledger.
    for (const dir of [-1, 1]) {
      crest.beam(gold, [0, -.32, 0], [.124 * dir, .067, 0], .087);
      crest.beam(gold, [.124 * dir, .067, 0], [.27 * dir, .039, 0], .074);
      crest.beam(gold, [.124 * dir, .067, 0], [.118 * dir, .304, 0], .034);
      for (const t of [.17, .292]) {
        crest.beam(gold, [.124 * dir, t, 0], [.24 * dir, t + .123, 0], .026);
        crest.beam(gold, [.124 * dir, t, 0], [.051 * dir, t + .131, 0], .026);
      }
    }
    crest.form('star', gold, [0, -.406, .01], [.128, .17, .056]);
  }
  p.box(towers, 0, 3.701, .497, 7.18, .232, 1.32);
  p.box(gold, 0, 3.815, .497, 7.22, .053, 1.35);
  for (let i = -13; i <= 13; i++) {
    p.post(i % 3 ? iron : bronze, i / 4, 4.112, 1.097, .036, .601);
  }
  p.box(iron, 0, 4.406, 1.096, 6.692, .071, .103);
  windowBay(p.at(0, 4, 0), 2.024, 1.952, honey);
  p.form('gable', towers, [0, 7.332, 0], [5.84, 1.644, 1.075]);
  for (const side of [-1, 1]) p.beam(marble, [0, 9, .554], [side * 3.012, 7.36, .554], .19, .33);
  p.form('star', gold, [0, 7.997, .613], [.631, .627, .19]);
}

function stripedCanopy(p, width, depth) {
  const stripes = 9;
  for (let i = 0; i < stripes; i++) {
    const tint = i % 2 ? '#ffe2b8' : '#a93d54';
    const x = (i - (stripes - 1) / 2) * width / stripes;
    let prev = [x, 0, 0];
    for (let j = 1; j <= 6; j++) {
      const t = j / 6, next = [x, -(1 - Math.cos(t * 1.2)) * .679, depth * Math.sin(t * 1.2)];
      p.beam(tint, prev, next, width / stripes + .003, .051);
      prev = next;
    }
    p.form('glass', tint, prev, [width / stripes / 2, .253, .047], [0, 0, Math.PI]);
  }
}

function marketTray(p, color, bottles = false) {
  p.box(wood, 0, .36, 0, 1.42, .69, .689);
  for (let i = 0; i < 7; i++) p.box(timber, (i - 3) * .202, .35, .352, .02, .67, .027);
  for (const y of [.085, .686]) p.box('#b87846', 0, y, .376, 1.48, .109, .074);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    const x = (i - 2.5) * .221, z = (j - 1) * .219;
    if (bottles) {
      const c = ['#458f85', '#59718e', '#884267'][i % 3];
      p.post(c, x, .863, z, .092, .308, 'taper');
      p.post(gold, x, 1.033, z, .046, .109);
    } else {
      p.form('ball', i % 2 ? color : '#ed9d4b', [x, .811, z], [.116, .135, .116]);
      p.post('#679366', x, .961, z, .034, .057);
    }
  }
}

function shopFront(p) {
  door(p, wood);
  for (const side of [-1, 1]) {
    const stall = p.at(side * 3.994, 0, 0);
    stall.box(wood, 0, 1.66, 0, 3.684, 1.988, .396);
    for (let j = -1; j <= 1; j++) windowBay(stall.at(j * 1.134, .931, .216), .798, 1.034, honey);
    stripedCanopy(stall.at(0, 2.995, .127), 4.05, 1.519);
    for (const dir of [-1, 1]) {
      marketTray(stall.at(dir * .793, 0, .819), '#df5443', dir === side);
      stall.box(timber, dir * 1.91, 1.522, 0, .165, 3.01, .201);
      stall.beam(wood, [dir * 1.871, 1.667, .03], [dir * 1.871, 2.541, 1.459], .067);
    }
    for (const x of [1.465, 4.578]) windowBay(p.at(side * x, 3.72, .102), 1.08, 1.024, peach);
    const dormer = p.at(side * 3.268, 5.619, -.678);
    dormer.box('#e2ad86', 0, .658, -.698, 2.183, 1.329, 1.529);
    dormer.form('gable', '#dbb18e', [0, 1.32, -.676], [2.183, 1.126, 1.518]);
    pitchedRoof(dormer.at(0, 1.29, -.786, Math.PI / 2), '#8f4856', 2.476, 2.538, 1.267);
    windowBay(dormer.at(0, .251, .083), .913, .663, honey);
  }
}

function timberwork(p, h) {
  for (const x of [-6, -3, 0, 3, 6]) p.box(timber, x, (h + 3.453) / 2, .054, .165, h - 3.453, .244);
  for (const x of [-6, -3, 3, 6]) {
    p.beam(timber, [x, h - .12, .071], [x - Math.sign(x) * .815, h - 1.02, .071], .116, .19);
  }
}

function schoolFront(p) {
  door(p, '#45606b');
  for (const x of [-2.847, 2.87, 4.897]) windowBay(p.at(x, .934, 0), 1.225, 1.619, honey);
  for (const x of [-1.459, 1.459, 4.45]) windowBay(p.at(x, 4.084, .083), 1.473, 1.368, peach);
  schoolBelfry(p.at(-5, 0, -.876));
}

export function createFacade(p, id) {
  const {plaster, frame, roof, height} = palettes[id];
  p.box(plaster, 0, height / 2 - .075, -3.86, 12.22, height + .15, 7.72);
  p.box(baseStone, 0, .241, -3.86, 12.467, .681, 7.894);
  for (const h of [.614, 3.448, height - .15]) {
    p.box(h === .614 ? limestone : frame, 0, h, -3.86, 12.559, .188, 8.012);
  }
  pitchedRoof(p.at(0, height, -3.86), roof, 13.323, 8.616, id === 'manor' ? 4.287 : 3.247);
  for (const side of [-1, 1]) {
    const gable = p.at(side * 6.109, 0, -3.86, side * Math.PI / 2);
    gable.form('gable', plaster, [0, height, -.15], [7.787, id === 'manor' ? 4.323 : 3.24, .305]);
    for (const x of [-2.16, 0, 2.16]) {
      for (const h of [.875, height - 2.093]) windowBay(gable.at(x, h, .088), 1.046, 1.155, x ? peach : azure);
      gable.box(frame, x * 1.65, height / 2, .042, .131, height, .105);
    }
    roseWindow(gable.at(0, height + .992, .057), .681);
    for (const dir of [-1, 1]) {
      gable.beam(frame, [0, height + (id === 'manor' ? 4.307 : 3.247), .063], [dir * 4.023, height, .063], .172);
      gable.beam(frame, [0, height + 2.523, .057], [dir * 2.016, height, .057], .109);
    }
    p.box(baseStone, 4.712 * side, height + 1.829, -4.922, .695, 4.292, .75);
    p.box(limestone, 4.712 * side, height + 4.016, -4.922, .88, .178, .937);
  }
  if (id === 'shop' || id === 'school') timberwork(p, height);
  if (id === 'school') schoolFront(p);
  if (id === 'library') libraryFront(p);
  if (id === 'manor') manorFront(p);
  if (id === 'shop') shopFront(p);
}
