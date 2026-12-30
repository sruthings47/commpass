# G1527: Compass Solenoid

Single-screen 2D platformer built with HTML5 Canvas and vanilla JavaScript.

## Level 1 — Guided Starter Stage

### Controls
- **Move**: `A` / `D` or `ArrowLeft` / `ArrowRight`
- **Jump**: `W` / `Space` / `ArrowUp`
- **Pulse Highlighted Coil**: `E` or Left Click on canvas
- **Toggle Room Friction**: `F` (`HIGH` / `ZERO`)
- **Retry / Reset**: `R` or **Retry** button

### Level 1 Verification Log
1. **Fresh Load & Start**:
   - **Input**: Open `index.html` (served at `http://localhost:8152/`) and click **Start Expedition** (`#startBtn`).
   - **Observed**: Start overlay hides, `ELAPSED` starts at `0.0s`, `PIN-LOCKS` shows `0 / 3`, `FRICTION` shows `HIGH`, and the first-interaction hint `"Press [E] near pin-lock to pulse"` appears above `pinLocks[0]`.
2. **Incorrect / Mistimed Action**:
   - **Input**: Move near `pinLocks[0]` and press `E` (or click) while the beat ring is off-beat.
   - **Observed**: Status displays `"MISTIMED — SPRING BACK"`, the pin springs downward (`springBackTimer = 0.35`), and `sequenceIndex` remains `0` (`0 / 3`).
3. **Restart (`R` / Retry)**:
   - **Input**: Press `R` or click **Retry**.
   - **Observed**: `resetGame()` restores `player` to `(70, GROUND_Y - 46)`, all 3 pin-locks to `"idle"`, `PIN-LOCKS` to `0 / 3`, `ELAPSED` to `0.0s`, `FRICTION` to `HIGH`, and `hintActive` to `true`.
4. **Complete Winning Sequence**:
   - **Input**: Traverse platforms and press `E` (or click) on-beat at `pinLocks[0]`, `pinLocks[1]`, and `pinLocks[2]` in sequence.
   - **Observed**: First lock clears `hintActive`; each on-beat pulse locks the unit (`"completed"`), updates `PIN-LOCKS` to `3 / 3`, sets `levelCompleted = true`, freezes `ELAPSED`, and displays `LEVEL 1 COMPLETE`.

## Level 1 & Level 2 Regression Test Matrix

| Check | Status | Notes |
| --- | --- | --- |
| L1 Start -> 3/3 on-beat pin-locks -> Next Level | Verified in code | `LEVELS[1]` unchanged; `#nextBtn` appears on `resultState === "won"` |
| L2 Alternating friction (`H` / `Z` / `H` / `Z`) | Verified in code | `pulseSolenoid()` enforces `requiredFrictionSequence` |
| L2 Shifting declination storm (warning / active / recovery) | Verified in code | `stormCycleDuration: 9.0` (`3.0s` warning, `2.5s` active, `3.5s` recovery) |
| Failure state & exact reason | Verified in code | `resultState = "failed"` when caught in active storm |
| Three restarts (`Retry`, `R`, `Play Again`) | Verified in code | `loadLevel()` resets all transient state; single `requestAnimationFrame` loop |
| Live Chrome DOM/console & pointer-click run | Unrun | `chrome_devtools` MCP unavailable in this session; test at `http://localhost:8152/` |
