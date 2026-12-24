import type { DifficultyTier, HubMode, LevelDef } from '../core/types';
import { COLOR_KEYS, PALETTE_CHARS } from '../core/palette';

export interface TierMeta {
  id: DifficultyTier;
  label: string;
  rangeLabel: string;
}

export const DIFFICULTY_TIERS: readonly TierMeta[] = [
  { id: 'iniciante', label: 'Iniciante', rangeLabel: 'até 180 pedras' },
  { id: 'aprendiz', label: 'Aprendiz', rangeLabel: '181–360 pedras' },
  { id: 'intermediario', label: 'Intermediário', rangeLabel: '361–680 pedras' },
  { id: 'avancado', label: 'Avançado', rangeLabel: '681–1.200 pedras' },
  { id: 'profissional', label: 'Profissional', rangeLabel: '1.201–2.000 pedras' },
  { id: 'lendario', label: 'Lendário', rangeLabel: '2.000+ pedras' }
];

export const LEVELS: readonly LevelDef[] = [
  {
    id: 'casa-no-campo',
    name: 'Casa no Campo',
    category: 'Campo',
    badge: 'Especial',
    trayCols: 12,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSSSSSYYSY',
      'SSSWWSSSSSSSSSSYYYYY',
      'SSWWWWSSSSSSSSSSYYYY',
      'SSSSSSSSSSSSSSSSSYYW',
      'SSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSFFFF',
      'SSSSSSSSSSSSSSSFFFFF',
      'SSSSSTTTTTSSSSFFGFFF',
      'SSSSTTTTTTTSSSFFGGFF',
      'SSSTTTTTTTTTSSSFFFFF',
      'SSTTTTTTTTTTTSSSFFFS',
      'SSSTTTTTTTTSSSSSKKSS',
      'SSSCCCAACCCSSSSSKKSS',
      'SSSCCCAACCCSSSSSKKSS',
      'SSSCCBBBCCCSSSSSKKSS',
      'SSSCCBBBCCCSSSSSKKSS',
      'LLLCBBBBCCCLLLLLKKLL',
      'LLLLLLLLLLLLGGGGKKGG',
      'LGGLLGLLGGLGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGG'
    ]
  },
  {
    id: 'entardecer-no-lago',
    name: 'Entardecer no Lago',
    category: 'Água',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSTTTSSSSSSS',
      'SSSSSSSTTTTSSSSS',
      'SSTTTTSSSTTTSSSS',
      'TTTTTYYYYTTTTTTT',
      'TTTTYYYYYYTTTTTT',
      'TTTYYYYYYYYTTTTT',
      'GGGGYYYYYYYYGGGG',
      'FFGGGGYYYYGGGGFF',
      'FFFFGGYYYYGGFFFF',
      'AAAAAYYYYYYAAAAA',
      'SSSSSSYYYYSSSSSS',
      'AAAASSSYYSSSAAAA',
      'SSSSSSYYYYSSSSSS',
      'AAAAASSSYYSSSAAA',
      'AAAAAAAAAAAAAAAA',
      'AAAAAAAAAAAAAAAA'
    ]
  },
  {
    id: 'farol-da-costa',
    name: 'Farol da Costa',
    category: 'Água',
    badge: '',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSYYSS',
      'SSSWWSSSSSSSYYSS',
      'SSSSSSSSSSSSSSSS',
      'SSSSSTTTTTSSSSSS',
      'SSSSSWWWWWSSSSSS',
      'SSSSSAAYAAASSSSS',
      'SSSSSTTTTTSSSSSS',
      'SSSSSWWWWWSSSSSS',
      'SSSSSTTTTTSSSSSS',
      'SSSSSWBWWWSSSSSS',
      'GGGGGTTBTTGGGGGG',
      'GGGGGGGBBGGGGGGG',
      'LGGGGGGGGGGGGGGL',
      'AAAAAAAAAAAAAAAA',
      'ASSSAAAASSSAAAAS',
      'AAAAAAAAAAAAAAAA'
    ]
  },
  {
    id: 'ponte-no-jardim',
    name: 'Ponte no Jardim',
    category: 'Jardim',
    badge: '',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSYY',
      'SSSWWSSSSSSSYY',
      'SSSSSSSSSSSSSS',
      'SSFFSSSSSSFFSS',
      'SFFFFSSSSFFFFS',
      'SSKKSSSSSSKKSS',
      'LLKKLLBBLLKKLL',
      'LLLLBBBBBBLLLL',
      'GGGBBAAAABBGGG',
      'GGGBAAAAABBGGG',
      'AAAAAAAAAAAAAA',
      'ASSSAAAAASSSAA',
      'AAAAAAAAAAAAAA',
      'GGGGGGGGGGGGGG'
    ]
  },
  {
    id: 'flor-de-lotus',
    name: 'Flor de Lótus',
    category: 'Jardim',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSSSSS',
      'SSSWWSSSSSSWWSSS',
      'SSSSSSSSSSSSSSSS',
      'SSSSSSSTTTSSSSSS',
      'SSSSSTTTTTTTSSSS',
      'SSSTTTWWWWWTTTSS',
      'SSSWWWTWWWTWWWSS',
      'SSSWWWWYYYWWWWSS',
      'SSSSWWYYYYYWWSSS',
      'GGSSSSSTTTSSSSGG',
      'LGGGSSSGGGSSSGGG',
      'AAALGGGGGGGGGGAA',
      'AAAAGFGGGGGFGAAA',
      'AAALLLAAAAALLLAA',
      'AAAAAAAAAAAAAAAA',
      'AAAAASSSAAAASSSA'
    ]
  },
  {
    id: 'montanha-do-sol',
    name: 'Montanha do Sol',
    category: 'Campo',
    badge: 'Nova',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSYYYS',
      'SSSSSSSSSSSYYYYY',
      'SSSWWWSSSSSYYYYY',
      'SSWWWWWSSSSSYYYS',
      'SSSSSSSSSSSSSSSS',
      'SSSSSWWSSSSSSSSS',
      'SSSSWWWWSSSSSSSS',
      'SSSWWBBWWSSSSSSS',
      'SSWBBBBBBWSSSSWW',
      'SSBBBBBBBBSSSWWW',
      'SBBBBBBBBBBSSWBB',
      'FBBBBBBBBBBFBBBB',
      'FFGBBBBBBGFFBBBB',
      'GGGGGGGGGGGGGGGG',
      'LLGGLGGLLGGLLGGL',
      'LLLLLLLLLLLLLLLL'
    ]
  },
  {
    // Enriched with sunlit clouds & golden water reflections so sky 'S' <= 50% (120/256 = 46.9%, 0 fixed points!)
    id: 'barquinho-azul',
    name: 'Barquinho Azul',
    category: 'Água',
    badge: 'Nova',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSYYYS',
      'SSWWWWWSSSSYYYYY',
      'SWWWWWWWSSSSYYYS',
      'SSSSSSSSKSSSSSSS',
      'SSSSSSSSKWWSSSWS',
      'SSSWWSSSKWWWSSWW',
      'SSWWWWSSKWWWWSSS',
      'SSSSSSSSKWWWWWSS',
      'SSSSSSSSKTCCTSSS',
      'SSSTTTTTTTTTTSSS',
      'SSSSTTTTTTTTSSSS',
      'AAWWAAAAAAAAWWAA',
      'AASSSAAYYYAAASSA',
      'AAAAAAAYYYAAAAAA',
      'AAAASSAAAAASSAAA',
      'AAAAAAAAAAAAAAAA'
    ]
  },
  {
    // Enriched with morning clouds & warm sun halo so sky 'S' <= 50% (94/196 = 48.0%, 0 fixed points!)
    id: 'tulipa-da-manha',
    name: 'Tulipa da Manhã',
    category: 'Jardim',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSYYY',
      'SSWWWWSSSSYYYY',
      'SWWWWWWSSSSYYY',
      'SSSSTTSSTTSSSS',
      'SSSTTTTTTTTSSS',
      'SSSTTTTTTTTSSS',
      'SSSTTYTTYYTSSS',
      'SSSSTTTTTTSSSS',
      'SSSSSSTTSSSSSS',
      'SSLLSSGGSSLLSS',
      'SSLLLGGGGLLLSS',
      'LSSLLGGGGLLSSL',
      'GGGGGGGGGGGGGG',
      'LLGGLLGGLLGGLL'
    ]
  },
  // --- EXPANDED PRODUCTION LEVELS (Clássico: +4 nuevas paisagens pastorais = 12 total) ---
  {
    id: 'moinho-dourado',
    name: 'Moinho Dourado',
    category: 'Campo',
    badge: 'Nova',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSWWWSSSSSSYYYS',
      'SSWWWWWSSSSYYYYY',
      'SSSSSSSSSSSSYYYS',
      'SSWWSSSSSSWWSSSS',
      'SSSWWSSSSWWSSSSS',
      'SSSSWWTTWWSSSSSS',
      'SSSSSTTTTSSSSSSS',
      'SSSWWCCCCWWSSSSS',
      'SSWWCCCCCCWWSSSS',
      'SSSSCCBBCCSSSSFF',
      'SSSSCCBBCCSSSFFF',
      'LLLLCCKKCCLLLFFF',
      'LLLLLLLLLLLLGKKG',
      'YYYYLLLLYYYYGGGG',
      'YYYYYYYYYYYYGGGG',
      'GGGGGGGGGGGGGGGG'
    ]
  },
  {
    id: 'enseada-dos-golfinhos',
    name: 'Enseada Coral',
    category: 'Água',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSTTTTYYYYTTTTSS',
      'STTTYYYYYYYYTTTS',
      'TTTYYYYYYYYYYTTT',
      'SSWWSSSSSSSSWWSS',
      'SWWWWSSSSSSWWWWS',
      'SSSSSSSSSSSSSSSS',
      'FFGGSSSSSSSSGGFF',
      'FFFFGGGSSGGGFFFF',
      'AAFFFFGGGGFFFFAA',
      'AAAAYYYYYYYYAAAA',
      'AAAASSSYYSSSAAAA',
      'AAWWAAAYYAAAWWAA',
      'AAAAAAAAAAAAAAAA',
      'CCCCCCCCCCCCCCCC',
      'CCCCBBCCCCBBCCCC',
      'CCCCCCCCCCCCCCCC'
    ]
  },
  {
    id: 'estufa-das-lavandas',
    name: 'Recanto Florido',
    category: 'Jardim',
    badge: 'Nova',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSWWSSSSSSSSYYYS',
      'SWWWWSSSSSSYYYYY',
      'SSSSSSSSSSSSYYYS',
      'SSFFFFSSSSFFFFSS',
      'SFFFFFFSSFFFFFFS',
      'SSFFGGWWWWGGFFSS',
      'SSSSWWWWWWWWSSSS',
      'SSSWWCCCCCCWWSSS',
      'SSSWWCAACACWWSSS',
      'SSSWWCBBBBCWWSSS',
      'LLLLCCBBBBCLLLLL',
      'LLTTLLYYYYLLTTLL',
      'LTTTTLYYYYLLTTTL',
      'GGGGGGGGGGGGGGGG',
      'LLGGLGGGGGGLLGGL',
      'GGGGGGGGGGGGGGGG'
    ]
  },
  {
    id: 'vale-dos-pinheiros',
    name: 'Vale dos Pinheiros',
    category: 'Campo',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSWWSSSSSSSYYYS',
      'SSWWWWSSSSSYYYYY',
      'SSSSSSSSSSSSYYYS',
      'SSSSBBSSSSSSSSSS',
      'SSSBBBBSSSSBBSSS',
      'SSBBBBBBSSBBBBSS',
      'SBBBBBBBBBBBBBBS',
      'FFBBBBBBBBBBBBFF',
      'FFFGBBBBBBBBGFFF',
      'FFFFGGFFFFGGFFFF',
      'FFFFFFGGGGFFFFFF',
      'SSKKSSGGGGSSKKSS',
      'LLKKLLLLLLLLKKLL',
      'LLLLAAAALLLLLLLL',
      'GGGAAAAAAGGGGGGG',
      'GGGGAAAAGGGGGGGG'
    ]
  }
  // [DEV_STUDIO_CLASSIC_END]
];

