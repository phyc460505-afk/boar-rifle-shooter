// Web Audio API 기반 제로-의존성 소총 사격 사운드 + 적응형 전술 BGM 엔진
// 모바일(iOS Safari / Android Chrome) 자동재생 정책 대응 포함

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;

    // 바람 앰비언트 노드
    this.windSource = null;
    this.windFilter = null;
    this.windGain = null;
    this.currentWindSpeed = 0;

    // 적응형 BGM 상태
    this.bgmMaster = null;
    this.bgmTimer = null;
    this.bgmMode = 'off'; // 'off' | 'zeroing' | 'hunting' | 'final'
    this.bgmRound = 1;
    this.bgmStep = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this._createNoiseBuffer(this.ctx, 2.0);

      this.bgmMaster = this.ctx.createGain();
      this.bgmMaster.gain.value = this.muted ? 0 : 0.24;
      this.bgmMaster.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _createNoiseBuffer(ctx, durationSec) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.windGain) {
        const target = muted ? 0 : this._windGainForSpeed(this.currentWindSpeed);
        this.windGain.gain.setTargetAtTime(target, now, 0.08);
      }
      if (this.bgmMaster) {
        this.bgmMaster.gain.setTargetAtTime(muted ? 0 : 0.24, now, 0.08);
      }
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _windGainForSpeed(speedMs) {
    if (speedMs <= 0.3) return 0;
    return Math.min(0.15, 0.015 + (speedMs / 9) * 0.12);
  }

  /**
   * 적응형 배경음악 모드 전환 ('zeroing' | 'hunting' | 'final' | 'off')
   */
  setBgmMode(mode, round = 1) {
    this.bgmMode = mode;
    this.bgmRound = round;
    this.bgmStep = 0;

    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (mode === 'off') return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    // 모드별 템포 (16분음표/8분음표 스텝 간격 ms)
    let stepMs = 340;
    if (mode === 'zeroing') stepMs = 380;
    else if (mode === 'hunting') {
      // 라운드가 오를수록 긴장감 상승 (96 -> 104 -> 114 BPM)
      const bpm = round === 1 ? 96 : round === 2 ? 104 : 114;
      stepMs = Math.round((60000 / bpm) / 2); // 8분음표 기준
    } else if (mode === 'final') {
      stepMs = 460;
    }

    this._tickBgm();
    this.bgmTimer = setInterval(() => this._tickBgm(), stepMs);
  }

  _tickBgm() {
    if (!this.ctx || !this.bgmMaster || this.muted || this.ctx.state !== 'running') {
      this.bgmStep++;
      return;
    }

    const now = this.ctx.currentTime;
    const step = this.bgmStep % 16;
    this.bgmStep++;

    if (this.bgmMode === 'zeroing') {
      // 차분한 집중 모드 (D 도리안: D2, A2, D3, F3, G3, A3, C4)
      if (step === 0 || step === 8) {
        this._bgmPad(now, step === 0 ? 73.42 : 65.41, 2.2, 0.32); // D2 / C2
      }
      if (step % 4 === 0) {
        this._bgmPulse(now, 58, 0.24);
      }
      const melody = [293.66, 0, 349.23, 0, 392.0, 0, 329.63, 0, 293.66, 0, 440.0, 0, 392.0, 0, 349.23, 0];
      const freq = melody[step];
      if (freq > 0) {
        this._bgmPluck(now, freq, 0.35, 0.16);
      }
      return;
    }

    if (this.bgmMode === 'hunting') {
      // 긴장감 있는 사냥 스텔스 그루브 (D 마이너)
      // 1. 묵직한 심장박동/탐 베이스 펄스
      if (step === 0 || step === 3 || step === 8 || step === 10) {
        const bassFreq = step < 8 ? 73.42 : step < 12 ? 58.27 : 65.41; // D2 -> Bb1 -> C2
        this._bgmPulse(now, bassFreq, step === 0 || step === 8 ? 0.42 : 0.26);
      }

      // 2. 은밀한 하이햇 틱 (긴장감 리듬)
      if (step % 2 === 1 || (this.bgmRound >= 2 && step % 4 === 2)) {
        this._bgmHat(now, step % 4 === 3 ? 0.09 : 0.05);
      }

      // 3. 전술 신스 아르페지오/모티프
      const motif =
        this.bgmRound === 3
          ? [293.66, 0, 349.23, 440.0, 0, 466.16, 440.0, 0, 349.23, 0, 329.63, 293.66, 0, 261.63, 293.66, 0]
          : [293.66, 0, 0, 349.23, 0, 440.0, 0, 349.23, 293.66, 0, 0, 261.63, 0, 329.63, 0, 0];
      const freq = motif[step];
      if (freq > 0) {
        this._bgmPluck(now, freq, 0.22, 0.18);
      }

      // 4. 저역 긴장 패드 (매 마디 시작)
      if (step === 0) {
        this._bgmPad(now, 146.83, 1.8, 0.16); // D3
      }
      return;
    }

    if (this.bgmMode === 'final') {
      // 임무 완료 차분한 코드 패드 & 아르페지오
      const roots = [146.83, 116.54, 130.81, 146.83]; // D3, Bb2, C3, D3
      if (step % 4 === 0) {
        this._bgmPad(now, roots[Math.floor(step / 4)], 1.6, 0.24);
      }
      const notes = [293.66, 349.23, 440.0, 587.33, 349.23, 466.16, 587.33, 523.25];
      if (step % 2 === 0) {
        this._bgmPluck(now, notes[(step / 2) % notes.length], 0.45, 0.14);
      }
    }
  }

  _bgmPad(startTime, freq, dur, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmMaster);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.05);
  }

  _bgmPulse(startTime, freq, vol) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.4, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.7, startTime + 0.14);

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);

    osc.connect(gain);
    gain.connect(this.bgmMaster);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  }

  _bgmPluck(startTime, freq, dur, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, startTime);
    filter.frequency.exponentialRampToValueAtTime(360, startTime + dur);

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmMaster);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.03);
  }

  _bgmHat(startTime, vol) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.035);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmMaster);
    src.start(startTime);
    src.stop(startTime + 0.04);
  }

  /**
   * 발사 시 BGM을 0.6초간 살짝 낮춰 총성이 또렷하게 들리도록 오토-덕킹
   */
  _duckBgm() {
    if (!this.ctx || !this.bgmMaster || this.muted) return;
    const now = this.ctx.currentTime;
    this.bgmMaster.gain.cancelScheduledValues(now);
    this.bgmMaster.gain.setValueAtTime(0.05, now);
    this.bgmMaster.gain.linearRampToValueAtTime(0.24, now + 0.65);
  }

  /**
   * 풍속(m/s)에 연동되는 실시간 바람 소리
   */
  updateWind(speedMs) {
    this.currentWindSpeed = speedMs;
    if (!this.ctx) return;

    if (!this.windSource && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.windSource = src;
      this.windFilter = filter;
      this.windGain = gain;
    }

    if (this.windFilter && this.windGain) {
      const now = this.ctx.currentTime;
      const targetGain = this.muted ? 0 : this._windGainForSpeed(speedMs);
      const targetFreq = 220 + Math.min(9, speedMs) * 58;
      this.windGain.gain.setTargetAtTime(targetGain, now, 0.18);
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.18);
    }
  }

  /**
   * 가늠쇠/크리크 다이얼 기계식 "딸깍" 사운드
   */
  playDialClick(isBigStep = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isBigStep ? 1350 : 1950, now);
    osc.frequency.exponentialRampToValueAtTime(isBigStep ? 420 : 680, now + 0.025);

    gain.gain.setValueAtTime(isBigStep ? 0.24 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  /**
   * 소총 발사음 (초음속 크랙 + 묵직한 저음 펀치 + 야외 잔향 + 탄피 팅!)
   */
  playGunshot() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this._duckBgm();

    // 1. 고압 노이즈 크랙 (초기 폭발음)
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1600, now);
    crackFilter.frequency.exponentialRampToValueAtTime(280, now + 0.28);
    crackFilter.Q.value = 0.7;

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.95, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(ctx.destination);
    crack.start(now);
    crack.stop(now + 0.34);

    // 2. 저음 펀치 (총기 반동감)
    const punch = ctx.createOscillator();
    const punchGain = ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(175, now);
    punch.frequency.exponentialRampToValueAtTime(36, now + 0.16);

    punchGain.gain.setValueAtTime(0.85, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    punch.connect(punchGain);
    punchGain.connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.19);

    // 3. 야외 사격장 메아리(Echo)
    const echo = ctx.createBufferSource();
    echo.buffer = this.noiseBuffer;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.setValueAtTime(620, now + 0.1);
    echoFilter.frequency.exponentialRampToValueAtTime(180, now + 0.85);

    const echoGain = ctx.createGain();
    echoGain.gain.setValueAtTime(0.001, now);
    echoGain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    echoGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    echo.connect(echoFilter);
    echoFilter.connect(echoGain);
    echoGain.connect(ctx.destination);
    echo.start(now);
    echo.stop(now + 0.88);

    // 4. 탄피 떨어지는 금속 팅-팅 소리 (발사 0.28초 뒤)
    this._playShellPing(now + 0.28, 3900, 0.06);
    this._playShellPing(now + 0.39, 4350, 0.035);
  }

  _playShellPing(startTime, freq, vol) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, startTime + 0.06);

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.065);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.07);
  }

  /**
   * 100m 영점 표적지 타격음 (종이/합판 퍽!)
   */
  playPaperHit() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted || !this.noiseBuffer) return;
    const start = ctx.currentTime + 0.09;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.06);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + 0.07);
  }

  /**
   * 본게임 명중/빗나감 효과음
   */
  playHuntOutcome(zone) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const start = ctx.currentTime + 0.14;

    if (zone === 'vital_head' || zone === 'vital_heart') {
      this._playThud(start, 110, 0.45);
      this._playTone(start + 0.05, 880, 0.14, 0.18, 'triangle');
      this._playTone(start + 0.14, 1320, 0.16, 0.24, 'triangle');
    } else if (zone === 'body') {
      this._playThud(start, 95, 0.4);
      this._playTone(start + 0.06, 660, 0.12, 0.18, 'triangle');
    } else {
      this._playThud(start, 150, 0.22);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, start + 0.08);
      osc.frequency.linearRampToValueAtTime(210, start + 0.18);
      osc.frequency.exponentialRampToValueAtTime(95, start + 0.36);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;

      gain.gain.setValueAtTime(0.14, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + 0.08);
      osc.stop(start + 0.4);
    }
  }

  _playThud(startTime, freq, vol) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(34, startTime + 0.11);

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.13);
  }

  _playTone(startTime, freq, vol, dur, type = 'sine') {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  /**
   * 영점 확정 / 라운드 시작 확인음
   */
  playConfirm() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    this._playTone(now, 520, 0.12, 0.09, 'triangle');
    this._playTone(now + 0.08, 780, 0.14, 0.15, 'triangle');
  }
}

export const sound = new SoundEngine();
