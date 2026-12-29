const cv = document.getElementById('view');
const ctx = cv.getContext('2d');
let VW = 208, VH = 360;
const SAVE_KEY = 'dawnisle-save-v1';

const newPlayer = () => ({
  name:'하린', map:'beach', x:15*TILE, y:19*TILE, lv:1, xp:0, hp:100, sp:50, gold:50, points:0, power:0,
  items:{ potion:3 }, skills:{ slash:1 }, quest:0, qstate:'none', qcount:0, bossDown:false
});

let P = newPlayer();
let world, enemies = [], drops = [], fx = [], texts = [], shots = [], hazards = [];
let running = false, paused = false, time = 0, shake = 0, portalLock = 0;
const hero = { dx:0, dy:1, flip:false, walk:0, atkT:0, inv:0, dashT:0, swing:0, cds:{} };
const input = { x:0, y:0, attack:false, keys:{} };

const maxHp = () => 100 + (P.lv - 1) * 24;
const maxSp = () => 50 + (P.lv - 1) * 9;
const atk = () => 12 + (P.lv - 1) * 4 + P.power;
const needXp = () => Math.round(30 * Math.pow(P.lv, 1.55));
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function resize() {
  const r = cv.getBoundingClientRect();
  VW = 208; VH = Math.round(VW * r.height / Math.max(1, r.width));
  if (VH < 300) { VH = 300; VW = Math.round(VH * r.width / Math.max(1, r.height)); }
  cv.width = VW*3; cv.height = VH*3; // 글씨가 선명하도록 3배 해상도
  ctx.setTransform(3, 0, 0, 3, 0, 0);
  ctx.imageSmoothingEnabled = false;
}

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function buildMap(id) {
  const m = MAPS[id], rnd = seeded(m.seed * 9973);
  const solid = [], props = [];
  const bg = document.createElement('canvas');
  bg.width = m.w * TILE; bg.height = m.h * TILE;
  const g = bg.getContext('2d');
  // 길: 포탈과 NPC를 잇는 통로는 비워 둔다
  const open = new Set();
  const carve = (ax, ay, bx, by) => {
    for (let i = 0; i <= 60; i++) {
      const cx = Math.round(ax + (bx - ax) * i / 60), cy = Math.round(ay + (by - ay) * i / 60);
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) open.add((cx+j) + ',' + (cy+k));
    }
  };
  const center = [m.w >> 1, m.h >> 1];
  [...m.portals, ...m.npcs].forEach(p => carve(p.x, p.y, ...center));
  for (let y = 0; y < m.h; y++) {
    solid[y] = [];
    for (let x = 0; x < m.w; x++) {
      g.fillStyle = m.ground[rnd() < 0.7 ? 0 : rnd() < 0.5 ? 1 : 2];
      g.fillRect(x*TILE, y*TILE, TILE, TILE);
      g.fillStyle = open.has(x+','+y) ? 'rgba(255,235,180,.12)' : 'rgba(0,0,0,0)';
      g.fillRect(x*TILE, y*TILE, TILE, TILE);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = m.ground[1 + (i & 1)];
        g.fillRect(x*TILE + (rnd()*14|0), y*TILE + (rnd()*14|0), 2, 1);
      }
      if (id !== 'cave' && rnd() < 0.04) {
        g.fillStyle = rnd() < 0.5 ? '#fff3b0' : '#ffc4d8';
        g.fillRect(x*TILE + 6, y*TILE + 8, 2, 2);
      }
      const edge = x === 0 || y === 0 || x === m.w-1 || y === m.h-1;
      const r = rnd();
      let kind = null;
      if (edge) kind = id === 'cave' ? 'rock' : 'tree';
      else if (!open.has(x+','+y)) kind = r < m.tree ? 'tree' : r < m.tree + m.rock ? 'rock' : null;
      solid[y][x] = !!kind;
      if (kind) props.push({ img:SPR[kind], x:x*TILE + 8, y:y*TILE + 15 });
    }
  }
  return { id, def:m, solid, props, bg, w:m.w*TILE, h:m.h*TILE,
    npcs: m.npcs.map(n => ({ id:n.id, x:n.x*TILE+8, y:n.y*TILE+8 })),
    portals: m.portals.map(p => ({ ...p, px:p.x*TILE+8, py:p.y*TILE+8 })) };
}

