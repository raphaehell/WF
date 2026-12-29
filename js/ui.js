const $ = id => document.getElementById(id);
const show = (id, on = true) => $(id).classList.toggle('hidden', !on);
let tab = 'skill', logs = [], selected = null, lines = [], onDialogEnd = null;

function log(str) {
  logs.push({ str, t:Date.now() + 2800 });
  logs = logs.slice(-4);
}

function setText(el, v) { if (el.textContent !== v) el.textContent = v; }

function updateHud() {
  $('hpFill').style.width = Math.max(0, P.hp/maxHp()*100) + '%';
  $('spFill').style.width = P.sp/maxSp()*100 + '%';
  $('xpFill').style.width = P.xp/needXp()*100 + '%';
  setText($('hpText'), `HP ${Math.max(0, Math.round(P.hp))}/${maxHp()}`);
  setText($('spText'), `SP ${Math.floor(P.sp)}/${maxSp()}`);
  setText($('lv'), `Lv.${P.lv} ${P.name}  ${P.gold}G` + (P.points ? `  ★${P.points}` : ''));
  setText($('potionCount'), 'x' + (P.items.potion || 0));
  const q = QUESTS[P.quest];
  setText($('quest'), !q ? '◆ 모든 임무 완료! 자유 탐험' :
    P.qstate === 'none' ? '◆ 모루 촌장에게 말을 걸자' :
    P.qstate === 'done' ? '◆ 촌장에게 보고하기' : `◆ ${q.title} ${P.qcount}/${q.need}`);
  logs = logs.filter(l => l.t > Date.now());
  setText($('log'), logs.map(l => l.str).join('\n'));
  $('log').style.whiteSpace = 'pre';
  document.querySelectorAll('.skill').forEach(b => {
    const s = SKILLS.find(k => k.id === b.dataset.id);
    b.classList.toggle('locked', !P.skills[s.id]);
    b.querySelector('.cd').style.height = Math.max(0, (hero.cds[s.id] || 0)/s.cd*100) + '%';
  });
  drawMinimap();
}

function drawMinimap() {
  const m = $('minimap').getContext('2d'), k = 60 / Math.max(world.w, world.h);
  m.clearRect(0, 0, 60, 60);
  m.globalAlpha = 0.6; m.drawImage(world.bg, 0, 0, world.w*k, world.h*k); m.globalAlpha = 1;
  const dot = (x, y, c, s = 2) => { m.fillStyle = c; m.fillRect(x*k - s/2, y*k - s/2, s, s); };
  enemies.forEach(e => dot(e.x, e.y, '#ff4a3a', e.d.boss ? 5 : 2));
  world.npcs.forEach(n => dot(n.x, n.y, '#6dff6d', 3));
  world.portals.forEach(p => dot(p.px, p.py, '#6dd5ff', 4));
  dot(P.x, P.y, '#fff', 4);
}

// ---------- 대화 ----------
function say(who, sprite, texts, end) {
  paused = true; release();
  input.attack = false;
  lines = [...texts]; onDialogEnd = end;
  setText($('who'), who);
  const c = $('portrait').getContext('2d');
  c.clearRect(0, 0, 32, 32); c.imageSmoothingEnabled = false;
  c.drawImage(sprite, 0, 0, sprite.width*2, sprite.height*2);
  show('dialog'); nextLine();
}
function nextLine() {
  if (lines.length) return setText($('line'), lines.shift());
  show('dialog', false); paused = false;
  const f = onDialogEnd; onDialogEnd = null;
  if (f) f();
}
$('dialog').addEventListener('click', nextLine);

