import {
  PIXELS_PER_CLICK,
  computeShotBallistics,
  formatClickLabel,
  formatSigned,
  generateInitialZeroError,
} from './ballistics.js';
import { ZEROING_STAGE, generateHuntingStages } from './stages.js';
import {
  evaluateBoarHit,
  getBoarScale,
  renderMainViewport,
  renderReplayCanvas,
  renderZeroTargetCanvas,
} from './renderer.js';
import { sound } from './audio.js';

// DOM 참조
const viewportSection = document.getElementById('viewport-section');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const phaseBadge = document.getElementById('phase-badge');
const ammoBadge = document.getElementById('ammo-badge');
const scoreBadge = document.getElementById('score-badge');
const btnSound = document.getElementById('btn-sound');
const dragHint = document.getElementById('drag-hint');
const zeroLockBanner = document.getElementById('zero-lock-banner');

const envDistance = document.getElementById('env-distance');
const envWind = document.getElementById('env-wind');
const envWindDir = document.getElementById('env-wind-dir');
const envTemp = document.getElementById('env-temp');
const envTempNote = document.getElementById('env-temp-note');

const elevPanel = document.getElementById('elev-panel');
const windPanel = document.getElementById('wind-panel');
const elevReadout = document.getElementById('elev-readout');
const windReadout = document.getElementById('wind-readout');

const btnDope = document.getElementById('btn-dope');
const btnResetDial = document.getElementById('btn-reset-dial');
const btnFire = document.getElementById('btn-fire');

const overlayStart = document.getElementById('overlay-start');
const btnStartGame = document.getElementById('btn-start-game');

const overlayZero = document.getElementById('overlay-zero');
const zeroCanvas = document.getElementById('zero-canvas');
const zeroSummary = document.getElementById('zero-summary');
const zeroElevVal = document.getElementById('zero-elev-val');
const zeroWindVal = document.getElementById('zero-wind-val');
const btnConfirmZero = document.getElementById('btn-confirm-zero');

const overlayDope = document.getElementById('overlay-dope');
const btnCloseDope = document.getElementById('btn-close-dope');

const overlayReplay = document.getElementById('overlay-replay');
const replayTitle = document.getElementById('replay-title');
const replayScore = document.getElementById('replay-score');
const replayCanvas = document.getElementById('replay-canvas');
const replayBreakdown = document.getElementById('replay-breakdown');
const btnNextRound = document.getElementById('btn-next-round');

const overlayFinal = document.getElementById('overlay-final');
const finalGrade = document.getElementById('final-grade');
const finalScore = document.getElementById('final-score');
const finalDetails = document.getElementById('final-details');
const btnRestart = document.getElementById('btn-restart');

// 게임 상태
const state = {
  phase: 'start', // 'start' | 'zeroing' | 'hunting' | 'final'
  currentStage: ZEROING_STAGE,
  huntingStages: [],
  roundIndex: 0,
  score: 0,
  roundResults: [],

  // 조준점 (월드 좌표, 0,0 = 화면 중앙 기준)
  aimX: 0,
  aimY: 0,

  // 가늠쇠 클릭 설정
  sightElev: 0,
  sightWind: 0,

  // 영점 사격 데이터
  initialZeroError: { elev: 0, wind: 0 },
  zeroShots: [],
  zeroAdjElev: 0,
  zeroAdjWind: 0,
  residualZeroElev: 0,
  residualZeroWind: 0,

  // 멧돼지 상태
  boar: null,

  // 사격 연출 상태
  recoilY: 0,
  muzzleFlashAlpha: 0,
  lastShotMarker: null,
  isResolvingShot: false,
  hasDragged: false,
};

