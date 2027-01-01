import { PIXELS_PER_CLICK } from './ballistics.js';

/**
 * 거리에 따른 멧돼지 시각 스케일 (100m = 1.0, 원거리에서도 모바일에서 식별 가능하도록 0.78승 적용)
 */
export function getBoarScale(distanceM) {
  return Math.pow(100 / distanceM, 0.78);
}

/**
 * 멧돼지 로컬 좌표계 기준 히트박스 판정
 * (boar.x, boar.y)는 멧돼지 몸통 중심(지면 위)
 */
export function evaluateBoarHit(impactWorldX, impactWorldY, boar) {
  const s = boar.scale;
  // 멧돼지 진행 방향(1: 우측, -1: 좌측)에 맞춰 로컬 좌표 변환
  const lx = ((impactWorldX - boar.x) * boar.dir) / s;
  const ly = (impactWorldY - boar.y) / s;

  // 급소 1: 머리/뇌 (앞쪽 상단)
  const headDx = lx - 48;
  const headDy = ly + 7;
  if (headDx * headDx + headDy * headDy <= 19 * 19) {
    return { hit: true, zone: 'vital_head', label: '급소 명중 (머리)', score: 150 };
  }

  // 급소 2: 심장/폐 (앞가슴)
  const heartDx = (lx - 18) / 18;
  const heartDy = (ly - 4) / 16;
  if (heartDx * heartDx + heartDy * heartDy <= 1) {
    return { hit: true, zone: 'vital_heart', label: '급소 명중 (심장)', score: 120 };
  }

  // 몸통 타원
  const bodyDx = lx / 56;
  const bodyDy = ly / 31;
  if (bodyDx * bodyDx + bodyDy * bodyDy <= 1) {
    return { hit: true, zone: 'body', label: '몸통 명중', score: 70 };
  }

  // 머리 외곽
  const snoutDx = (lx - 54) / 22;
  const snoutDy = (ly + 4) / 18;
  if (snoutDx * snoutDx + snoutDy * snoutDy <= 1) {
    return { hit: true, zone: 'body', label: '두부 외곽 명중', score: 80 };
  }

  return { hit: false, zone: 'miss', label: '빗나감 · 멧돼지 도주', score: 0 };
}

/**
 * 2.5D 멧돼지 그리기 (로컬 원점 = 몸통 중심, 우측(+X)을 바라보는 기준)
 */
