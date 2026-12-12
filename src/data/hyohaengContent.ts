import type {
  GraduationFortune,
  PoseMissionSet,
  ShootMode,
} from '../types/photobooth';

// 효행초등학교 공식 상징 및 2026년 12월 31일 졸업식 맞춤 데이터
export const HYOHAENG_SCHOOL_INFO = {
  schoolName: '효행초등학교',
  schoolNameEn: 'HYOHAENG ELEMENTARY SCHOOL',
  location: '경기도 화성시 봉담읍',
  foundedYear: 2017,
  defaultEdition: '제10회 졸업식',
  graduationDate: '2026. 12. 31.',
  graduationDateKr: '2026년 12월 31일 (목)',
  serialPrefix: '20261231-HYOHAENG-6TH',
  motto: '당당하게 · 바르게 · 조화롭게',
  symbols: {
    flower: { name: '꽃창포', meaning: '기쁜 소식과 우아한 품격' },
    tree: { name: '대나무', meaning: '올곧은 마음과 푸른 성장' },
    bird: { name: '독수리', meaning: '넓은 세상을 향한 당당한 비상' },
  },
  classPresets: [
    '6학년 1반',
    '6학년 2반',
    '6학년 3반',
    '6학년 4반',
    '6학년 5반',
    '6학년 6반',
    '6학년 7반',
    '6학년 8반',
    '6학년 9반',
    '6학년 10반',
    '효행초 6학년',
  ],
} as const;

// 촬영 대상별 4컷 포즈 디렉터 미션 (재미와 감동을 동시에!)
export const POSE_MISSIONS: Record<ShootMode, PoseMissionSet> = {
  friends: {
    mode: 'friends',
    label: '단짝 친구와',
    emoji: '✌️',
    description: '6년 우정 영원히! 유쾌한 찐친 포즈 미션',
    cuts: [
      '1컷: 가장 해맑게 브이(✌️) 또는 볼하트!',
      '2컷: 학사모 던지듯 두 손 번쩍 만세! 🙌',
      '3컷: 서로 얼굴 몰아주기 or 개구쟁이 표정 😜',
      '4컷: 어깨동무하고 중학생 멋짐 폭발 포즈 😎',
    ],
    defaultMessage: '함께여서 빛났던 효행초 6학년, 우리 우정 포에버 ✨',
  },
  family: {
    mode: 'family',
    label: '부모님·가족과',
    emoji: '💐',
    description: '6년 동안 키워주신 부모님과 감동 가족네컷',
    cuts: [
      '1컷: 졸업 꽃다발 들고 온 가족 환한 미소 😊',
      '2컷: 부모님과 머리 위로 커다란 하트 🫶',
      '3컷: 부모님 볼에 뽀뽀하거나 꼭 안아드리기 🥰',
      '4컷: "잘 키웠다 / 잘 자랐다" 엄지 척! 👍',
    ],
    defaultMessage: '6년 동안 사랑으로 키워주셔서 감사합니다, 사랑해요 ❤️',
  },
  teacher: {
    mode: 'teacher',
    label: '선생님과 함께',
    emoji: '🎓',
    description: '1년 동안 이끌어주신 담임선생님과 사제동행 네컷',
    cuts: [
      '1컷: 선생님과 나란히 공손+발랄 꽃받침 🌸',
      '2컷: 선생님을 향한 손하트 총공격! 💕',
      '3컷: 우리 반 시그니처 포즈 or 파이팅 주먹 ✊',
      '4컷: 중학교 가서도 잊지 않겠습니다 경례! 🫡',
    ],
    defaultMessage: '선생님 가르침 덕분에 멋지게 자랐습니다! 감사합니다 🎓',
  },
  solo: {
    mode: 'solo',
    label: '나만의 졸업 프로필',
    emoji: '🦅',
    description: '효행 독수리처럼 비상하는 주인공 단독 네컷',
    cuts: [
      '1컷: 졸업생 대표처럼 당당하고 반듯한 미소 ✨',
      '2컷: 볼콕 or 윙크! 아이돌 포토카드 포즈 😉',
      '3컷: "초딩 탈출 실화냐?" 깜짝 놀란 표정 😲',
      '4컷: 2027 중학생 시동 거는 자신만만 포즈 🚀',
    ],
    defaultMessage: '안녕 효행초등학교, 나의 가장 반짝이던 열세 살 🌟',
  },
};

// 원탭으로 고를 수 있는 타임캡슐 한 줄 문구 프리셋
export const CAPSULE_MESSAGE_PRESETS: { category: string; items: string[] }[] = [
  {
    category: '감동 & 추억',
    items: [
      '안녕 효행초등학교, 나의 가장 예쁜 시절 🎓',
      '2026년 마지막 날, 새로운 시작을 응원해 ✨',
      '꽃창포처럼 피어나 독수리처럼 높게 날자 🦅',
      '당당하게 바르게 조화롭게! 효행초 졸업생 화이팅!',
    ],
  },
  {
    category: '유쾌 & 초6 감성',
    items: [
      '초딩 탈출! 2027 중딩 시동 걸어봅니다 🚗💨',
      '우리 벌써 중학생이라니... 이거 실화냐?! 😆',
      '중학교 가서도 나 같은 친구 없다? 연락 잘해라!',
      '효행초 최고 아웃풋들 졸업 축하해 🎉',
    ],
  },
  {
    category: '부모님·선생님 감사',
    items: [
      '엄마 아빠, 6년 동안 키워주셔서 감사합니다 💐',
      '선생님 사랑합니다! 중학교 가서도 놀러 올게요 ❤️',
      '우리 가족 2026년 수고 많았고 2027년도 행복하자!',
      '6년 동안 무럭무럭 멋지게 자라줘서 고마워 🌱',
    ],
  },
];