const blocked = (x, y, r = 5) => [[-r,-2],[r,-2],[-r,4],[r,4]].some(([ox, oy]) => {
  const tx = Math.floor((x+ox)/TILE), ty = Math.floor((y+oy)/TILE);
  return !world.solid[ty] || world.solid[ty][tx] !== false;
});

function move(e, dx, dy, r) {
  if (dx && !blocked(e.x + dx, e.y, r)) e.x += dx;
  if (dy && !blocked(e.x, e.y + dy, r)) e.y += dy;
}

function spawnEnemy(type) {
  const d = ENEMIES[type];
  let x, y;
  for (let i = 0; i < 300; i++) {
    x = rand(2*TILE, world.w - 2*TILE); y = rand(2*TILE, world.h - 2*TILE);
    if (d.boss) { x = world.w/2 + rand(-20, 20); y = 8*TILE + rand(-20, 20); }
    if (!blocked(x, y, d.boss ? 10 : 6) && Math.hypot(x-P.x, y-P.y) > 90 &&
        world.portals.every(p => Math.hypot(x-p.px, y-p.py) > 60) &&
        world.npcs.every(n => Math.hypot(x-n.x, y-n.y) > 80)) break;
  }
  enemies.push({ type, d, x, y, hp:d.hp, hit:0, cool:rand(0, 1), wx:0, wy:0, wt:0, kx:0, ky:0, slam:3 });
}

function enterMap(id, tx, ty) {
  world = buildMap(id); P.map = id;
  if (tx !== undefined) { P.x = tx*TILE + 8; P.y = ty*TILE + 8; }
  enemies = []; drops = []; fx = []; shots = []; hazards = []; texts = [];
  for (const [type, n] of Object.entries(world.def.spawn)) {
    if (type === 'golem' && P.bossDown) continue;
    for (let i = 0; i < n; i++) spawnEnemy(type);
  }
  portalLock = 1;
  log(world.def.name);
  save();
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {}
}
function load() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; }
}

const addText = (x, y, str, color = '#fff', size = 10) => texts.push({ x, y, str, color, size, t:0.8 });

function damage(e, mult, knock = 90) {
  if (e.hp <= 0) return;
  const crit = Math.random() < 0.15;
  const n = Math.round(atk() * mult * rand(0.9, 1.1) * (crit ? 1.7 : 1));
  e.hp -= n; e.hit = 0.15;
  const a = Math.atan2(e.y - P.y, e.x - P.x), k = e.d.boss ? 0 : knock;
  e.kx = Math.cos(a)*k; e.ky = Math.sin(a)*k;
  addText(e.x + rand(-6, 6), e.y - 14, String(n), crit ? '#ff5a3c' : '#fff', crit ? 15 : 11);
  fx.push({ kind:'spark', x:e.x, y:e.y-6, t:0.18, max:0.18 });
  shake = Math.max(shake, crit ? 4 : 1.5);
  Sound.hit();
  if (e.hp <= 0) kill(e);
}