// 캔버스 고해상도 리사이즈
let viewW = 360;
let viewH = 420;
function resizeCanvas() {
  const rect = viewportSection.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.max(1, Math.floor(rect.width));
  viewH = Math.max(1, Math.floor(rect.height));
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// HUD 및 계기판 업데이트
function updateHUD() {
  const st = state.currentStage;
  phaseBadge.textContent = st.name;
  scoreBadge.textContent = `${state.score} PTS`;

  envDistance.textContent = `${st.distanceM}m`;
  envWind.textContent = `${st.windSpeedMs.toFixed(1)} m/s`;
  envWindDir.textContent = st.windLabel;
  envTemp.textContent = `${st.groundTempC}°C`;
  envTempNote.textContent = st.tempNote;

  elevReadout.textContent = formatClickLabel('elev', state.sightElev);
  windReadout.textContent = formatClickLabel('wind', state.sightWind);

  if (state.phase === 'zeroing') {
    const left = ZEROING_STAGE.shotsAllowed - state.zeroShots.length;
    ammoBadge.textContent = `영점탄 ${left} / 3`;
    elevPanel.classList.add('locked');
    windPanel.classList.add('locked');
    btnResetDial.disabled = true;
    zeroLockBanner.classList.remove('hidden');
  } else if (state.phase === 'hunting') {
    ammoBadge.textContent = state.isResolvingShot ? '잔탄 0 / 1' : '잔탄 1 / 1';
    elevPanel.classList.remove('locked');
    windPanel.classList.remove('locked');
    btnResetDial.disabled = false;
    zeroLockBanner.classList.add('hidden');
  } else {
    zeroLockBanner.classList.add('hidden');
  }

  btnFire.disabled =
    state.isResolvingShot ||
    (state.phase !== 'zeroing' && state.phase !== 'hunting');
}

// 새 게임 시작 (Phase 1: 0점 조준사격 3발)
function startNewGame() {
  state.phase = 'zeroing';
  state.currentStage = ZEROING_STAGE;
  state.huntingStages = generateHuntingStages();
  state.roundIndex = 0;
  state.score = 0;
  state.roundResults = [];

  state.aimX = 0;
  state.aimY = 0;
  state.sightElev = 0;
  state.sightWind = 0;

  state.initialZeroError = generateInitialZeroError();
  state.zeroShots = [];
  state.zeroAdjElev = 0;
  state.zeroAdjWind = 0;
  state.residualZeroElev = state.initialZeroError.elev;
  state.residualZeroWind = state.initialZeroError.wind;

  state.boar = null;
  state.lastShotMarker = null;
  state.isResolvingShot = false;

  overlayStart.classList.add('hidden');
  overlayZero.classList.add('hidden');
  overlayReplay.classList.add('hidden');
  overlayFinal.classList.add('hidden');

  sound.ensureContext();
  sound.playConfirm();
  sound.updateWind(ZEROING_STAGE.windSpeedMs);
  sound.setBgmMode('zeroing');
  updateHUD();
}

// 본게임 라운드 진입
function startHuntingRound(index) {
  state.phase = 'hunting';
  state.roundIndex = index;
  state.currentStage = state.huntingStages[index];
  state.aimX = 0;
  state.aimY = 12;
  state.lastShotMarker = null;
  state.isResolvingShot = false;

  const dir = Math.random() < 0.5 ? 1 : -1;
  state.boar = {
    x: -dir * 135,
    y: 22,
    dir,
    scale: getBoarScale(state.currentStage.distanceM),
    speed: state.currentStage.boarSpeed,
    animPhase: 0,
    pauseTimer: 0,
    fleeing: false,
    downed: false,
  };

  overlayReplay.classList.add('hidden');
  sound.updateWind(state.currentStage.windSpeedMs);
  sound.setBgmMode('hunting', state.currentStage.round);
  updateHUD();
}

// 영점 보정 모달 열기
function openZeroingModal() {
  state.zeroAdjElev = 0;
  state.zeroAdjWind = 0;

  const avgW =
    state.zeroShots.reduce((acc, s) => acc + s.impactClicksWind, 0) /
    state.zeroShots.length;
  const avgE =
    state.zeroShots.reduce((acc, s) => acc + s.impactClicksElev, 0) /
    state.zeroShots.length;

  const dirW = avgW >= 0 ? `우 +${avgW.toFixed(1)}` : `좌 ${avgW.toFixed(1)}`;
  const dirE = avgE >= 0 ? `상 +${avgE.toFixed(1)}` : `하 ${avgE.toFixed(1)}`;

  zeroSummary.innerHTML = `
    <strong>3발 평균 탄착점(파란 십자):</strong> ${dirW} 클릭 / ${dirE} 클릭<br />
    중앙(불스아이)으로 탄착군을 옮기도록 아래 상하·좌우 보정 크리크를 조절하세요.
  `;

  refreshZeroModalUI();
  overlayZero.classList.remove('hidden');
}

function refreshZeroModalUI() {
  zeroElevVal.textContent = formatSigned(state.zeroAdjElev, 0);
  zeroWindVal.textContent = formatSigned(state.zeroAdjWind, 0);
  renderZeroTargetCanvas(
    zeroCanvas,
    state.zeroShots,
    state.zeroAdjElev,
    state.zeroAdjWind
  );
}

// 사격 처리
function fireShot() {
  if (state.isResolvingShot) return;

  // 반동 & 섬광 & 총성
  state.recoilY = 18;
  state.muzzleFlashAlpha = 0.95;
  sound.playGunshot();

  const st = state.currentStage;
  const shot = computeShotBallistics({
    distanceM: st.distanceM,
    windSpeedMs: st.windSpeedMs,
    windDirDeg: st.windDirDeg,
    groundTempC: st.groundTempC,
    residualZeroElev: state.residualZeroElev,
    residualZeroWind: state.residualZeroWind,
    sightElev: state.sightElev,
    sightWind: state.sightWind,
  });

  const impactWorldX = state.aimX + shot.offsetPxX;
  const impactWorldY = state.aimY + shot.offsetPxY;

  if (state.phase === 'zeroing') {
    state.zeroShots.push({
      impactWorldX,
      impactWorldY,
      impactClicksWind: impactWorldX / PIXELS_PER_CLICK,
      impactClicksElev: -impactWorldY / PIXELS_PER_CLICK,
    });
    state.lastShotMarker = {
      impactWorldX,
      impactWorldY,
      hit: true,
      age: 0,
    };
    sound.playPaperHit();
    updateHUD();

    if (state.zeroShots.length >= ZEROING_STAGE.shotsAllowed) {
      state.isResolvingShot = true;
      updateHUD();
      setTimeout(() => {
        state.isResolvingShot = false;
        openZeroingModal();
      }, 650);
    }
    return;
  }

  if (state.phase === 'hunting' && state.boar) {
    state.isResolvingShot = true;
    const hitResult = evaluateBoarHit(impactWorldX, impactWorldY, state.boar);

    state.lastShotMarker = {
      impactWorldX,
      impactWorldY,
      hit: hitResult.hit,
      age: 0,
    };
    sound.playHuntOutcome(hitResult.zone);

    if (hitResult.hit) {
      state.boar.downed = true;
      state.score += hitResult.score;
    } else {
      state.boar.fleeing = true;
      state.boar.speed *= 3.4;
    }

    // 리플레이용 스냅샷 저장
    const snapshot = {
      stage: st,
      boar: { ...state.boar },
      aimWorldX: state.aimX,
      aimWorldY: state.aimY,
      impactWorldX,
      impactWorldY,
      hitResult,
      shot,
    };

    state.roundResults.push({
      round: st.round,
      distanceM: st.distanceM,
      label: hitResult.label,
      score: hitResult.score,
      hit: hitResult.hit,
    });

    updateHUD();

    // 짧은 슬로우모션 탄착 확인 후 리플레이 분석 모달 표시
    setTimeout(() => {
      openReplayModal(snapshot);
    }, 780);
  }
}

function openReplayModal(snapshot) {
  const { hitResult, shot } = snapshot;
  const bd = shot.breakdown;

  replayTitle.textContent = hitResult.label;
  replayTitle.style.color = hitResult.hit ? '#5cb874' : '#ff6b63';
  replayScore.textContent = hitResult.hit ? `+${hitResult.score} PTS` : '0 PTS';

  renderReplayCanvas(replayCanvas, snapshot);

  replayBreakdown.innerHTML = `
    <div class="bd-row">
      <span>영점 잔여 오차</span>
      <strong>상하 ${formatSigned(bd.residualZeroElev)} / 좌우 ${formatSigned(bd.residualZeroWind)}</strong>
    </div>
    <div class="bd-row">
      <span>거리 낙차 (${snapshot.stage.distanceM}m)</span>
      <strong>상하 ${formatSigned(bd.dropElev)} 클릭</strong>
    </div>
    <div class="bd-row">
      <span>지면 온도 (${snapshot.stage.groundTempC}°C)</span>
      <strong>상하 ${formatSigned(bd.tempElev)} 클릭</strong>
    </div>
    <div class="bd-row">
      <span>횡풍 편차 (${snapshot.stage.windSpeedMs.toFixed(1)}m/s)</span>
      <strong>좌우 ${formatSigned(bd.windDrift)} 클릭</strong>
    </div>
    <div class="bd-row">
      <span>내 가늠쇠 보정</span>
      <strong>상하 ${formatSigned(bd.sightElev, 0)} / 좌우 ${formatSigned(bd.sightWind, 0)}</strong>
    </div>
    <div class="bd-row total">
      <span>조준점 대비 최종 편차</span>
      <strong>상하 ${formatSigned(shot.totalElevClicks)} / 좌우 ${formatSigned(shot.totalWindClicks)}</strong>
    </div>
  `;

  const isLast = state.roundIndex >= state.huntingStages.length - 1;
  btnNextRound.textContent = isLast ? '최종 결과 보기' : `라운드 ${state.roundIndex + 2} / 3 진행`;
  overlayReplay.classList.remove('hidden');
}

function openFinalModal() {
  state.phase = 'final';
  overlayReplay.classList.add('hidden');

  const hits = state.roundResults.filter((r) => r.hit).length;
  let grade = '훈련병';
  if (state.score >= 360) grade = '특등 사수 (S)';
  else if (state.score >= 250) grade = '명사수 (A)';
  else if (state.score >= 140) grade = '숙련 사수 (B)';
  else if (hits >= 1) grade = '일반 사수 (C)';

  finalGrade.textContent = grade;
  finalScore.textContent = `${state.score} PTS`;

  const zeroErrMag = Math.hypot(state.residualZeroElev, state.residualZeroWind);
  const zeroRating =
    zeroErrMag <= 0.6
      ? '완벽 (0.5클릭 이내)'
      : zeroErrMag <= 1.6
        ? '양호'
        : `오차 남음 (상하 ${formatSigned(state.residualZeroElev, 0)} / 좌우 ${formatSigned(state.residualZeroWind, 0)})`;

  const roundLines = state.roundResults
    .map(
      (r) =>
        `• ROUND ${r.round} (${r.distanceM}m): <strong>${r.label}</strong> (+${r.score})`
    )
    .join('<br />');

  finalDetails.innerHTML = `
    <strong>영점 사격 정밀도:</strong> ${zeroRating}<br />
    <strong>명중률:</strong> ${hits} / ${state.huntingStages.length} 마리<br />
    <hr style="border:0;border-top:1px solid #2a3b31;margin:7px 0;" />
    ${roundLines}
  `;

  overlayFinal.classList.remove('hidden');
  sound.updateWind(0);
  sound.setBgmMode('final');
  updateHUD();
}

// 터치/마우스 정밀 트랙패드 드래그 조준
let dragging = false;
let lastPtrX = 0;
let lastPtrY = 0;

viewportSection.addEventListener('pointerdown', (e) => {
  if (state.phase !== 'zeroing' && state.phase !== 'hunting') return;
  dragging = true;
  lastPtrX = e.clientX;
  lastPtrY = e.clientY;
  viewportSection.setPointerCapture(e.pointerId);

  if (!state.hasDragged) {
    state.hasDragged = true;
    dragHint.style.opacity = '0';
  }
});

viewportSection.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPtrX;
  const dy = e.clientY - lastPtrY;
  lastPtrX = e.clientX;
  lastPtrY = e.clientY;

  // 드래그 감도 (정밀 조준을 위해 0.85배)
  state.aimX = Math.max(-210, Math.min(210, state.aimX + dx * 0.85));
  state.aimY = Math.max(-110, Math.min(110, state.aimY + dy * 0.85));
});

