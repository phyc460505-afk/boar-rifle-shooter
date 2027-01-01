// 0점 사격 + 본게임 3라운드 스테이지 정의

function randRange(min, max, step = 1) {
  const count = Math.floor((max - min) / step) + 1;
  return min + Math.floor(Math.random() * count) * step;
}

function pickOne(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const ZEROING_STAGE = {
  id: 'zeroing',
  name: '영점 사격 · 100m',
  distanceM: 100,
  windSpeedMs: 0,
  windDirDeg: 90,
  windLabel: '무풍',
  groundTempC: 20,
  tempNote: '표준',
  shotsAllowed: 3,
};

const WIND_DIR_OPTIONS = [
  { deg: 90, label: '우측 횡풍 →' },
  { deg: -90, label: '← 좌측 횡풍' },
  { deg: 45, label: '우측 사선 ↗ (70%)' },
  { deg: -45, label: '↖ 좌측 사선 (70%)' },
];

export function describeTemp(tempC) {
  if (tempC >= 35) return '고온 (상승기류)';
  if (tempC >= 26) return '온난 (약간 상승)';
  if (tempC <= 10) return '저온 (밀도↑ 하강)';
  return '표준';
}

/**
 * 본게임 3라운드 동적 생성 (매 게임마다 거리·바람·지면온도가 자연스럽게 변함)
 */
export function generateHuntingStages() {
  // Round 1: 근거리 초원 (입문)
  const r1Dir = pickOne(WIND_DIR_OPTIONS.slice(0, 2)); // 정횡풍 위주
  const r1Temp = randRange(24, 30, 2);

  // Round 2: 계곡 능선 (중거리 + 사선/중강풍 + 고온/저온)
  const r2Dir = pickOne(WIND_DIR_OPTIONS);
  const r2Temp = Math.random() < 0.5 ? randRange(34, 38, 2) : randRange(6, 12, 2);

  // Round 3: 고지대 원거리 (장거리 + 강풍 + 극한 지면온도)
  const r3Dir = pickOne(WIND_DIR_OPTIONS);
  const r3Temp = Math.random() < 0.5 ? randRange(38, 44, 2) : randRange(2, 6, 2);

  return [
    {
      round: 1,
      name: 'ROUND 1/3 · 근거리 초원',
      distanceM: randRange(140, 160, 10),
      windSpeedMs: randRange(20, 40, 5) / 10, // 2.0 ~ 4.0 m/s
      windDirDeg: r1Dir.deg,
      windLabel: r1Dir.label,
      groundTempC: r1Temp,
      tempNote: describeTemp(r1Temp),
      boarSpeed: 42, // px/sec (world space)
      boarPauseChance: 0.45,
      skyTheme: 'morning',
    },
    {
      round: 2,
      name: 'ROUND 2/3 · 계곡 능선',
      distanceM: randRange(210, 240, 10),
      windSpeedMs: randRange(45, 70, 5) / 10, // 4.5 ~ 7.0 m/s
      windDirDeg: r2Dir.deg,
      windLabel: r2Dir.label,
      groundTempC: r2Temp,
      tempNote: describeTemp(r2Temp),
      boarSpeed: 58,
      boarPauseChance: 0.25,
      skyTheme: 'noon',
    },
    {
      round: 3,
      name: 'ROUND 3/3 · 원거리 고지대',
      distanceM: randRange(280, 320, 10),
      windSpeedMs: randRange(65, 90, 5) / 10, // 6.5 ~ 9.0 m/s
      windDirDeg: r3Dir.deg,
      windLabel: r3Dir.label,
      groundTempC: r3Temp,
      tempNote: describeTemp(r3Temp),
      boarSpeed: 70,
      boarPauseChance: 0.15,
      skyTheme: 'dusk',
    },
  ];
}
