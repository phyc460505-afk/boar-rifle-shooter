// 탄도학 물리 및 클릭 계산 엔진
// 좌표 규약:
//   elev(+): 상(UP), elev(-): 하(DOWN)
//   wind(+): 우(RIGHT), wind(-): 좌(LEFT)

export const PIXELS_PER_CLICK = 6.5;

/**
 * 거리(m)에 따른 중력 낙차 (클릭, 100m 기준 = 0, 음수 = 아래로 떨어짐)
 */
export function calcDropClicks(distanceM) {
  const d100 = (distanceM - 100) / 100;
  if (d100 <= 0) return 0;
  return -(3.6 * d100 + 2.4 * d100 * d100);
}

/**
 * 횡풍 편차 (클릭)
 * windDirDeg: 바람이 불어가는 방향 각도 (90 = 우측으로 100% 횡풍, -90 = 좌측으로 100% 횡풍)
 * 양수 = 탄착점이 오른쪽으로 밀림, 음수 = 왼쪽으로 밀림
 */
export function calcWindClicks(distanceM, windSpeedMs, windDirDeg) {
  const rad = (windDirDeg * Math.PI) / 180;
  const crosswind = windSpeedMs * Math.sin(rad);
  return crosswind * (distanceM / 100) * 0.6;
}

/**
 * 지면 온도(°C)에 따른 탄도 변화 (클릭, 20°C 기준 = 0)
 * 고온(>20°C): 공기 밀도 감소 + 상승기류 -> 탄착점 상승(+)
 * 저온(<20°C): 공기 밀도 증가 -> 탄착점 하강(-)
 */
export function calcTempClicks(distanceM, groundTempC) {
  return ((groundTempC - 20) / 10) * (distanceM / 100) * 0.8;
}

/**
 * 소총 고유 기계적 분산 (약 ±0.22 클릭의 미세 산포)
 */
export function calcMechanicalSpread() {
  const r = () => (Math.random() - 0.5) * 0.44;
  return { elev: r(), wind: r() };
}

/**
 * 사격 1발의 전체 탄도 편차(조준점 대비 최종 탄착점 오프셋, 클릭 단위) 계산
 */
export function computeShotBallistics({
  distanceM,
  windSpeedMs,
  windDirDeg,
  groundTempC,
  residualZeroElev,
  residualZeroWind,
  sightElev,
  sightWind,
}) {
  const dropElev = calcDropClicks(distanceM);
  const tempElev = calcTempClicks(distanceM, groundTempC);
  const windDrift = calcWindClicks(distanceM, windSpeedMs, windDirDeg);
  const spread = calcMechanicalSpread();

  const totalElevClicks =
    residualZeroElev + dropElev + tempElev + sightElev + spread.elev;
  const totalWindClicks =
    residualZeroWind + windDrift + sightWind + spread.wind;

  return {
    totalElevClicks,
    totalWindClicks,
    offsetPxX: totalWindClicks * PIXELS_PER_CLICK,
    offsetPxY: -totalElevClicks * PIXELS_PER_CLICK, // Canvas Y축은 아래가 +
    breakdown: {
      residualZeroElev,
      residualZeroWind,
      dropElev,
      tempElev,
      windDrift,
      sightElev,
      sightWind,
      spreadElev: spread.elev,
      spreadWind: spread.wind,
    },
  };
}

/**
 * 초기 랜덤 영점 오차 생성 (너무 작지 않게 각 축 3~6 클릭 범위)
 */
export function generateInitialZeroError() {
  const pick = () => {
    const mag = 3 + Math.floor(Math.random() * 4); // 3, 4, 5, 6
    const sign = Math.random() < 0.5 ? -1 : 1;
    return mag * sign;
  };
  return {
    elev: pick(),
    wind: pick(),
  };
}

export function formatSigned(val, decimals = 1) {
  const fixed = Number(val).toFixed(decimals);
  return Number(fixed) > 0 ? `+${fixed}` : fixed;
}

export function formatClickLabel(axis, val) {
  const rounded = Math.round(val);
  if (rounded === 0) return '0 클릭';
  if (axis === 'elev') {
    return rounded > 0 ? `상 +${rounded} 클릭` : `하 ${rounded} 클릭`;
  }
  return rounded > 0 ? `우 +${rounded} 클릭` : `좌 ${rounded} 클릭`;
}