function kill(e) {
  const d = e.d;
  fx.push({ kind:'poof', x:e.x, y:e.y, t:0.35, max:0.35 });
  drops.push({ x:e.x, y:e.y, item:'gold', n:Math.round(d.gold * rand(0.8, 1.3)), t:30 });
  if (d.boss || Math.random() < 0.55) drops.push({ x:e.x+10, y:e.y+4, item:d.drop, n:1, t:30 });
  if (!d.boss && Math.random() < 0.12) drops.push({ x:e.x-10, y:e.y+4, item:'potion', n:1, t:30 });
  gainXp(d.xp);
  const q = QUESTS[P.quest];
  if (q && P.qstate === 'active' && q.goal === e.type) {
    P.qcount = Math.min(q.need, P.qcount + 1);
    if (P.qcount === q.need) { P.qstate = 'done'; log('목표 달성! 모루 촌장에게 돌아가자.'); }
  }
  if (d.boss) { P.bossDown = true; log('바위 거인을 쓰러뜨렸다!'); }
  else setTimeout(() => { if (world.def.spawn[e.type] && enemies.length < 40) spawnEnemy(e.type); }, 9000);
  save();
}

function gainXp(n) {
  P.xp += n; log(`경험치 ${n} 획득`);
  while (P.xp >= needXp()) {
    P.xp -= needXp(); P.lv++; P.points++;
    P.hp = maxHp(); P.sp = maxSp();
    fx.push({ kind:'level', t:1.6, max:1.6 });
    log(`레벨 ${P.lv} 달성! 스킬 포인트 +1`);
    Sound.level();
  }
}

function hurt(n) {
  if (hero.inv > 0 || P.hp <= 0) return;
  P.hp -= Math.round(n * rand(0.85, 1.15));
  hero.inv = 0.6; shake = 4; Sound.hurt();
  addText(P.x, P.y - 18, '-' + Math.round(n), '#ff6b6b');
  if (P.hp <= 0) {
    const lost = Math.floor(P.gold * 0.1);
    P.gold -= lost; P.hp = maxHp(); P.sp = maxSp(); hero.inv = 2;
    enterMap('beach', 15, 19);
    log(`쓰러졌다… 마을에서 깨어났다. (-${lost}골드)`);
  }
}

const facing = () => Math.atan2(hero.dy, hero.dx);

function hitArc(range, spread, mult, knock) {
  const a = facing();
  enemies.forEach(e => {
    const d = dist(P, e), r = e.d.boss ? 14 : 0;
    if (d > range + r) return;
    let diff = Math.atan2(e.y-P.y, e.x-P.x) - a;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) <= spread || d < 12 + r) damage(e, mult, knock);
  });
}

function aimNearest(range) {
  let best = null, bd = range;
  enemies.forEach(e => { const d = dist(P, e); if (d < bd) { bd = d; best = e; } });
  if (best) { hero.dx = (best.x-P.x)/(bd||1); hero.dy = (best.y-P.y)/(bd||1); hero.flip = hero.dx < 0; }
}

function basicAttack() {
  if (hero.atkT > 0) return;
  hero.atkT = 0.34; hero.swing = 0.18;
  aimNearest(40); Sound.swing();
  hitArc(30, 1.2, 1, 90);
}

function useSkill(id) {
  if (!running || paused) return;
  const s = SKILLS.find(k => k.id === id), rank = P.skills[id];
  if (!rank) return log(P.lv < s.lv ? `Lv.${s.lv}부터 배울 수 있다.` : '메뉴 > 스킬에서 먼저 배우자.');
  if (hero.cds[id] > 0) return;
  if (P.sp < s.sp) return log('기력이 부족하다.');
  P.sp -= s.sp; hero.cds[id] = s.cd; Sound.skill();
  addText(P.x, P.y - 24, s.name, '#ffe58a', 10);
  const m = 1 + (rank - 1) * 0.3;
  aimNearest(id === 'wave' ? 160 : 60);
  if (id === 'slash') [0, 120, 240].forEach(ms => setTimeout(() => { hero.swing = 0.12; hitArc(38, 1.3, 1.1*m, 40); }, ms));
  if (id === 'dash') { hero.dashT = 0.22; hero.inv = Math.max(hero.inv, 0.35); hero.dashHit = new Set(); hero.dashMult = 2.2*m; }
  if (id === 'spin') {
    fx.push({ kind:'ring', x:P.x, y:P.y, r:52, color:'#9fe8ff', t:0.45, max:0.45 });
    [0, 200].forEach(ms => setTimeout(() => enemies.slice().forEach(e => { if (dist(P, e) < (e.d.boss ? 70 : 54)) damage(e, 1.6*m, 150); }), ms));
  }
  if (id === 'wave') shots.push({ x:P.x, y:P.y-4, vx:hero.dx*200, vy:hero.dy*200, t:0.9, mult:2.4*m, done:new Set() });
  if (id === 'heal') {
    P.hp = Math.min(maxHp(), P.hp + Math.round(maxHp() * (0.3 + rank*0.08)));
    fx.push({ kind:'ring', x:P.x, y:P.y, r:24, color:'#8dff8d', t:0.6, max:0.6 });
  }
  if (id === 'flame') enemies.filter(e => dist(P, e) < 150).slice(0, 8).forEach((e, i) => {
    fx.push({ kind:'meteor', x:e.x, y:e.y, t:0.4 + i*0.08, max:0.4 + i*0.08 });
    setTimeout(() => { damage(e, 4*m, 60); fx.push({ kind:'ring', x:e.x, y:e.y, r:26, color:'#ff8a2a', t:0.3, max:0.3 }); }, 400 + i*80);
  });
}