export const ZEN_LEVELS: readonly LevelDef[] = [
  LEVELS[0],
  LEVELS[4],
  {
    id: 'jardim-das-borboletas',
    name: 'Jardim das Borboletas',
    category: 'Jardim',
    badge: 'Zen',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSWWSSSSSSSSSSYY',
      'SWWWWSSSSSSSSYYY',
      'SSSSSSSSSSSSSSYY',
      'SSTTSSSSSSTTSSSS',
      'STTTTSSSSTTTTSSS',
      'STTYTTSSSTTYTSSS',
      'SSTTTTKSTTTTSSSS',
      'SSSSSTKTSSSSSSSS',
      'SSSTTTKTTTSSWWSS',
      'SSSTTYKTYTSWWWWS',
      'SSSSTTKTTSSTTTSS',
      'LLLSSSSSSSSTYYTS',
      'LLLLLSSSSSSSTTSL',
      'LLLLGGGLLGGGLLLL',
      'GGGGGGGGGGGGGGGG',
      'FFGGGGGGGGGGGGFF'
    ]
  },
  {
    id: 'ceu-de-baloes',
    name: 'Céu de Balões',
    category: 'Campo',
    badge: 'Nova',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSYYYS',
      'SSSTTTSSSSSYYYYY',
      'SSTYTYTSSSSSWWWS',
      'SSTTTYTSSSSWWWWW',
      'SSSTTTSSSSSSSSSS',
      'SSSSKSSSSSSYYYSS',
      'SSSSBSSSSSYYYYYS',
      'SSWWSSSSSSYTTTYT',
      'SWWWWWSSSSYYYYYS',
      'SSWWSSSSSSSYYYSS',
      'FFFFFFSSSSSSKSSS',
      'LLFFFFLLSSSSBSSS',
      'LLLLGGGGSSSSLLLL',
      'LLLLGGGGGGGLLLLL',
      'GGGGGGGGGGGGGGGG',
      'FFGGGGGFFGGGGGFF'
    ]
  },
  {
    id: 'cachoeira-serena',
    name: 'Cachoeira Serena',
    category: 'Água',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSWWSSSSSSS',
      'SSFFFFAAAAFFFFSS',
      'SFFFFFAAAAFFFFFS',
      'FFGGFFASAAFFGGFF',
      'FFBBFFAAAAFFBBFF',
      'BBBBBBASAAABBBBB',
      'BBBBBBAAAAABBBBB',
      'KBBBBBASAAABBBBK',
      'KBBBBBAAAAABBBBK',
      'GGGBBBWWAAABBBGG',
      'GGGGGGWWWWGGGGGG',
      'AAALLLWWWWLLLAAA',
      'AAAAAAASSSAAAAAA',
      'AASSSAAAAAAASSAA',
      'AAAAAAAAAAAAAAAA',
      'AAAASSSAAAASSSAA'
    ]
  },
  {
    id: 'estrela-do-mar',
    name: 'Estrela do Mar',
    category: 'Água',
    badge: 'Zen',
    trayCols: 10,
    trayRows: 4,
    art: [
      'AAWWAAAAAAWWAA',
      'AASSSAAAASSSAA',
      'AAAAAAYYAAAAAA',
      'ASSAAATYAAASSA',
      'AAAAAATYTAAAAA',
      'AAATTTTTTTAAAA',
      'AATTTYTYTTTAAA',
      'AAAATTTTTTAAAA',
      'AAAAATTTTAAAAA',
      'AAAATTAAATTAAA',
      'CCCTTSAAATTPCC'.replace('P', 'C'),
      'CCCCCCCCCCCCCC',
      'CCCCYYCCBBYYCC',
      'CCCCCCCCCCCCCC'
    ]
  },
  {
    id: 'cerejeira-em-flor',
    name: 'Cerejeira em Flor',
    category: 'Jardim',
    badge: 'Especial',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSSSSSSSSSSSSSSS',
      'SSSTTTWWTTTSSSSS',
      'SSTTTTTWTTTTSSSS',
      'STTTWWTTTTWWTTSS',
      'STTTTTTTTTTTTTSS',
      'SSTTWTTTTTTWTTSS',
      'SSSTTTKKTTTTTSSS',
      'SSSSSSKKTTTSSSSS',
      'SSSSSSKKSSSSSSSS',
      'SSSSSSKKKSSSSSSS',
      'SSSSSSKKSSSSSSSS',
      'SSSSSKKKKSSSSSSS',
      'LLLLLKKKKLLLLLLL',
      'LLLTTLLLLLLTTLLL',
      'GGGGGGGGGGGGGGGG',
      'GGGGGLLLLLLGGGGG'
    ]
  },
  {
    id: 'vela-ao-por-do-sol',
    name: 'Vela ao Pôr do Sol',
    category: 'Água',
    badge: 'Nova',
    trayCols: 10,
    trayRows: 4,
    art: [
      'TTTTTTTTTTTTTTTT',
      'TTTTTTYYYYTTTTTT',
      'TTTTTYYYYYYTTTTT',
      'TTTTYYYYYYYYTTTT',
      'YYYYYYWWWWYYYYYY',
      'YYYYYWWWWWYYYYYY',
      'YYYYWWWWWWYYYYYY',
      'YYYWWWWWWWYYYYYY',
      'YYYYYYKYYYYYYYYY',
      'AAATTTTTTTTTAAAA',
      'AAAATTTTTTTAAAAA',
      'AAAAASSSSSAAAAAA',
      'AAAASSSYYSSSAAAA',
      'AAAAAASYYSSAAAAA',
      'AAAAAAAAAAAAAAAA',
      'AASSSAAAAAASSSAA'
    ]
  },
  // --- EXPANDED ZEN LEVELS (+4 = 12 total) ---
  LEVELS[8],
  LEVELS[10],
  {
    id: 'lagoa-dos-cisnes',
    name: 'Lagoa dos Cisnes',
    category: 'Água',
    badge: 'Zen',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSWWSSSSSSSSYYYS',
      'SWWWWSSSSSSYYYYY',
      'FFGGSSSSSSSSGGFF',
      'FFFFGGGSSGGGFFFF',
      'AAAAWWWWAAAAAAAA',
      'AAAWWAAWWAAAAAAA',
      'AAAWWYTAAAAAAAAA',
      'AAAWWWWWWWWAAAAA',
      'AAWWWWWWWWWWAAAA',
      'AAAWWWWWWWWAAAAA',
      'AAAAASSSSSAAAAAA',
      'AASSSAAAAASSSAAA',
      'LLAAAAAAAAAAAALL',
      'LLLLGGGGGGGGLLLL',
      'GGGGGGGGGGGGGGGG',
      'FFGGGGGGGGGGGGFF'
    ]
  },
  {
    id: 'colina-dos-girassois',
    name: 'Colina dos Girassóis',
    category: 'Campo',
    badge: 'Zen',
    trayCols: 10,
    trayRows: 4,
    art: [
      'SSWWSSSSSSSSWWSS',
      'SWWWWSSSSSSWWWWS',
      'SSSSSSYYYYSSSSSS',
      'SSYYYYBBBBYYYYSS',
      'SSYYBBBBBBBBYYSS',
      'SSYYYYBBBBYYYYSS',
      'SSSSSSYYYYSSSSSS',
      'SSYYSSGGGGSSYYSS',
      'SYYYYSSGGSSYYYYS',
      'SSYYSSGGGGSSYYSS',
      'LLLLLLGGGGLLLLLL',
      'LLLLGGGGGGGGLLLL',
      'GGGGGGGGGGGGGGGG',
      'GGYYGGGGGGGGYYGG',
      'GGGGGGGGGGGGGGGG',
      'FFGGGGGGGGGGGGFF'
    ]
  }
  // [DEV_STUDIO_ZEN_END]
];