function talk(npc) {
  if (npc.id === 'merchant') return say('상인 보리', SPR.merchant, ['어서 와! 모험엔 물약이 필수라고. 주워 온 재료도 사 줄게.'], () => openMenu('shop'));
  const q = QUESTS[P.quest];
  if (!q) return say('모루 촌장', SPR.elder, ['새벽섬은 언제든 너를 환영한단다.']);
  if (P.qstate === 'none') return say('모루 촌장', SPR.elder, q.start, () => {
    P.qstate = 'active'; P.qcount = 0;
    if (q.goal === 'golem' && P.bossDown) { P.qcount = 1; P.qstate = 'done'; }
    log('새 임무: ' + q.title); save();
  });
  if (P.qstate === 'active') return say('모루 촌장', SPR.elder, [`아직 남았구나. ${q.title} (${P.qcount}/${q.need})`]);
  say('모루 촌장', SPR.elder, q.done, () => {
    P.gold += q.gold; P.quest++; P.qstate = 'none'; P.qcount = 0;
    log(`보상 ${q.gold}골드 획득`); Sound.level(); save();
  });
}

// ---------- 메뉴 ----------
function openMenu(t) {
  tab = t; paused = true; selected = null; release(); input.attack = false;
  show('menu'); show('shopTab', t === 'shop'); renderMenu();
}
function closeMenu() { show('menu', false); paused = false; save(); }

function copy(src) {
  const c = document.createElement('canvas'), n = Math.max(src.width, src.height);
  c.width = c.height = n;
  c.getContext('2d').drawImage(src, (n-src.width)/2|0, (n-src.height)/2|0);
  return c;
}

function row(icon, title, desc, btn, enabled, fn) {
  const d = document.createElement('div'); d.className = 'row';
  if (icon) d.append(copy(icon));
  const t = document.createElement('div');
  t.innerHTML = `<strong>${title}</strong><br>${desc}`;
  d.append(t);
  if (btn) {
    const b = document.createElement('button'); b.textContent = btn; b.disabled = !enabled;
    b.onclick = () => { fn(); save(); renderMenu(); };
    d.append(b);
  }
  return d;
}

function useItem(id) {
  if (id === 'potion') usePotion();
  if (id === 'blade') { P.items.blade--; P.power += 3; Sound.level(); log('공격력 +3'); }
}