function usePotion() {
  if (!running || !P.items.potion) return log('물약이 없다.');
  P.items.potion--;
  P.hp = Math.min(maxHp(), P.hp + Math.round(maxHp()/2));
  P.sp = Math.min(maxSp(), P.sp + Math.round(maxSp()*0.3));
  Sound.pick(); save();
}

function updateEnemy(e, dt) {
  e.hit -= dt; e.cool -= dt;
  move(e, e.kx*dt, e.ky*dt, 6); e.kx *= 0.86; e.ky *= 0.86;
  const d = dist(P, e), reach = e.d.boss ? 24 : 13;
  if (e.d.boss && d < 130) {
    e.slam -= dt;
    if (e.slam <= 0) {
      e.slam = e.hp < e.d.hp/2 ? 2.2 : 3.6;
      hazards.push({ x:P.x, y:P.y, r:34, t:1.1, max:1.1, atk:e.d.atk*1.8 });
    }
  }
  if (d < (e.d.boss ? 150 : 80) || e.hp < e.d.hp) {
    if (d > reach - 3 && d < 190) move(e, (P.x-e.x)/d*e.d.spd*dt, (P.y-e.y)/d*e.d.spd*dt, 6);
  } else {
    e.wt -= dt;
    if (e.wt <= 0) { e.wt = rand(1, 3); const a = rand(0, 6.28), s = Math.random() < 0.5 ? 0 : e.d.spd*0.4; e.wx = Math.cos(a)*s; e.wy = Math.sin(a)*s; }
    move(e, e.wx*dt, e.wy*dt, 6);
  }
  if (d < reach && e.cool <= 0) { e.cool = 1.2; hurt(e.d.atk); }
}