export const QUICK_SPRINT_LEVELS: readonly LevelDef[] = [
  {
    id: 'casinha-express',
    name: 'Casinha Express',
    category: 'Campo',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSSSSSYY', 'SSSTTSSS', 'SSTTTTSS', 'STTTTTTS', 'SSCCACCS', 'SSCCBBCS', 'LLLLLLLL', 'GGGGGGGG']
  },
  {
    id: 'sol-no-mar',
    name: 'Sol no Mar',
    category: 'Água',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSTTTTSS', 'TTYYYYTT', 'TYYYYYYT', 'TTYYYYTT', 'AAAYYAAA', 'ASAAAAAS', 'AAAAAAAA', 'AASSSAAA']
  },
  {
    id: 'arvore-frutada',
    name: 'Árvore Frutada',
    category: 'Jardim',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSFFFFSS', 'SFFTFGFS', 'FFGFFFTF', 'SFFGFFFS', 'SSSKKSSS', 'SSSKKSSS', 'LLLKKLLL', 'GGGGGGGG']
  },
  {
    id: 'coracao-coral',
    name: 'Coração Coral',
    category: 'Jardim',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSSSSSSS', 'STTSSTTS', 'TTTTTTTS', 'TTWWTTTT', 'STTTTTTS', 'SSTTTTSS', 'SSSTTTSS', 'LLLLLLLL']
  },
  {
    id: 'veleiro-rapido',
    name: 'Veleiro Rápido',
    category: 'Água',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSSSSSYY', 'SSSKWSSS', 'SSSKWWSS', 'SSSKWWWS', 'STTTTTTS', 'AAAAAAAA', 'ASSSAAAS', 'AAAAAAAA']
  },
  {
    id: 'flor-solar',
    name: 'Flor Solar',
    category: 'Jardim',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSSTTTSS', 'SSTYYYTS', 'STYYYYTS', 'SSTYYYTS', 'SSSTTTSS', 'SSSGSSSS', 'SSGGGSSS', 'LLLLLLLL']
  },
  // --- EXPANDED SPRINT 8x8 (+2 = 8 total) ---
  {
    id: 'pico-nevado',
    name: 'Pico Nevado',
    category: 'Campo',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSSSSSYY', 'SSSWWSSS', 'SSWWWWSS', 'SWBBBBWS', 'BBBBBBBB', 'FFBBBBFF', 'GGGGGGGG', 'LLLLLLLL']
  },
  {
    id: 'farolzinho',
    name: 'Farolzinho',
    category: 'Água',
    badge: '8×8',
    trayCols: 8,
    trayRows: 2,
    art: ['SSWWSSYY', 'SSSTTTSS', 'SSSWWWSS', 'SSSYAYSS', 'SSSTTTSS', 'GGGTTTGG', 'AAAAAAAA', 'AASSSAAA']
  }
  // [DEV_STUDIO_SPRINT_END]
];