function stopDrag() {
  dragging = false;
}
viewportSection.addEventListener('pointerup', stopDrag);
viewportSection.addEventListener('pointercancel', stopDrag);

// 가늠쇠 크리크 다이얼 이벤트
document.querySelectorAll('.dial-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.phase !== 'hunting' || state.isResolvingShot) return;
    const axis = btn.dataset.axis;
    const delta = Number(btn.dataset.delta);
    if (axis === 'elev') {
      state.sightElev = Math.max(-40, Math.min(40, state.sightElev + delta));
    } else {
      state.sightWind = Math.max(-40, Math.min(40, state.sightWind + delta));
    }
    sound.playDialClick(Math.abs(delta) >= 5);
    updateHUD();
  });
});

btnResetDial.addEventListener('click', () => {
  if (state.phase !== 'hunting' || state.isResolvingShot) return;
  state.sightElev = 0;
  state.sightWind = 0;
  sound.playDialClick(true);
  updateHUD();
});

btnSound.addEventListener('click', () => {
  sound.ensureContext();
  const muted = sound.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
});

btnFire.addEventListener('click', fireShot);

// 영점 보정 모달 스테퍼
document.querySelectorAll('[data-zaxis]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const axis = btn.dataset.zaxis;
    const delta = Number(btn.dataset.zdelta);
    if (axis === 'elev') {
      state.zeroAdjElev = Math.max(-15, Math.min(15, state.zeroAdjElev + delta));
    } else {
      state.zeroAdjWind = Math.max(-15, Math.min(15, state.zeroAdjWind + delta));
    }
    sound.playDialClick(false);
    refreshZeroModalUI();
  });
});