function update(dt) {
  time += dt;
  for (const k in hero.cds) hero.cds[k] -= dt;
  hero.atkT -= dt; hero.inv -= dt; hero.swing -= dt; portalLock -= dt;
  P.sp = Math.min(maxSp(), P.sp + dt*3);

  const K = input.keys;
  let ix = input.x + (K.ArrowRight?1:0) - (K.ArrowLeft?1:0);
  let iy = input.y + (K.ArrowDown?1:0) - (K.ArrowUp?1:0);
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }
  if (hero.dashT > 0) {
    hero.dashT -= dt;
    move(P, hero.dx*330*dt, hero.dy*330*dt);
    fx.push({ kind:'ghost', x:P.x, y:P.y, flip:hero.flip, t:0.2, max:0.2 });
    enemies.slice().forEach(e => { if (!hero.dashHit.has(e) && dist(P, e) < 22) { hero.dashHit.add(e); damage(e, hero.dashMult, 120); } });
  } else if (len > 0.15) {
    move(P, ix*72*dt, iy*72*dt);
    const l = Math.hypot(ix, iy);
    hero.dx = ix/l; hero.dy = iy/l; hero.walk += dt*7;
    if (Math.abs(ix) > 0.1) hero.flip = ix < 0;
  }
  if (input.attack || K.Space) basicAttack();

  enemies.forEach(e => updateEnemy(e, dt));
  enemies = enemies.filter(e => e.hp > 0);

  shots.forEach(s => {
    s.t -= dt; s.x += s.vx*dt; s.y += s.vy*dt;
    enemies.slice().forEach(e => { if (!s.done.has(e) && Math.hypot(e.x-s.x, e.y-s.y) < (e.d.boss ? 30 : 18)) { s.done.add(e); damage(e, s.mult, 100); } });
  });
  shots = shots.filter(s => s.t > 0);

  hazards.forEach(h => {
    h.t -= dt;
    if (h.t <= 0) {
      shake = 7; fx.push({ kind:'ring', x:h.x, y:h.y, r:h.r, color:'#ff5a3c', t:0.35, max:0.35 });
      if (Math.hypot(P.x-h.x, P.y-h.y) < h.r) hurt(h.atk);
    }
  });
  hazards = hazards.filter(h => h.t > 0);

  drops.forEach(o => {
    o.t -= dt;
    const d = dist(P, o);
    if (d < 36) { o.x += (P.x-o.x)*dt*9; o.y += (P.y-o.y)*dt*9; }
    if (d < 9) {
      o.t = 0; Sound.pick();
      if (o.item === 'gold') { P.gold += o.n; log(`${o.n}골드 획득`); }
      else { P.items[o.item] = (P.items[o.item]||0) + o.n; log(`${ITEMS[o.item].name} 획득`); }
      save();
    }
  });
  drops = drops.filter(o => o.t > 0);

  fx.forEach(f => f.t -= dt); fx = fx.filter(f => f.t > 0);
  texts.forEach(t => { t.t -= dt; t.y -= dt*18; }); texts = texts.filter(t => t.t > 0);
  shake *= 0.85;

  if (portalLock <= 0) {
    const p = world.portals.find(p => Math.hypot(P.x-p.px, P.y-p.py) < 12);
    if (p) enterMap(p.to, p.tx, p.ty);
  }
}

function blit(img, x, y, flip, scale = 1, alpha = 1) {
  const w = img.width*scale, h = img.height*scale;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -Math.round(w/2), -h, w, h);
  ctx.restore();
}

function shadow(x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(x, y, r, r*0.4, 0, 0, 7); ctx.fill();
}

function label(str, x, y, color, size = 8) {
  ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = 'center';
  ctx.lineWidth = 2; ctx.strokeStyle = '#000';
  ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
}

function circle(x, y, r, color, width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); ctx.stroke();
}