function renderMenu() {
  const body = $('menuBody'); body.innerHTML = '';
  document.querySelectorAll('#menu nav [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const head = (a, b) => { const h = document.createElement('h3'); h.innerHTML = `<span>${a}</span><span>${b}</span>`; body.append(h); };
  if (tab === 'skill') {
    head('스킬', `남은 포인트 ${P.points}`);
    SKILLS.forEach(s => {
      const r = P.skills[s.id] || 0;
      body.append(row(skillIcon(s.id), `${s.name} ${r ? r + '/5' : ''}`, `${s.desc}<br>SP ${s.sp} · 재사용 ${s.cd}초 · Lv.${s.lv}`,
        r ? '강화' : '배우기', P.points > 0 && P.lv >= s.lv && r < 5, () => { P.skills[s.id] = r + 1; P.points--; Sound.pick(); }));
    });
  }
  if (tab === 'item') {
    head('아이템', `${P.gold} G`);
    const have = Object.keys(ITEMS).filter(k => P.items[k] > 0);
    const grid = document.createElement('div'); grid.className = 'grid';
    for (let i = 0; i < 20; i++) {
      const id = have[i], c = document.createElement('button');
      c.className = 'cell' + (id && id === selected ? ' on' : '');
      if (id) {
        c.append(copy(SPR[id]));
        const n = document.createElement('b'); n.textContent = P.items[id]; c.append(n);
        c.onclick = () => { selected = id; renderMenu(); };
      }
      grid.append(c);
    }
    body.append(grid);
    if (selected && P.items[selected] > 0) {
      const it = ITEMS[selected], usable = selected === 'potion' || selected === 'blade';
      body.append(row(SPR[selected], it.name, it.desc, usable ? '사용' : null, true, () => useItem(selected)));
    }
  }
  if (tab === 'stat') {
    head('상태', P.name);
    [['레벨', P.lv], ['경험치', `${P.xp} / ${needXp()}`], ['체력', `${Math.round(P.hp)} / ${maxHp()}`], ['기력', `${Math.floor(P.sp)} / ${maxSp()}`],
     ['공격력', atk()], ['골드', P.gold]].forEach(([a, b]) => body.append(row(null, a, String(b))));
    body.append(row(null, '소리', '배경음과 효과음', '켜기/끄기', true, () => log(Sound.toggle() ? '소리 끔' : '소리 켬')));
    body.append(row(null, '조작', '화면을 끌어 이동 · 공격 버튼을 누르고 있으면 연속 공격 · NPC를 터치해 대화<br>키보드: 방향키, Space, 1~6, Q(물약)'));
  }
  if (tab === 'shop') {
    head('상점', `${P.gold} G`);
    ['potion', 'blade'].forEach(id => body.append(row(SPR[id], `${ITEMS[id].name} (${ITEMS[id].buy}G)`, `${ITEMS[id].desc} · 보유 ${P.items[id]||0}`,
      '구매', P.gold >= ITEMS[id].buy, () => { P.gold -= ITEMS[id].buy; P.items[id] = (P.items[id]||0) + 1; Sound.pick(); })));
    head('팔기', '');
    Object.keys(ITEMS).filter(k => P.items[k] > 0 && k !== 'potion' && k !== 'blade').forEach(id =>
      body.append(row(SPR[id], `${ITEMS[id].name} x${P.items[id]}`, `모두 팔면 ${ITEMS[id].sell*P.items[id]}G`,
        '모두 팔기', true, () => { P.gold += ITEMS[id].sell*P.items[id]; P.items[id] = 0; Sound.pick(); })));
  }
}

document.querySelectorAll('#menu nav [data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; renderMenu(); });
$('closeMenu').onclick = closeMenu;
$('menuBtn').onclick = () => openMenu('skill');

// ---------- 버튼 ----------
SKILLS.forEach(s => {
  const b = document.createElement('button');
  b.className = 'skill'; b.dataset.id = s.id; b.setAttribute('aria-label', s.name);
  b.append(skillIcon(s.id));
  b.insertAdjacentHTML('beforeend', `<span class="cd"></span><small>${s.name.split(' ').pop()}</small>`);
  b.addEventListener('pointerdown', () => useSkill(s.id));
  $('skillbar').append(b);
});
const atkBtn = $('attackBtn');
atkBtn.addEventListener('pointerdown', e => { atkBtn.setPointerCapture(e.pointerId); input.attack = true; });
['pointerup','pointercancel','lostpointercapture'].forEach(t => atkBtn.addEventListener(t, () => input.attack = false));
$('potionBtn').addEventListener('pointerdown', usePotion);
document.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (!running) return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (!$('dialog').classList.contains('hidden')) { if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) nextLine(); return; }
  if (e.code === 'Escape') return paused ? closeMenu() : openMenu('skill');
  input.keys[e.code] = true;
  const n = +e.key;
  if (n >= 1 && n <= 6) useSkill(SKILLS[n-1].id);
  if (e.code === 'KeyQ') usePotion();
  if (e.code === 'Enter' && !paused) { const npc = world.npcs.find(o => dist(P, o) < 30); if (npc) talk(npc); }
});
addEventListener('keyup', e => input.keys[e.code] = false);
addEventListener('blur', () => { input.keys = {}; input.attack = false; release(); });

// ---------- 시작 ----------
function begin(saved) {
  P = saved ? Object.assign(newPlayer(), saved) : newPlayer();
  Sound.start();
  show('title', false); show('hud'); resize(); running = true;
  enterMap(P.map);
  if (!saved) say('하린', SPR.hero[0], ['으윽… 여긴 어디지? 분명 배를 타고 있었는데.', '저기 사람이 있네. 가까이 가서 말을 걸어 보자. (가까이에서 터치)']);
}
$('continueBtn').onclick = () => begin(load());
$('newBtn').onclick = () => {
  if (load() && !confirm('저장된 기록을 지우고 새로 시작할까요?')) return;
  begin(null);
};
show('continueBtn', !!load());
const face = $('face').getContext('2d');
face.drawImage(SPR.hero[0], 2, 2);
addEventListener('resize', resize);
resize();
requestAnimationFrame(loop);