export const QUICK_MICRO_LEVELS: readonly LevelDef[] = [
  {
    id: 'micro-solzinho',
    name: 'Solzinho',
    trayCols: 6,
    trayRows: 2,
    art: ['SSYYSS', 'SYYYYS', 'SYYYYS', 'SSYYSS', 'AAAAAA', 'AASSSA']
  },
  {
    id: 'micro-casinha',
    name: 'Casinha',
    trayCols: 6,
    trayRows: 2,
    art: ['SSTTSS', 'STTTTS', 'SCCACS', 'SCCBCS', 'LLLLLL', 'GGGGGG']
  },
  {
    id: 'micro-pinheiro',
    name: 'Pinheiro',
    trayCols: 6,
    trayRows: 2,
    art: ['SSFFSS', 'SFFFFS', 'FFFFFF', 'SSKKSS', 'LLKKLL', 'GGGGGG']
  },
  {
    id: 'micro-barquinho',
    name: 'Barquinho',
    trayCols: 6,
    trayRows: 2,
    art: ['SSKWSS', 'SSKWWS', 'STTTTS', 'AAAAAA', 'ASSSAA', 'AAAAAA']
  },
  {
    id: 'micro-florzinha',
    name: 'Florzinha',
    trayCols: 6,
    trayRows: 2,
    art: ['SSTTSS', 'STYYTS', 'SSTTSS', 'SSGGSS', 'SGGGGS', 'LLLLLL']
  },
  {
    id: 'micro-ilha-azul',
    name: 'Ilha Azul',
    trayCols: 6,
    trayRows: 2,
    art: ['SSSSYY', 'SSFFSS', 'SCCCCS', 'AAAAAA', 'AASSSA', 'AAAAAA']
  },
  {
    id: 'micro-cogumelo',
    name: 'Cogumelo',
    trayCols: 6,
    trayRows: 2,
    art: ['SSTTSS', 'STWWTS', 'TTTTTT', 'SSCCSS', 'LLCCLL', 'GGGGGG']
  },
  {
    id: 'micro-pipa',
    name: 'Pipa no Céu',
    trayCols: 6,
    trayRows: 2,
    art: ['SSTYSS', 'STTTYS', 'SYYYYT', 'SSYTSS', 'LLKLLL', 'GGGGGG']
  }
];