function render() {
  const clamp = (v, max, view) => max < view ? (max-view)/2 : Math.max(0, Math.min(max-view, v - view/2));
  const cx = Math.round(clamp(P.x, world.w, VW) + rand(-shake, shake)*0.5);
  const cy = Math.round(clamp(P.y, world.h, VH) + rand(-shake, shake)*0.5);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  ctx.save(); ctx.translate(-cx, -cy);
  ctx.drawImage(world.bg, 0, 0);

  world.portals.forEach(p => {
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = ['#0b3a8c','#2a8cff','#8fe4ff','#fff'][i]; ctx.lineWidth = 3 - i*0.5;
      ctx.beginPath(); ctx.ellipse(p.px, p.py-8, 13-i*3, 18-i*4, Math.sin(time*3+i)*0.3, 0, 7); ctx.stroke();
    }
    label(MAPS[p.to].name, p.px, p.py - 30, '#bfeaff');
  });
  hazards.forEach(h => {
    ctx.fillStyle = `rgba(255,50,30,${0.15 + 0.3*(1-h.t/h.max)})`;
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 7); ctx.fill();
    circle(h.x, h.y, h.r*(1-h.t/h.max), '#ff5a3c');
  });
  drops.forEach(o => blit(SPR[o.item], o.x, o.y + 5 + Math.sin(time*5 + o.x)*1.5));

  // y 순서대로 그리기
  const list = world.props.filter(p => p.x > cx-20 && p.x < cx+VW+20 && p.y > cy-10 && p.y < cy+VH+24)
    .map(p => ({ y:p.y, draw:() => blit(p.img, p.x, p.y+1) }));
  world.npcs.forEach(n => list.push({ y:n.y+7, draw:() => {
    shadow(n.x, n.y+7, 7); blit(SPR[n.id], n.x, n.y+8);
    label(n.id === 'elder' ? '모루 촌장' : '상인 보리', n.x, n.y-13, '#9dff9d');
    const q = QUESTS[P.quest];
    if (n.id === 'elder' && q && P.qstate !== 'active') label(P.qstate === 'done' ? '?' : '!', n.x, n.y-23 + Math.sin(time*5)*2, '#ffd23f', 13);
  }}));
  enemies.forEach(e => list.push({ y:e.y+6, draw:() => {
    const boss = e.d.boss, s = boss ? 2.6 : 1;
    const bob = e.type === 'bat' ? Math.sin(time*9 + e.x)*3 - 6 : e.type === 'slime' ? Math.abs(Math.sin(time*4 + e.x))*-3 : 0;
    shadow(e.x, e.y+6, boss ? 22 : 7);
    blit(SPR[e.type], e.x, e.y+7+bob, P.x < e.x, s, e.hit > 0 ? 0.45 : 1);
    const top = e.y - (boss ? 36 : 12) + bob;
    label(`Lv.${e.d.lv} ${e.d.name}`, e.x, top - 4, boss ? '#ff8a7a' : '#fff', 7);
    if (e.hp < e.d.hp) {
      const w = boss ? 40 : 16;
      ctx.fillStyle = '#000'; ctx.fillRect(e.x-w/2-1, top-2, w+2, 4);
      ctx.fillStyle = '#e4432f'; ctx.fillRect(e.x-w/2, top-1, w*e.hp/e.d.hp, 2);
    }
  }}));
  list.push({ y:P.y+6, draw:() => {
    const moving = Math.hypot(input.x, input.y) > 0.15 || ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k => input.keys[k]);
    shadow(P.x, P.y+6, 7);
    const sw = () => { // 검
      const a = hero.swing > 0 ? facing() - 1.3 + (1 - hero.swing/0.18)*2.6 : (hero.flip ? 2.4 : 0.7);
      ctx.save(); ctx.translate(P.x, P.y-2); ctx.rotate(a);
      ctx.fillStyle = '#24140f'; ctx.fillRect(5, -2, 15, 4);
      ctx.fillStyle = '#dfeaf2'; ctx.fillRect(8, -1, 11, 2);
      ctx.fillStyle = '#f0c541'; ctx.fillRect(7, -3, 2, 6);
      ctx.restore();
    };
    const behind = Math.sin(facing()) < -0.5;
    if (behind) sw();
    blit(SPR.hero[moving ? (hero.walk|0) % 2 : 0], P.x, P.y+7, hero.flip, 1, hero.inv > 0 && (time*16|0)%2 ? 0.4 : 1);
    if (!behind) sw();
    if (hero.swing > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${hero.swing/0.18})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(P.x, P.y-2, 23, facing()-1.2, facing()+1.2); ctx.stroke();
    }
  }});
  list.sort((a, b) => a.y - b.y).forEach(o => o.draw());

  shots.forEach(s => {
    const a = Math.atan2(s.vy, s.vx);
    ['#2a6cff','#9fe8ff','#fff'].forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 6 - i*2;
      ctx.beginPath(); ctx.arc(s.x, s.y, 14, a-1.1, a+1.1); ctx.stroke();
    });
  });
  fx.forEach(f => {
    const k = 1 - f.t/f.max;
    if (f.kind === 'ring') { circle(f.x, f.y, f.r*k, f.color, 5*(1-k)+1); circle(f.x, f.y, f.r*k*0.7, '#fff', 1); }
    if (f.kind === 'ghost') blit(SPR.hero[0], f.x, f.y+7, f.flip, 1, f.t/f.max*0.4);
    if (f.kind === 'spark' || f.kind === 'poof') {
      const n = f.kind === 'spark' ? 6 : 10, len = f.kind === 'spark' ? 16 : 20;
      ctx.fillStyle = f.kind === 'spark' ? (k < 0.5 ? '#fff' : '#ffb13b') : '#e9e2d0';
      for (let i = 0; i < n; i++) {
        const a = i*6.28/n + f.x;
        ctx.fillRect(f.x + Math.cos(a)*len*k, f.y + Math.sin(a)*len*k, 3*(1-k)+1, 3*(1-k)+1);
      }
    }
    if (f.kind === 'meteor') {
      const y = f.y - f.t*220;
      ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.arc(f.x + f.t*60, y, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(f.x + f.t*60, y, 3, 0, 7); ctx.fill();
    }
    if (f.kind === 'level') {
      label('LEVEL UP!', P.x, P.y - 26 - k*14, (time*10|0)%2 ? '#fff' : '#ffe14a', 17);
      circle(P.x, P.y+4, 10 + 30*((k*3)%1), '#ffe14a');
    }
  });
  texts.forEach(t => label(t.str, t.x, t.y, t.color, t.size));
  ctx.restore();

  if (world.id === 'cave') {
    const g = ctx.createRadialGradient(P.x-cx, P.y-cy, 40, P.x-cx, P.y-cy, 190);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,16,.82)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  }
  if (stick.on) {
    const k = VW / cv.clientWidth;
    circle(stick.ox*k, stick.oy*k, 24, 'rgba(255,255,255,.5)');
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(stick.ox*k + input.x*24, stick.oy*k + input.y*24, 10, 0, 7); ctx.fill();
  }
}