btnConfirmZero.addEventListener('click', () => {
  // 보정 후 남은 오차 계산 (본게임 3라운드 전체에 유지)
  state.residualZeroElev = state.initialZeroError.elev + state.zeroAdjElev;
  state.residualZeroWind = state.initialZeroError.wind + state.zeroAdjWind;

  // 본게임 가늠쇠 다이얼은 영점 기준 0으로 초기화
  state.sightElev = 0;
  state.sightWind = 0;
  overlayZero.classList.add('hidden');
  sound.playConfirm();
  startHuntingRound(0);
});

// DOPE 카드 모달
btnDope.addEventListener('click', () => overlayDope.classList.remove('hidden'));
btnCloseDope.addEventListener('click', () => overlayDope.classList.add('hidden'));
overlayDope.addEventListener('click', (e) => {
  if (e.target === overlayDope) overlayDope.classList.add('hidden');
});

// 리플레이 -> 다음 라운드 또는 최종 결과
btnNextRound.addEventListener('click', () => {
  if (state.roundIndex < state.huntingStages.length - 1) {
    startHuntingRound(state.roundIndex + 1);
  } else {
    openFinalModal();
  }
});

btnStartGame.addEventListener('click', startNewGame);
btnRestart.addEventListener('click', startNewGame);

// 메인 애니메이션 루프
let lastTs = performance.now();
function loop(ts) {
  const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const timeSec = ts / 1000;

  // 반동 & 섬광 감쇠
  state.recoilY *= Math.pow(0.001, rawDt);
  if (state.recoilY < 0.1) state.recoilY = 0;
  state.muzzleFlashAlpha = Math.max(0, state.muzzleFlashAlpha - rawDt * 7.5);

  if (state.lastShotMarker) {
    state.lastShotMarker.age += rawDt;
    if (state.lastShotMarker.age > 1.2) {
      state.lastShotMarker = null;
    }
  }

  // 멧돼지 이동 업데이트
  if (state.phase === 'hunting' && state.boar && !state.boar.downed) {
    const dt = state.isResolvingShot ? rawDt * 0.25 : rawDt;
    const b = state.boar;

    if (b.fleeing) {
      b.x += b.dir * b.speed * dt;
      b.animPhase += dt * 18;
    } else if (b.pauseTimer > 0) {
      b.pauseTimer -= dt;
    } else {
      b.x += b.dir * b.speed * dt;
      b.animPhase += dt * (7 + b.speed * 0.08);

      // 경계 반전 및 간헐적 멈춤
      if (b.x > 165) {
        b.x = 165;
        b.dir = -1;
        if (Math.random() < state.currentStage.boarPauseChance) {
          b.pauseTimer = 0.7 + Math.random() * 0.8;
        }
      } else if (b.x < -165) {
        b.x = -165;
        b.dir = 1;
        if (Math.random() < state.currentStage.boarPauseChance) {
          b.pauseTimer = 0.7 + Math.random() * 0.8;
        }
      }
    }
  }

  renderMainViewport(ctx, viewW, viewH, state, timeSec);
  requestAnimationFrame(loop);
}

updateHUD();
requestAnimationFrame(loop);