export function drawBoarSprite(ctx, x, y, scale, dir, animPhase, showZones = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);

  const legSwing = Math.sin(animPhase) * 10;
  const bob = Math.abs(Math.cos(animPhase)) * 2.5;
  ctx.translate(0, -bob);

  // 지면 그림자
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 38 + bob, 58, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 뒤쪽 다리
  ctx.strokeStyle = '#251e19';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-32, 16);
  ctx.lineTo(-35 - legSwing, 38);
  ctx.moveTo(26, 16);
  ctx.lineTo(28 + legSwing, 38);
  ctx.stroke();

  // 꼬리
  ctx.strokeStyle = '#362b23';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-54, -4);
  ctx.quadraticCurveTo(-66, -12 + Math.sin(animPhase * 2) * 3, -63, 2);
  ctx.stroke();

  // 몸통
  const bodyGrad = ctx.createLinearGradient(0, -34, 0, 30);
  bodyGrad.addColorStop(0, '#4f3f34');
  bodyGrad.addColorStop(0.55, '#3b2e25');
  bodyGrad.addColorStop(1, '#261d17');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 31, 0, 0, Math.PI * 2);
  ctx.fill();

  // 등 갈기(강모)
  ctx.fillStyle = '#211914';
  ctx.beginPath();
  ctx.moveTo(-42, -22);
  ctx.quadraticCurveTo(0, -40, 36, -24);
  ctx.lineTo(30, -18);
  ctx.quadraticCurveTo(0, -28, -38, -16);
  ctx.closePath();
  ctx.fill();

  // 앞쪽 다리
  ctx.strokeStyle = '#3a2d24';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(-26, 18);
  ctx.lineTo(-24 + legSwing, 40);
  ctx.moveTo(32, 16);
  ctx.lineTo(30 - legSwing, 40);
  ctx.stroke();

  // 머리 & 주둥이
  ctx.fillStyle = '#3d3027';
  ctx.beginPath();
  ctx.moveTo(32, -22);
  ctx.lineTo(66, -12);
  ctx.lineTo(74, 2);
  ctx.lineTo(65, 11);
  ctx.lineTo(36, 16);
  ctx.closePath();
  ctx.fill();

  // 코 끝
  ctx.fillStyle = '#5c463d';
  ctx.beginPath();
  ctx.ellipse(73, 2, 4.5, 6.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // 송곳니 (엄니)
  ctx.strokeStyle = '#efe7d2';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(60, 7);
  ctx.quadraticCurveTo(68, 5, 69, -4);
  ctx.stroke();

  // 귀
  ctx.fillStyle = '#2a201a';
  ctx.beginPath();
  ctx.moveTo(40, -18);
  ctx.lineTo(44, -31);
  ctx.lineTo(52, -19);
  ctx.closePath();
  ctx.fill();

  // 눈
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(52, -7, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(52.7, -7.8, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // 리플레이 전용 급소 영역 가이드
  if (showZones) {
    ctx.strokeStyle = 'rgba(255, 210, 90, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    // 심장
    ctx.beginPath();
    ctx.ellipse(18, 4, 18, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 머리
    ctx.beginPath();
    ctx.arc(48, -7, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

/**
 * 바람 방향 & 세기를 보여주는 깃발 렌더링
 */
function drawWindFlag(ctx, x, y, windSpeedMs, windDirDeg, timeSec) {
  ctx.save();
  ctx.translate(x, y);

  // 깃대
  ctx.strokeStyle = '#d7dfd9';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -68);
  ctx.stroke();

  // 꼭대기 구슬
  ctx.fillStyle = '#f0b955';
  ctx.beginPath();
  ctx.arc(0, -70, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // 깃발 길이·처짐·펄럭임 계산
  const rad = (windDirDeg * Math.PI) / 180;
  const sinDir = Math.sin(rad); // -1 ~ +1
  const dirSign = sinDir >= 0 ? 1 : -1;
  const absCross = Math.abs(sinDir); // 1.0(정횡풍) or 0.707(사선)
  const strength = Math.min(1, windSpeedMs / 9);

  if (windSpeedMs < 0.2) {
    // 무풍: 축 늘어짐
    ctx.fillStyle = '#d9534f';
    ctx.beginPath();
    ctx.moveTo(0, -66);
    ctx.lineTo(8, -62);
    ctx.lineTo(6, -38);
    ctx.lineTo(0, -44);
    ctx.closePath();
    ctx.fill();
  } else {
    const flagLen = (18 + strength * 34) * (0.65 + 0.35 * absCross);
    const droop = (1 - strength) * 16;
    const freq = 4 + windSpeedMs * 1.3;
    const wave1 = Math.sin(timeSec * freq) * (2 + strength * 4);
    const wave2 = Math.sin(timeSec * freq - 1.4) * (3 + strength * 5);

    ctx.fillStyle = '#e04f44';
    ctx.beginPath();
    ctx.moveTo(0, -66);
    ctx.quadraticCurveTo(
      dirSign * flagLen * 0.5,
      -66 + droop * 0.4 + wave1,
      dirSign * flagLen,
      -59 + droop + wave2
    );
    ctx.lineTo(dirSign * flagLen * 0.88, -51 + droop + wave2 * 0.8);
    ctx.quadraticCurveTo(
      dirSign * flagLen * 0.45,
      -52 + droop * 0.3 + wave1 * 0.8,
      0,
      -49
    );
    ctx.closePath();
    ctx.fill();

    // 깃발 흰 줄무늬 (시인성 강화)
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dirSign * flagLen * 0.25, -62 + droop * 0.15);
    ctx.lineTo(dirSign * flagLen * 0.25, -52 + droop * 0.15);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 100m 영점 사격 표적지 렌더링 (월드 좌표 0, 0 기준)
 */
function drawZeroTargetWorld(ctx, x, y, shots) {
  ctx.save();
  ctx.translate(x, y);

  // 나무 지지대
  ctx.fillStyle = '#5a432e';
  ctx.fillRect(-58, 72, 10, 48);
  ctx.fillRect(48, 72, 10, 48);

  // 표적판 배경
  const size = 156;
  const half = size / 2;
  ctx.fillStyle = '#ebe6d8';
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.fillRect(-half, -half, size, size);
  ctx.strokeRect(-half, -half, size, size);

  // 2클릭 격자선
  const stepPx = PIXELS_PER_CLICK * 2;
  ctx.strokeStyle = 'rgba(40, 65, 50, 0.24)';
  ctx.lineWidth = 1;
  for (let d = -half + stepPx; d < half; d += stepPx) {
    ctx.beginPath();
    ctx.moveTo(d, -half);
    ctx.lineTo(d, half);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-half, d);
    ctx.lineTo(half, d);
    ctx.stroke();
  }

  // 중앙 십자축
  ctx.strokeStyle = 'rgba(25, 35, 28, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.lineTo(half, 0);
  ctx.moveTo(0, -half);
  ctx.lineTo(0, half);
  ctx.stroke();

  // 과녁 동심원
  [52, 34, 17].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = idx === 2 ? '#1f2822' : 'transparent';
    if (idx === 2) ctx.fill();
    ctx.strokeStyle = '#253029';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // 중앙 불스아이 점
  ctx.fillStyle = '#d9534f';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 사격된 탄흔 표시
  shots.forEach((s) => {
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(s.impactWorldX, s.impactWorldY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0b955';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  ctx.restore();
}

/**
 * 1인칭 철조준기(가늠자·가늠쇠) 오버레이
 */
function drawIronSights(ctx, w, h, recoilY, muzzleFlashAlpha, sightElev, sightWind) {
  const cx = w / 2;
  const cy = h / 2;

  ctx.save();
  ctx.translate(0, recoilY);

  // 총구 섬광
  if (muzzleFlashAlpha > 0.01) {
    const grad = ctx.createRadialGradient(cx, cy - 8, 4, cx, cy - 8, 70);
    grad.addColorStop(0, `rgba(255, 245, 190, ${muzzleFlashAlpha})`);
    grad.addColorStop(0.5, `rgba(255, 160, 50, ${muzzleFlashAlpha * 0.6})`);
    grad.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  // 상단/하단 비네팅 (시선 집중)
  const vig = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.32, cx, cy, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,10,8,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 가늠쇠 보호 날개 (양옆 반원 링)
  ctx.strokeStyle = '#181c1a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 42, Math.PI * 0.78, Math.PI * 1.25);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 42, -Math.PI * 0.25, Math.PI * 0.22);
  ctx.stroke();

  // 가늠자(리어 사이트) 수평 바 + 중앙 홈
  ctx.fillStyle = '#141816';
  const notchHalf = 18;
  const barTop = cy + 2;
  ctx.fillRect(cx - 125, barTop, 125 - notchHalf, 16);
  ctx.fillRect(cx + notchHalf, barTop, 125 - notchHalf, 16);

  // 리어 사이트 하단 총신/리시버 실루엣
  ctx.fillStyle = '#101412';
  ctx.beginPath();
  ctx.moveTo(cx - 130, barTop + 16);
  ctx.lineTo(cx + 130, barTop + 16);
  ctx.lineTo(cx + 165, h + 30);
  ctx.lineTo(cx - 165, h + 30);
  ctx.closePath();
  ctx.fill();

  // 리어 사이트 미세 눈금 하이라이트
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(cx - notchHalf - 6, barTop + 3, 3, 9);
  ctx.fillRect(cx + notchHalf + 3, barTop + 3, 3, 9);

  // 중앙 가늠쇠 기둥 (Front Sight Post — 정점 (cx, cy)가 정확한 조준점!)
  ctx.fillStyle = '#1d2220';
  ctx.fillRect(cx - 3.2, cy, 6.4, 34);

  // 가늠쇠 정점 주황/형광 도트 (모바일 시인성)
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // 현재 가늠쇠 클릭 수치를 총신 하단에 각인처럼 표시
  ctx.fillStyle = 'rgba(240, 185, 85, 0.72)';
  ctx.font = '700 10px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  const eStr = sightElev > 0 ? `+${sightElev}` : `${sightElev}`;
  const wStr = sightWind > 0 ? `+${sightWind}` : `${sightWind}`;
  ctx.fillText(`ELEV ${eStr}  |  WIND ${wStr}`, cx, barTop + 36);

  ctx.restore();
}

/**
 * 메인 사격 뷰포트 렌더링
 */
export function renderMainViewport(ctx, w, h, state, timeSec) {
  ctx.clearRect(0, 0, w, h);

  const stage = state.currentStage;
  const cx = w / 2;
  const cy = h / 2;

  // 카메라 오프셋 (조준점 aimX, aimY가 화면 중앙 cx, cy에 오도록 월드를 반대로 이동)
  const worldOriginX = cx - state.aimX;
  const worldOriginY = cy - state.aimY;

  // 1. 하늘 그라데이션
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  if (stage.skyTheme === 'dusk') {
    skyGrad.addColorStop(0, '#303b54');
    skyGrad.addColorStop(0.55, '#8c6b58');
    skyGrad.addColorStop(1, '#d1a377');
  } else if (stage.skyTheme === 'noon') {
    skyGrad.addColorStop(0, '#4f82b0');
    skyGrad.addColorStop(0.65, '#9ec3d9');
    skyGrad.addColorStop(1, '#d8e6dc');
  } else {
    skyGrad.addColorStop(0, '#5a809c');
    skyGrad.addColorStop(0.6, '#a9c7c9');
    skyGrad.addColorStop(1, '#d9e3d0');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  const horizonY = worldOriginY - 26;

  // 2. 원경 산맥 (패럴랙스)
  ctx.fillStyle = stage.skyTheme === 'dusk' ? '#494754' : '#6b827a';
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 12);
  for (let px = -40; px <= w + 60; px += 40) {
    const wx = px + state.aimX * 0.25;
    const peak = Math.sin(wx * 0.011) * 26 + Math.cos(wx * 0.023) * 14;
    ctx.lineTo(px, horizonY - 22 - peak);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // 3. 중경 능선
  ctx.fillStyle = stage.skyTheme === 'dusk' ? '#454f3d' : '#587255';
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 16);
  for (let px = -40; px <= w + 60; px += 35) {
    const wx = px + state.aimX * 0.55;
    const hill = Math.sin(wx * 0.015 + 1.2) * 12;
    ctx.lineTo(px, horizonY + 6 - hill);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // 4. 초원 지면
  const groundGrad = ctx.createLinearGradient(0, horizonY + 10, 0, h);
  groundGrad.addColorStop(0, '#6a7f52');
  groundGrad.addColorStop(0.5, '#4b5e39');
  groundGrad.addColorStop(1, '#2f3d24');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY + 10, w, h - (horizonY + 10));

  // 지면 원근 수평선/잔디 결
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const gy = horizonY + 16 + i * i * 7;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // 5. 바람 깃발 (우측 중경에 배치, 시야 내에서 바람 방향·세기를 직관적으로 확인)
  const flagWorldX = state.phase === 'zeroing' ? 122 : 112;
  const flagWorldY = 38;
  drawWindFlag(
    ctx,
    worldOriginX + flagWorldX,
    worldOriginY + flagWorldY,
    stage.windSpeedMs,
    stage.windDirDeg,
    timeSec
  );

  // 6. 표적지 (영점 사격) 또는 멧돼지 (본게임)
  if (state.phase === 'zeroing') {
    drawZeroTargetWorld(ctx, worldOriginX, worldOriginY, state.zeroShots);
  } else if (state.boar) {
    drawBoarSprite(
      ctx,
      worldOriginX + state.boar.x,
      worldOriginY + state.boar.y,
      state.boar.scale,
      state.boar.dir,
      state.boar.animPhase,
      false
    );
  }

  // 7. 방금 발사한 탄착 마커 (슬로우모션 연출 중)
  if (state.lastShotMarker) {
    const m = state.lastShotMarker;
    const sx = worldOriginX + m.impactWorldX;
    const sy = worldOriginY + m.impactWorldY;

    // 충격파 링
    ctx.strokeStyle = m.hit ? '#ffde6a' : '#ff5e57';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 6 + m.age * 22, 0, Math.PI * 2);
    ctx.stroke();

    // 탄착점 도트
    ctx.fillStyle = m.hit ? '#ffde6a' : '#ff4d45';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. 1인칭 철조준기 오버레이
  drawIronSights(
    ctx,
    w,
    h,
    state.recoilY,
    state.muzzleFlashAlpha,
    state.sightElev,
    state.sightWind
  );
}

/**
 * 영점 사격 결과 모달용 확대 표적지 렌더러
 */
export function renderZeroTargetCanvas(canvas, zeroShots, adjElev, adjWind) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const pxPerClick = 11; // 240px 폭 -> 약 ±10.9 클릭 표시

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ebe6d8';
  ctx.fillRect(0, 0, w, h);

  // 2클릭 격자
  ctx.strokeStyle = 'rgba(40, 65, 50, 0.25)';
  ctx.lineWidth = 1;
  for (let c = -10; c <= 10; c += 2) {
    const x = cx + c * pxPerClick;
    const y = cy - c * pxPerClick;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // 축 & 라벨
  ctx.strokeStyle = 'rgba(20, 30, 24, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(w, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, h);
  ctx.stroke();

  ctx.fillStyle = '#2a3830';
  ctx.font = '700 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('상(+)', cx, 13);
  ctx.fillText('하(-)', cx, h - 5);
  ctx.textAlign = 'left';
  ctx.fillText('좌(-)', 4, cy - 4);
  ctx.textAlign = 'right';
  ctx.fillText('우(+)', w - 4, cy - 4);

  // 과녁 원
  [6, 4, 2].forEach((clicks) => {
    ctx.beginPath();
    ctx.arc(cx, cy, clicks * pxPerClick, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(30, 42, 34, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  // 중앙 불스아이
  ctx.fillStyle = '#d9534f';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // 3발 탄착군 + 평균 탄착점(MPI)
  let sumW = 0;
  let sumE = 0;
  zeroShots.forEach((s, idx) => {
    sumW += s.impactClicksWind;
    sumE += s.impactClicksElev;
    const x = cx + s.impactClicksWind * pxPerClick;
    const y = cy - s.impactClicksElev * pxPerClick;

    ctx.fillStyle = '#141916';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0b955';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = '700 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${idx + 1}`, x, y + 3);
  });

  if (zeroShots.length > 0) {
    const mpiW = sumW / zeroShots.length;
    const mpiE = sumE / zeroShots.length;
    const mx = cx + mpiW * pxPerClick;
    const my = cy - mpiE * pxPerClick;

    // MPI 마커 (파란 십자)
    ctx.strokeStyle = '#2d7dd2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx - 8, my);
    ctx.lineTo(mx + 8, my);
    ctx.moveTo(mx, my - 8);
    ctx.lineTo(mx, my + 8);
    ctx.stroke();

    // 현재 보정 클릭을 적용했을 때의 예상 이동 화살표 (점선)
    if (adjElev !== 0 || adjWind !== 0) {
      const predX = cx + (mpiW + adjWind) * pxPerClick;
      const predY = cy - (mpiE + adjElev) * pxPerClick;

      ctx.strokeStyle = '#2e9e5b';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(predX, predY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(46, 158, 91, 0.25)';
      ctx.strokeStyle = '#2e9e5b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(predX, predY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/**
 * 탄착 리플레이 확대 캔버스 (조준점 vs 실제 탄착점 + 멧돼지 급소)
 */
export function renderReplayCanvas(canvas, snapshot) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;

  ctx.clearRect(0, 0, w, h);

  // 배경
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3a4a34');
  bg.addColorStop(1, '#222d1e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const { boar, aimWorldX, aimWorldY, impactWorldX, impactWorldY, hitResult } = snapshot;

  // 멧돼지가 캔버스 중앙에 보기 좋게 들어오도록 확대 배율 계산
  const zoom = 1.25 / boar.scale;

  ctx.save();
  ctx.translate(cx, cy + 4);

  // 멧돼지 그리기 (급소 가이드 표시)
  drawBoarSprite(ctx, 0, 0, 1.25, boar.dir, boar.animPhase, true);

  // 조준점 (노란 점선 십자)
  const aimDx = (aimWorldX - boar.x) * zoom;
  const aimDy = (aimWorldY - boar.y) * zoom;

  // 탄착점 (빨간/금색 점)
  const impDx = (impactWorldX - boar.x) * zoom;
  const impDy = (impactWorldY - boar.y) * zoom;

  // 조준 -> 탄착 편차 선
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(aimDx, aimDy);
  ctx.lineTo(impDx, impDy);
  ctx.stroke();
  ctx.setLineDash([]);

  // 조준점 마커
  ctx.strokeStyle = '#f0b955';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(aimDx - 7, aimDy);
  ctx.lineTo(aimDx + 7, aimDy);
  ctx.moveTo(aimDx, aimDy - 7);
  ctx.lineTo(aimDx, aimDy + 7);
  ctx.stroke();

  // 탄착점 마커
  ctx.fillStyle = hitResult.hit ? '#5cb874' : '#ff4d45';
  ctx.beginPath();
  ctx.arc(impDx, impDy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();

  // 범례
  ctx.fillStyle = 'rgba(12,18,14,0.75)';
  ctx.fillRect(6, 6, 166, 20);
  ctx.font = '600 10px sans-serif';
  ctx.fillStyle = '#f0b955';
  ctx.fillText('✚ 조준점', 12, 19);
  ctx.fillStyle = hitResult.hit ? '#5cb874' : '#ff6b63';
  ctx.fillText('● 실제 탄착', 78, 19);
}