// 화면 아무 곳이나 끌면 조이스틱
const stick = { on:false, id:null, ox:0, oy:0 };
cv.addEventListener('pointerdown', e => {
  if (!running || paused || stick.on) return;
  const n = nearNpc(e);
  if (n) return talk(n);
  const r = cv.getBoundingClientRect();
  Object.assign(stick, { on:true, id:e.pointerId, ox:e.clientX-r.left, oy:e.clientY-r.top });
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!stick.on || e.pointerId !== stick.id) return;
  const r = cv.getBoundingClientRect();
  const dx = e.clientX - r.left - stick.ox, dy = e.clientY - r.top - stick.oy;
  const d = Math.hypot(dx, dy), m = Math.min(d, 45)/45;
  input.x = d ? dx/d*m : 0; input.y = d ? dy/d*m : 0;
});
const release = e => {
  if (e && e.pointerId !== stick.id) return;
  stick.on = false; input.x = input.y = 0;
};
['pointerup','pointercancel','lostpointercapture'].forEach(t => cv.addEventListener(t, release));

// NPC를 가까이에서 터치하면 대화
function nearNpc(ev) {
  const r = cv.getBoundingClientRect(), k = VW / r.width;
  const clamp = (v, max, view) => max < view ? (max-view)/2 : Math.max(0, Math.min(max-view, v - view/2));
  const x = (ev.clientX - r.left)*k + clamp(P.x, world.w, VW), y = (ev.clientY - r.top)*k + clamp(P.y, world.h, VH);
  return world.npcs.find(n => Math.hypot(n.x-x, n.y-y) < 16 && dist(P, n) < 48);
}

let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last)/1000 || 0); last = t;
  if (running) {
    if (!paused) update(dt);
    render(); updateHud();
  }
  requestAnimationFrame(loop);
}