// 사진 인화 시 함께 뽑히는 '2027 중학교 응원 행운 부적 (효행 캡슐 뽑기)' 12종
export const GRADUATION_FORTUNES: GraduationFortune[] = [
  {
    id: 'bestie-luck',
    title: '평생 단짝 당첨운',
    badge: '우정 대길 ★',
    emoji: '🤝',
    message: '중학교 첫날, 눈만 마주쳐도 통하는 평생 단짝 친구를 만나게 됩니다!',
    luckyItem: '새 필통과 네임펜',
  },
  {
    id: 'eagle-fly',
    title: '효행 독수리 비상운',
    badge: '성장 특길 ★',
    emoji: '🦅',
    message: '숨겨져 있던 나의 진짜 재능이 중학교 동아리와 수업에서 활짝 빛납니다!',
    luckyItem: '교복 명찰',
  },
  {
    id: 'lunch-legend',
    title: '급식 매일 레전드운',
    badge: '행복 만점 ★',
    emoji: '🍱',
    message: '가는 중학교마다 급식이 맛집! 좋아하는 반찬이 나오는 날엔 항상 1등 줄!',
    luckyItem: '단정한 수저 세트',
  },
  {
    id: 'homeroom-angel',
    title: '천사 담임선생님운',
    badge: '인복 대길 ★',
    emoji: '🍀',
    message: '나의 이야기를 따뜻하게 들어주시는 최고의 중학교 담임선생님을 만납니다!',
    luckyItem: '밝은 첫인사',
  },
  {
    id: 'focus-master',
    title: '찍는 것도 정답운',
    badge: '학업 상승 ★',
    emoji: '💯',
    message: '수업 시간에 들은 내용이 시험지에 쏙쏙! 중학교 첫 시험에서 깜짝 성취를 이룹니다!',
    luckyItem: '형광펜 3색 세트',
  },
  {
    id: 'bamboo-tall',
    title: '대나무 폭풍 성장운',
    badge: '건강 대길 ★',
    emoji: '🎋',
    message: '효행초 교목 대나무처럼 몸도 마음도 쑥쑥! 체력과 키가 멋지게 자라납니다!',
    luckyItem: '아침 스트레칭',
  },
  {
    id: 'iris-news',
    title: '꽃창포 기쁜 소식운',
    badge: '행운 만개 ★',
    emoji: '🪻',
    message: '효행초 교화 꽃창포의 꽃말처럼 2027년 내내 기쁜 소식만 찾아옵니다!',
    luckyItem: '보라색 포인트 소품',
  },
  {
    id: 'popularity-star',
    title: '반 분위기 메이커운',
    badge: '인기 폭발 ★',
    emoji: '🌟',
    message: '어색한 새 학기 교실도 내가 한마디 하면 웃음꽃 만발! 모두가 먼저 말 걸어옵니다!',
    luckyItem: '환한 눈웃음',
  },
  {
    id: 'family-harmony',
    title: '우리 가족 웃음꽃운',
    badge: '가정 화목 ★',
    emoji: '🏡',
    message: '사춘기도 끄떡없는 다정한 대화! 온 가족에게 2027년 큰 행운과 웃음이 가득합니다!',
    luckyItem: '오늘 찍은 졸업네컷',
  },
  {
    id: 'newyear-wish',
    title: '12월 31일 소원성취운',
    badge: '연말 스페셜 ★',
    emoji: '🎆',
    message: '2026년 마지막 날 졸업한 특별한 주인공! 새해 첫 소원이 그대로 이루어집니다!',
    luckyItem: '새해 다이어리',
  },
  {
    id: 'confident-leader',
    title: '당당한 리더십운',
    badge: '자신감 만렙 ★',
    emoji: '👑',
    message: '발표도 모둠활동도 막힘없이 척척! 당당하고 바른 모습으로 친구들의 신뢰를 얻습니다!',
    luckyItem: '손목시계',
  },
  {
    id: 'dream-compass',
    title: '꿈의 나침반 발견운',
    badge: '미래 반짝 ★',
    emoji: '🧭',
    message: '내가 진짜 좋아하고 가슴 뛰는 일이 무엇인지 발견하는 설레는 중학교 시절이 됩니다!',
    luckyItem: '좋아하는 책 한 권',
  },
];

export function drawRandomFortune(excludeId?: string): GraduationFortune {
  const pool = excludeId
    ? GRADUATION_FORTUNES.filter((f) => f.id !== excludeId)
    : GRADUATION_FORTUNES;
  return pool[Math.floor(Math.random() * pool.length)];
}
