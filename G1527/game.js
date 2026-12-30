(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startOverlay = document.getElementById("startOverlay");
  const startBtn = document.getElementById("startBtn");
  const muteBtn = document.getElementById("muteBtn");
  const nextBtn = document.getElementById("nextBtn");
  const playAgainBtn = document.getElementById("playAgainBtn");
  const retryBtn = document.getElementById("retryBtn");
  const frictionEl = document.getElementById("frictionState");
  const pinLockEl = document.getElementById("pinLockCount");
  const elapsedTimeEl = document.getElementById("elapsedTime");

  const GRAVITY = 1500;
  const GROUND_Y = canvas.height - 64;
  const BEAT_PERIOD = 1.0;
  const BEAT_WINDOW = 0.24;
  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const keys = {
    left: false,
    right: false,
    jump: false,
  };

  let gameStarted = false;
  let currentLevel = 1;
  let levelCompleted = false;
  let resultState = null; // null | "won" | "failed"
  let failureReason = "";
  let audioCtx = null;
  let isMuted = false;
  let elapsedTime = 0;
  let lastTime = 0;
  let zeroFriction = false;
  let stormTimeLeft = 45;
  let stormWallX = canvas.width;
  let stormActive = false;
  let stormCycleTimer = 0;
  let stormCycleDuration = 9.0;
  let stormWarningEnd = 3.0;
  let stormActiveEnd = 5.5;
  let stormZoneWidth = 200;
  let stormPhase = "recovery"; // "warning" | "active" | "recovery"
  let beatPeriod = 1.0;
  let requiredFrictionSequence = null;
  let pulseFlash = 0;
  let hintActive = true;
  let beatPhase = 0;
  let beatCycle = 0;
  let lastCreditedBeatCycle = -1;
  let sequenceIndex = 0;
  let statusMessage = "";
  let statusTimer = 0;
  let pointerPos = { x: canvas.width / 2, y: canvas.height / 2, active: false };

  const player = {
    x: 70,
    y: GROUND_Y - 46,
    width: 34,
    height: 46,
    vx: 0,
    vy: 0,
    accel: 1850,
    maxSpeed: 310,
    jumpForce: 610,
    onGround: false,
    facing: 1,
  };

  const LEVELS = {
    1: {
      stormActive: false,
      beatPeriod: 1.0,
      requiredFrictionSequence: null,
      hintActive: true,
      platforms: [
        { x: 0, y: GROUND_Y, w: canvas.width, h: 64 },
        { x: 190, y: 380, w: 180, h: 16 },
        { x: 430, y: 300, w: 180, h: 16 },
        { x: 680, y: 225, w: 190, h: 16 },
      ],
      pinLocks: [
        { x: 266, y: 340, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
        { x: 506, y: 260, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
        { x: 760, y: 185, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
      ],
    },
    2: {
      stormActive: true,
      stormCycleDuration: 9.0,
      stormWarningEnd: 3.0,
      stormActiveEnd: 5.5,
      stormZoneWidth: 200,
      beatPeriod: 0.85,
      requiredFrictionSequence: ["high", "zero", "high", "zero"],
      hintActive: false,
      platforms: [
        { x: 0, y: GROUND_Y, w: canvas.width, h: 64 },
        { x: 120, y: 390, w: 150, h: 16 },
        { x: 340, y: 315, w: 150, h: 16 },
        { x: 560, y: 245, w: 150, h: 16 },
        { x: 740, y: 175, w: 160, h: 16 },
      ],
      pinLocks: [
        { x: 180, y: 350, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
        { x: 400, y: 275, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
        { x: 620, y: 205, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
        { x: 805, y: 135, w: 28, h: 40, shape: "rect", state: "idle", resetValue: "idle", springBackTimer: 0 },
      ],
    },
  };

  let platforms = LEVELS[1].platforms.map((p) => ({ ...p }));
  let pinLocks = LEVELS[1].pinLocks.map((l) => ({ ...l }));

  function getCanvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function loadLevel(levelNum) {
    const cfg = LEVELS[levelNum] || LEVELS[1];
    currentLevel = levelNum;
    stormActive = cfg.stormActive;
    stormCycleDuration = cfg.stormCycleDuration || 9.0;
    stormWarningEnd = cfg.stormWarningEnd || 3.0;
    stormActiveEnd = cfg.stormActiveEnd || 5.5;
    stormZoneWidth = cfg.stormZoneWidth || 200;
    beatPeriod = cfg.beatPeriod;
    requiredFrictionSequence = cfg.requiredFrictionSequence;
    hintActive = cfg.hintActive;
    platforms = cfg.platforms.map((p) => ({ ...p }));
    pinLocks = cfg.pinLocks.map((l) => ({ ...l }));

    player.x = 70;
    player.y = GROUND_Y - player.height;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.facing = 1;
    zeroFriction = false;
    stormTimeLeft = 35;
    stormWallX = canvas.width;
    stormCycleTimer = 0;
    stormPhase = "warning";
    pulseFlash = 0;
    levelCompleted = false;
    resultState = null;
    failureReason = "";
    elapsedTime = 0;
    beatPhase = 0;
    beatCycle = 0;
    lastCreditedBeatCycle = -1;
    sequenceIndex = 0;
    statusMessage = "";
    statusTimer = 0;
    nextBtn.classList.add("hidden");
    playAgainBtn.classList.add("hidden");
    frictionEl.textContent = "HIGH";
    frictionEl.className = "stat-value high";
    pinLockEl.textContent = `0 / ${pinLocks.length}`;
    elapsedTimeEl.textContent = "0.0s";
    lastTime = performance.now();
  }

  function resetGame() {
    loadLevel(currentLevel);
  }

  function ensureAudio() {
    if (isMuted) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playCue(type) {
    if (isMuted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "valid") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.1);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === "warning") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(175, now + 0.12);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === "complete") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  function toggleMute() {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
    muteBtn.classList.toggle("muted", isMuted);
  }

  function toggleFriction() {
    zeroFriction = !zeroFriction;
    frictionEl.textContent = zeroFriction ? "ZERO" : "HIGH";
    frictionEl.className = "stat-value " + (zeroFriction ? "zero" : "high");
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function pointInRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function isOnBeat() {
    return beatPhase <= BEAT_WINDOW || beatPhase >= 1 - BEAT_WINDOW;
  }

  function pulseSolenoid() {
    if (resultState !== null) return;
    pulseFlash = 0.25;
    if (sequenceIndex >= pinLocks.length) return;
    if (lastCreditedBeatCycle === beatCycle) return; // Prevent double credit in the same beat

    const target = pinLocks[sequenceIndex];
    if (target.state === "completed") return;
    if (target.state !== "selected") {
      statusMessage = "MOVE NEAR HIGHLIGHTED COIL";
      statusTimer = 0.8;
      return;
    }

    if (isOnBeat()) {
      if (requiredFrictionSequence) {
        const expectedFriction = requiredFrictionSequence[sequenceIndex];
        const currentFriction = zeroFriction ? "zero" : "high";
        if (currentFriction !== expectedFriction) {
          target.springBackTimer = 0.35;
          statusMessage = `NEED ${expectedFriction.toUpperCase()} FRICTION [F]`;
          statusTimer = 1.0;
          playCue("warning");
          return;
        }
      }

      target.state = "completed";
      lastCreditedBeatCycle = beatCycle;
      sequenceIndex += 1;
      if (target === pinLocks[0]) {
        hintActive = false;
      }
      const allCompleted = pinLocks.every((l) => l.state === "completed");
      if (allCompleted && resultState === null) {
        resultState = "won";
        levelCompleted = true;
        statusMessage = "SEQUENCE COMPLETE";
        playCue("complete");
        if (currentLevel === 1) {
          nextBtn.classList.remove("hidden");
        } else {
          playAgainBtn.classList.remove("hidden");
        }
      } else {
        statusMessage = "LOCKED ON BEAT";
        playCue("valid");
      }
      statusTimer = 0.9;
    } else {
      target.springBackTimer = 0.35;
      statusMessage = "MISTIMED — SPRING BACK";
      statusTimer = 0.9;
      playCue("warning");
    }

    const completedCount = pinLocks.filter((l) => l.state === "completed").length;
    pinLockEl.textContent = `${completedCount} / ${pinLocks.length}`;
  }

  function clearHeldInputs() {
    keys.left = false;
    keys.right = false;
    keys.jump = false;
  }

  function triggerAction(action) {
    if (!gameStarted) return;
    ensureAudio();
    if (action === "pulse") {
      pulseSolenoid();
    } else if (action === "toggleFriction") {
      toggleFriction();
    }
  }

  canvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    pointerPos.x = pt.x;
    pointerPos.y = pt.y;
    pointerPos.active = true;
  });

  canvas.addEventListener("pointerleave", () => {
    pointerPos.active = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    pointerPos.x = pt.x;
    pointerPos.y = pt.y;
    pointerPos.active = true;
    triggerAction("pulse");
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      if (gameStarted) e.preventDefault();
      keys.jump = true;
    }
    if (!e.repeat && e.code === "KeyF") {
      triggerAction("toggleFriction");
    }
    if (!e.repeat && e.code === "KeyE") {
      triggerAction("pulse");
    }
    if (!e.repeat && e.code === "KeyR") {
      resetGame();
      if (!gameStarted) {
        gameStarted = true;
        startOverlay.classList.add("hidden");
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      keys.jump = false;
    }
  });

  window.addEventListener("blur", clearHeldInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearHeldInputs();
  });

  startBtn.addEventListener("click", () => {
    ensureAudio();
    if (gameStarted) return;
    gameStarted = true;
    startOverlay.classList.add("hidden");
    lastTime = performance.now();
  });

  muteBtn.addEventListener("click", toggleMute);

  nextBtn.addEventListener("click", () => {
    loadLevel(2);
  });

  playAgainBtn.addEventListener("click", () => {
    loadLevel(1);
  });

  retryBtn.addEventListener("click", () => {
    resetGame();
    if (!gameStarted) {
      gameStarted = true;
      startOverlay.classList.add("hidden");
    }
  });

  function update(dt) {
    if (!gameStarted) return;

    if (pulseFlash > 0) {
      pulseFlash = Math.max(0, pulseFlash - dt);
    }
    if (statusTimer > 0) {
      statusTimer = Math.max(0, statusTimer - dt);
    }
    const nextBeatPhase = beatPhase + dt / beatPeriod;
    if (nextBeatPhase >= 1) {
      beatCycle += 1;
    }
    beatPhase = nextBeatPhase % 1;
    for (const lock of pinLocks) {
      if (lock.springBackTimer > 0) {
        lock.springBackTimer = Math.max(0, lock.springBackTimer - dt);
      }
    }

    if (!levelCompleted) {
      elapsedTime += dt;
      elapsedTimeEl.textContent = `${elapsedTime.toFixed(1)}s`;
    }

    if (stormActive && !levelCompleted) {
      stormCycleTimer = (stormCycleTimer + dt) % stormCycleDuration;
      if (stormCycleTimer < stormWarningEnd) {
        stormPhase = "warning";
        stormWallX = canvas.width;
      } else if (stormCycleTimer < stormActiveEnd) {
        stormPhase = "active";
        stormWallX = canvas.width - stormZoneWidth;
      } else {
        stormPhase = "recovery";
        stormWallX = canvas.width;
      }
    } else if (!stormActive) {
      stormPhase = "recovery";
      stormWallX = canvas.width;
    }

    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;

    if (moveDir !== 0) {
      player.facing = moveDir;
      player.vx += moveDir * player.accel * dt;
    } else if (!zeroFriction) {
      player.vx *= Math.pow(0.001, dt);
      if (Math.abs(player.vx) < 8) player.vx = 0;
    }

    if (player.vx > player.maxSpeed) player.vx = player.maxSpeed;
    if (player.vx < -player.maxSpeed) player.vx = -player.maxSpeed;

    if (keys.jump && player.onGround) {
      player.vy = -player.jumpForce;
      player.onGround = false;
    }

    player.vy += GRAVITY * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (stormActive && stormPhase === "active" && resultState === null) {
      if (player.x + player.width > stormWallX - 6) {
        resultState = "failed";
        levelCompleted = true;
        failureReason = "Caught in shifting declination storm — reposition left.";
      }
    }

    if (player.x < 10) {
      player.x = 10;
      player.vx = 0;
    } else if (player.x + player.width > stormWallX - 6) {
      player.x = stormWallX - 6 - player.width;
      player.vx = 0;
    }

    player.onGround = false;
    for (const plat of platforms) {
      const withinX = player.x + player.width > plat.x && player.x < plat.x + plat.w;
      const fallingOnto =
        player.vy >= 0 &&
        player.y + player.height >= plat.y &&
        player.y + player.height - player.vy * dt <= plat.y + 10;

      if (withinX && fallingOnto) {
        player.y = plat.y - player.height;
        player.vy = 0;
        player.onGround = true;
      }
    }

    const playerBounds = {
      x: player.x - 16,
      y: player.y - 10,
      w: player.width + 32,
      h: player.height + 16,
    };
    for (const lock of pinLocks) {
      if (lock.state === "completed") continue;
      const nearPlayer = rectsOverlap(playerBounds, lock);
      const pointerHover = pointerPos.active && pointInRect(pointerPos, lock);
      lock.state = nearPlayer || pointerHover ? "selected" : "idle";
    }
  }

  function drawSeaChart() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, "#07101f");
    grad.addColorStop(1, "#0d1b33");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle cartographer rhumb lines (low contrast against background)
    ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Calm compass rose watermark
    ctx.save();
    ctx.translate(canvas.width - 120, 105);
    ctx.strokeStyle = "rgba(245, 158, 11, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", 0, -36);
    ctx.fillText("S", 0, 36);
    ctx.fillText("E", 36, 0);
    ctx.fillText("W", -36, 0);
    ctx.restore();

    if (stormActive) {
      const zoneX = canvas.width - stormZoneWidth;
      if (stormPhase === "warning") {
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = "rgba(251, 113, 133, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(zoneX, 0);
        ctx.lineTo(zoneX, canvas.height);
        ctx.stroke();
        ctx.fillStyle = "#fb7185";
        ctx.font = "700 11px Segoe UI, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText("STORM INCOMING", canvas.width - 14, 22);
        ctx.restore();
      } else if (stormPhase === "active") {
        ctx.fillStyle = "rgba(244, 63, 94, 0.22)";
        ctx.fillRect(stormWallX, 0, canvas.width - stormWallX, canvas.height);
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(stormWallX, 0);
        ctx.lineTo(stormWallX, canvas.height);
        ctx.stroke();
      }
    }
  }

  function drawPlatforms() {
    for (const plat of platforms) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      ctx.fillStyle = zeroFriction ? "#38bdf8" : "#d97706";
      ctx.fillRect(plat.x, plat.y, plat.w, 4);
    }
  }

  function drawPinLocks() {
    const onBeat = isOnBeat();
    for (let i = 0; i < pinLocks.length; i++) {
      const lock = pinLocks[i];
      const isCompleted = lock.state === "completed";
      const isSelected = lock.state === "selected";
      const isNextInSeq = i === sequenceIndex && !isCompleted;

      ctx.fillStyle = isCompleted ? "#10b981" : isSelected ? "#1e3a5f" : "#334155";
      ctx.strokeStyle = isCompleted ? "#34d399" : isSelected ? "#38bdf8" : "#f59e0b";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.fillRect(lock.x, lock.y, lock.w, lock.h);
      ctx.strokeRect(lock.x, lock.y, lock.w, lock.h);

      if (isNextInSeq && gameStarted) {
        const ringRadius = prefersReducedMotion ? 26 : 24 + (1 - beatPhase) * 16;
        ctx.strokeStyle = onBeat ? "#38bdf8" : "rgba(245, 158, 11, 0.45)";
        ctx.lineWidth = onBeat ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(lock.x + lock.w / 2, lock.y + lock.h / 2, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (isCompleted) {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
        ctx.lineWidth = 2;
        ctx.strokeRect(lock.x - 4, lock.y - 4, lock.w + 8, lock.h + 8);
      } else if (lock.springBackTimer > 0) {
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(lock.x - 4, lock.y - 4, lock.w + 8, lock.h + 8);
      } else if (isSelected) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(lock.x - 4, lock.y - 4, lock.w + 8, lock.h + 8);
      }

      let pinY = isCompleted ? lock.y + 6 : isSelected ? lock.y + 12 : lock.y + 18;
      if (lock.springBackTimer > 0) {
        const springOffset = prefersReducedMotion
          ? 6
          : Math.sin((lock.springBackTimer / 0.35) * Math.PI) * 6;
        pinY = lock.y + 18 + springOffset;
      }
      ctx.fillStyle =
        lock.springBackTimer > 0
          ? "#fb7185"
          : isCompleted
          ? "#ecfdf5"
          : isSelected
          ? "#38bdf8"
          : "#f43f5e";
      ctx.fillRect(lock.x + 8, pinY, 12, 14);

      if (requiredFrictionSequence && !isCompleted) {
        const req = requiredFrictionSequence[i];
        ctx.fillStyle = req === "zero" ? "#38bdf8" : "#f59e0b";
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(req === "zero" ? "Z" : "H", lock.x + lock.w / 2, lock.y - 8);
      }
    }

    if (resultState === "won") {
      ctx.save();
      ctx.fillStyle = "rgba(9, 14, 26, 0.86)";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(canvas.width / 2 - 210, 56, 420, 68, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#34d399";
      ctx.font = "700 16px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`LEVEL ${currentLevel} COMPLETE — ${elapsedTime.toFixed(1)}s`, canvas.width / 2, 82);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "500 12px Segoe UI, sans-serif";
      ctx.fillText(
        currentLevel === 1
          ? "Click Next Level to advance, or press [R] / Retry."
          : "All 4 pin-locks actuated! Press [R] or Retry to replay.",
        canvas.width / 2,
        106
      );
      ctx.restore();
    } else if (resultState === "failed") {
      ctx.save();
      ctx.fillStyle = "rgba(9, 14, 26, 0.88)";
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(canvas.width / 2 - 220, 56, 440, 68, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fb7185";
      ctx.font = "700 16px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXPEDITION FAILED", canvas.width / 2, 80);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "500 12px Segoe UI, sans-serif";
      ctx.fillText(`${failureReason} Press [R] or Retry.`, canvas.width / 2, 105);
      ctx.restore();
    } else if (statusTimer > 0 && statusMessage) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(canvas.width / 2 - 130, 18, 260, 28);
      ctx.fillStyle = statusMessage.includes("MISTIMED") ? "#fb7185" : "#38bdf8";
      ctx.font = "700 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(statusMessage, canvas.width / 2, 32);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;

    if (pulseFlash > 0) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulseFlash * 3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = zeroFriction ? "#38bdf8" : "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-player.width / 2, -player.height / 2, player.width, player.height, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, -6, 10, 0, Math.PI * 2);
    ctx.fill();

    const beatTilt = prefersReducedMotion ? 0 : Math.sin(beatPhase * Math.PI * 2) * 0.12;
    ctx.rotate(player.facing * 0.25 + beatTilt);
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(4, -6);
    ctx.lineTo(-4, -6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawPointerReticle() {
    if (!pointerPos.active) return;
    ctx.save();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pointerPos.x, pointerPos.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawFirstInteractionHint() {
    if (!hintActive || !gameStarted) return;
    const target = pinLocks[0];
    const hx = target.x + target.w / 2;
    const hy = target.y - 22;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(hx - 108, hy - 22, 216, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Press [E] near pin-lock to pulse", hx, hy - 9);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawSeaChart();
    drawPlatforms();
    drawPinLocks();
    drawFirstInteractionHint();
    drawPlayer();
    drawPointerReticle();
  }

  function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
})();
