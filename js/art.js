// 모든 그림은 코드로 직접 그린 오리지널 도트입니다.
const PAL = {
  k:'#24140f', w:'#fff8e8', s:'#f2bd8c', S:'#c98a5e', t:'#2fb5a8', T:'#1b7570', b:'#3d5a9e', B:'#283a68',
  r:'#c8402f', R:'#862418', y:'#f0c541', Y:'#b88a1e', g:'#69b844', G:'#3f7a2a', n:'#9a6a3a', N:'#5f3d20',
  p:'#a35fc4', P:'#65347f', a:'#9aa3ad', A:'#5d6570', c:'#7fd8f5', C:'#3a8fc4', o:'#e8832f'
};

function sprite(rows) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map(r => r.length));
  c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); }
  }));
  return c;
}

// 좌우 절반만 적으면 대칭으로 완성
const mirror = rows => sprite(rows.map(r => r + [...r].reverse().join('')));

const HERO_TOP = [
  '....kkkk','..kktttt','.kttttww','.ktttttt','kttttttt','kttTssss','kTTsskss',
  'kTTsskss','.kTsssss','..kkssSS','..kyyyyy','.ksbbybb','.ksbbbbb','..kkNNNN'
];
const HERO = [
  mirror([...HERO_TOP, '...kBBk.', '...kBBk.', '...kNNk.']),
  mirror([...HERO_TOP, '...kBBBk', '..kNNNk.', '........'])
];

const SPR = {
  hero: HERO,
  elder: mirror(['....kkkk','..kkwwww','.kwwssss','.kwsssss','.kwsskss','.kwwssss','..kwwwww','..kwwwww',
                 '.kGGwwww','.ksGGwww','.ksGGGww','..kGGGGG','..kGGGGG','..kGGGGG','...kNNk.','...kNNk.']),
  merchant: mirror(['.....kkk','...kkyyy','..kyyyyy','kkkkkkkk','..kNssss','..kNskss','..kNssss','...kkSSS',
                    '..kppwww','.kspppww','.kspppww','..kppppp','..kkNNNN','...kBBk.','...kNNk.']),
  slime: mirror(['......kk','....kkcc','...kcwwc','..kcwccc','.kcccccc','.kcckccc','kccckccc','kccccckk','kCcccccc','.kCCCCCC','..kkkkkk']),
  shroom: mirror(['....kkkk','..kkrrrr','.krrwwrr','krrrwwrr','krwrrrrr','kRRRRRRR','.kkkkkkk','...kwwww','...kwkww','...kwwww','..kNNkkk']),
  wolf: mirror(['.kk.....','kaak....','kaAkkkkk','.kaaaaaa','.kayyaaa','.kaakaaa','..kaawww','...kwwkk','..kAkwww','.kAAaaaa','.kAkaaak','.kk.kkk.']),
  bat: mirror(['........','k.......','kk....kk','kPk..kpp','kPPkkppp','kPPPpryp','kPPPpppp','kPkPkpww','kk.k.kkk']),
  golem: mirror(['.....kkkkk','....kaaaaa','...kaAaaaa','...kaakyya','.kkkAaaaaa','kaaakkAAAA','kaaaakaaaa','kaAaakaacc',
                 'kAAakaaacc','.kkkkaaaaa','...kAaaAaa','...kAAAAAA','....kAAkkk','...kAAAk..','...kkkkk..']),
  tree: mirror(['......kkkk','...kkkGGGG','..kGGggggg','.kGgggggGg','kGgggGgggg','kGgGgggggg','.kGgggggGg','kGggggGggg',
                'kGGgGggggg','.kkGGGgGGG','...kkkGGGG','......knnn','......knNn','.....knnNn','....kNNNNN']),
  rock: mirror(['....kkk.','..kkaaak','.kaaaaaa','kaawaaaa','kaaaaaAa','kAaaaaaa','kAAaaAAa','.kkAAAAA','...kkkkk']),
  // 아이템
  potion: mirror(['...kk','...kN','...kw','..kkw','.krwr','krwrr','krrrr','kRRRR','.kkkk']),
  jelly: mirror(['.....','...kk','..kcw','.kcwc','kcccc','kCccc','kCCCC','.kkkk']),
  cap: mirror(['.....','...kk','.kkrr','krwrr','krrrr','.kkkk','...kw','...kk']),
  fang: sprite(['kkkk......','kwwwkk....','.kwwwwk...','..kkwwwk..','....kwwk..','.....kwk..','.....kwk..','......k...']),
  wing: sprite(['k.........','kk........','kPkk......','kPPPkk....','kPPPPPkk..','kPkPPPPPk.','kk.kPkPPPk','...k.k.kkk']),
  core: mirror(['....k','...kc','..kcw','.kcwc','kcccc','.kCcc','..kCC','...kC','....k']),
  blade: sprite(['........kk','.......kwk','......kwak','.....kwak.','....kwak..','.kkkwak...','..kyak....','..kNyk....','.kNk.k....','kyk.......']),
  gold: mirror(['...kk','.kkyy','kyywy','kyyyY','kYYYY','.kkYY','...kk'])
};

const ICON_COLORS = { slash:['#b8321f','#ffd23f'], dash:['#1f6b4a','#c8ff9a'], spin:['#1d4f91','#9fe8ff'],
  wave:['#6a2c8c','#f0b8ff'], heal:['#2d7a3a','#fff'], flame:['#a12a10','#ffb13b'] };

function skillIcon(id) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), [bg, fg] = ICON_COLORS[id];
  x.fillStyle = bg; x.fillRect(0, 0, 32, 32);
  x.strokeStyle = x.fillStyle = fg; x.lineWidth = 3;
  const line = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i+1]); x.stroke(); };
  const arc = (r, a, b) => { x.beginPath(); x.arc(16, 16, r, a, b); x.stroke(); };
  if (id === 'slash') { line(7,25,25,7); line(7,17,17,7); line(15,25,25,15); }
  if (id === 'dash') { line(6,10,14,16,6,22); line(15,10,23,16,15,22); }
  if (id === 'spin') { arc(10, 0, 4.6); arc(4, 3, 7.6); }
  if (id === 'wave') { arc(4, -1, 1); arc(9, -1, 1); arc(14, -1, 1); }
  if (id === 'heal') { x.fillRect(13,7,6,18); x.fillRect(7,13,18,6); }
  if (id === 'flame') { x.beginPath(); x.moveTo(16,4); x.quadraticCurveTo(30,20,16,28); x.quadraticCurveTo(2,20,16,4); x.fill(); }
  return c;
}
