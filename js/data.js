const TILE = 16;

const SKILLS = [
  { id:'slash', name:'삼연참', lv:1, sp:6,  cd:2.5, desc:'앞쪽의 적을 세 번 벱니다.' },
  { id:'dash',  name:'질풍 돌진', lv:2, sp:8,  cd:4,   desc:'바라보는 방향으로 돌진하며 벱니다.' },
  { id:'spin',  name:'회오리 베기', lv:3, sp:12, cd:6,   desc:'주위의 모든 적을 휘감아 벱니다.' },
  { id:'wave',  name:'달빛 파동', lv:4, sp:14, cd:5,   desc:'멀리 날아가는 검기를 쏩니다.' },
  { id:'heal',  name:'새벽의 숨결', lv:5, sp:18, cd:12,  desc:'체력을 회복합니다.' },
  { id:'flame', name:'유성 낙하', lv:6, sp:28, cd:14,  desc:'화면 안의 적에게 불덩이를 떨어뜨립니다.' }
];

const ITEMS = {
  potion: { name:'회복 물약', desc:'체력 50%, 기력 30% 회복', buy:30, sell:10 },
  jelly:  { name:'이슬 젤리', desc:'이슬몽의 말랑한 조각', sell:5 },
  cap:    { name:'버섯 갓', desc:'붉은 버섯의 갓', sell:9 },
  fang:   { name:'늑대 송곳니', desc:'날카로운 이빨', sell:16 },
  wing:   { name:'박쥐 날개', desc:'질긴 날개막', sell:20 },
  core:   { name:'바위 심장', desc:'바위 거인이 남긴 푸른 핵', sell:500 },
  blade:  { name:'숫돌 조각', desc:'사용하면 공격력 +3 (영구)', buy:200, sell:60 }
};

const ENEMIES = {
  slime:  { name:'이슬몽', lv:1, hp:30,  atk:5,  spd:22, xp:9,  gold:4,  drop:'jelly' },
  shroom: { name:'뾰로버섯', lv:3, hp:58,  atk:9,  spd:28, xp:18, gold:8,  drop:'cap' },
  wolf:   { name:'잿빛 늑대', lv:4, hp:85,  atk:13, spd:46, xp:28, gold:12, drop:'fang' },
  bat:    { name:'동굴 박쥐', lv:6, hp:100, atk:16, spd:52, xp:40, gold:16, drop:'wing' },
  golem:  { name:'바위 거인', lv:10, hp:1400, atk:28, spd:24, xp:600, gold:400, drop:'core', boss:true }
};

const MAPS = {
  beach: {
    name:'햇살 해변 마을', w:30, h:34, ground:['#d9bd7e','#cfae6c','#e4cc92'], tree:0.05, rock:0.02, seed:7,
    spawn:{ slime:8 },
    npcs:[{ id:'elder', x:12, y:16 }, { id:'merchant', x:19, y:17 }],
    portals:[{ x:15, y:2, to:'forest', tx:18, ty:36 }]
  },
  forest: {
    name:'속삭임 숲', w:36, h:40, ground:['#5f9a3c','#558c35','#6fa846'], tree:0.11, rock:0.02, seed:23,
    spawn:{ slime:4, shroom:10, wolf:7 }, npcs:[],
    portals:[{ x:18, y:38, to:'beach', tx:15, ty:4 }, { x:18, y:2, to:'cave', tx:15, ty:30 }]
  },
  cave: {
    name:'메아리 동굴', w:30, h:34, ground:['#4b3a35','#41322e','#55433c'], tree:0, rock:0.13, seed:41,
    spawn:{ bat:10, wolf:3, golem:1 }, npcs:[],
    portals:[{ x:15, y:32, to:'forest', tx:18, ty:4 }]
  }
};

// 퀘스트: 순서대로 진행
const QUESTS = [
  { goal:'slime', need:5, title:'해변의 이슬몽 처치', gold:60,
    start:['어이, 하린! 정신이 드는구나. 폭풍에 배가 부서져 이 새벽섬까지 떠밀려 온 게야.','해변에 이슬몽이 들끓어 걱정이란다. 다섯 마리만 쫓아 주겠니?'],
    done:['솜씨가 제법이구나! 노잣돈이라도 받으렴.'] },
  { goal:'shroom', need:6, title:'속삭임 숲의 뾰로버섯 처치', gold:150,
    start:['북쪽 푸른 문을 지나면 속삭임 숲이란다. 뾰로버섯이 약초밭을 망치고 있어.','여섯 마리만 부탁하마. 물약은 상인 보리에게서 사 두고.'],
    done:['약초밭이 살았구나. 정말 고맙다!'] },
  { goal:'golem', need:1, title:'메아리 동굴의 바위 거인 토벌', gold:600,
    start:['숲 북쪽 동굴에서 바위 거인이 깨어났다. 그놈이 있는 한 배를 띄울 수가 없어.','충분히 강해진 뒤에 가거라. 붉은 원이 보이면 반드시 피해야 한다!'],
    done:['해냈구나, 하린! 이제 바닷길이 열렸다. 너는 새벽섬의 영웅이야.'] }
];