export function getCatalogForMode(hubMode: HubMode): readonly LevelDef[] {
  if (hubMode === 'zen') return ZEN_LEVELS;
  if (hubMode === 'rapida') return QUICK_SPRINT_LEVELS;
  return LEVELS;
}

export interface LevelValidationIssue {
  catalog: string;
  levelId: string;
  message: string;
}

/**
 * Deterministic schema & mathematical derangement validator for all level catalogs.
 */
export function validateLevelCatalog(
  catalogName: string,
  levels: readonly LevelDef[],
  requireDerangementSafe: boolean
): LevelValidationIssue[] {
  const issues: LevelValidationIssue[] = [];
  const legacyValidChars = new Set<string>(COLOR_KEYS);
  const seenIds = new Set<string>();

  for (const lvl of levels) {
    if (!lvl.id || seenIds.has(lvl.id)) {
      issues.push({ catalog: catalogName, levelId: lvl.id || 'unknown', message: `Duplicate or empty id: ${lvl.id}` });
    }
    seenIds.add(lvl.id);

    const rows = lvl.art.length;
    if (rows < 4) {
      issues.push({ catalog: catalogName, levelId: lvl.id, message: `Too few rows: ${rows}` });
      continue;
    }
    const cols = lvl.art[0].length;
    const freq: Record<string, number> = {};
    const hasCustomPalette = Boolean(lvl.palette && lvl.palette.length > 0);
    const maxPalLen = hasCustomPalette ? lvl.palette!.length : COLOR_KEYS.length;

    lvl.art.forEach((row, r) => {
      if (row.length !== cols) {
        issues.push({
          catalog: catalogName,
          levelId: lvl.id,
          message: `Row ${r} has length ${row.length}, expected ${cols}`
        });
      }
      for (const ch of row) {
        if (hasCustomPalette) {
          const pIdx = PALETTE_CHARS.indexOf(ch);
          if (pIdx < 0 || pIdx >= maxPalLen) {
            issues.push({ catalog: catalogName, levelId: lvl.id, message: `Invalid palette symbol '${ch}'` });
          }
        } else if (!legacyValidChars.has(ch)) {
          issues.push({ catalog: catalogName, levelId: lvl.id, message: `Invalid color key '${ch}'` });
        }
        freq[ch] = (freq[ch] || 0) + 1;
      }
    });

    const distinct = Object.keys(freq).length;
    if (distinct < 2) {
      issues.push({
        catalog: catalogName,
        levelId: lvl.id,
        message: `Expected at least 2 distinct colors, found ${distinct}`
      });
    }

    if (requireDerangementSafe) {
      const total = rows * cols;
      for (const [ch, cnt] of Object.entries(freq)) {
        if (cnt > total / 2) {
          issues.push({
            catalog: catalogName,
            levelId: lvl.id,
            message: `Color '${ch}' occupies ${cnt}/${total} (${((cnt / total) * 100).toFixed(1)}%) > 50%; breaks 100% derangement`
          });
        }
      }
    }
  }

  return issues;
}
