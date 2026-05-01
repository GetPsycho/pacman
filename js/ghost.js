const GHOST_MODE = { SCATTER: 0, CHASE: 1, FRIGHTENED: 2, EATEN: 3, HOUSE: 4, LEAVING: 5 };

const GHOST_SPEED       = 6.5;
const GHOST_FRIGHT_SPD  = 3.5;
const GHOST_EATEN_SPD   = 14.0;
const GHOST_TUNNEL_SPD  = 3.0;

// Frightened duration by level (seconds)
const FRIGHT_DURATION = [0, 6, 5, 4, 3, 2, 5, 2, 2, 1];
const FRIGHT_FLASH    = 2; // seconds before end when flashing starts

const GHOST_COLORS = {
  blinky: '#FF0000',
  pinky:  '#FFB8FF',
  inky:   '#00FFFF',
  clyde:  '#FFB852',
};

// Waypoints eaten ghosts follow to get back to the ghost house entrance
const EATEN_WAYPOINTS = [
  { col: 14, row: 11 }, // just above the door
];

class Ghost {
  constructor(name, maze) {
    this.name  = name;
    this.maze  = maze;
    this.color = GHOST_COLORS[name];
    this.reset();
  }

  reset() {
    const s = GHOST_STARTS[this.name];
    this.x = s.col * TILE;
    this.y = s.row * TILE;
    this.dir        = DIR.LEFT;
    this.mode       = GHOST_MODE.HOUSE;
    this.prevMode   = GHOST_MODE.SCATTER;
    this.target     = { col: 0, row: 0 };

    this.frightenedTimer   = 0;
    this.frightenedFlashing = false;
    this.flashToggle       = false;
    this.flashTimer        = 0;

    this.houseTimer = 0;
    this.houseBobDir = 1;

    // For EATEN: waypoint index
    this._eatenWpIdx = 0;

    // Blinky starts outside the house
    if (this.name === 'blinky') {
      this.mode = GHOST_MODE.SCATTER;
      this.x   = GHOST_STARTS.blinky.col * TILE;
      this.y   = GHOST_STARTS.blinky.row * TILE;
      this.dir = DIR.LEFT;
    }
  }

  get tileCol() { return Math.floor((this.x + TILE / 2) / TILE); }
  get tileRow() { return Math.floor((this.y + TILE / 2) / TILE); }

  // ── Public API ──────────────────────────────────────────────────────────────

  frighten(level) {
    if (this.mode === GHOST_MODE.EATEN ||
        this.mode === GHOST_MODE.HOUSE ||
        this.mode === GHOST_MODE.LEAVING) return;

    const dur = FRIGHT_DURATION[Math.min(level, 8)] || 1;
    if (dur <= 0) return;

    if (this.mode !== GHOST_MODE.FRIGHTENED) {
      this.prevMode = this.mode;
      // Reverse on entering frightened
      this.dir = this._opposite(this.dir);
    }
    this.mode             = GHOST_MODE.FRIGHTENED;
    this.frightenedTimer  = dur;
    this.frightenedFlashing = false;
    this.flashToggle      = false;
  }

  eaten() {
    this.mode        = GHOST_MODE.EATEN;
    this._eatenWpIdx = 0;
  }

  /** Called each frame by game.js to sync global scatter/chase mode */
  setGlobalMode(gMode) {
    if (this.mode === GHOST_MODE.SCATTER || this.mode === GHOST_MODE.CHASE) {
      if (this.mode !== gMode) {
        this.mode = gMode;
        this.dir  = this._opposite(this.dir);
      }
    }
  }

  /** Returns true when frightened timer just expired this frame */
  get frightenedExpired() { return this._frightenedExpired; }

  // ── Update ──────────────────────────────────────────────────────────────────

  update(dt, pacman, blinky, globalMode, level) {
    this._frightenedExpired = false;

    if (this.mode === GHOST_MODE.HOUSE)    { this._updateHouse(dt);    return; }
    if (this.mode === GHOST_MODE.LEAVING)  { this._updateLeaving(dt);  return; }

    // Frightened timer
    if (this.mode === GHOST_MODE.FRIGHTENED) {
      this.frightenedTimer -= dt;
      if (this.frightenedTimer <= 0) {
        this._frightenedExpired = true;
        this.mode = this.prevMode;
        this.frightenedFlashing = false;
      } else {
        this.frightenedFlashing = this.frightenedTimer <= FRIGHT_FLASH;
        this.flashTimer += dt;
        if (this.flashTimer > 0.18) { this.flashTimer = 0; this.flashToggle = !this.flashToggle; }
      }
    }

    // Choose target
    if (this.mode === GHOST_MODE.EATEN) {
      this._updateEatenTarget();
    } else if (this.mode === GHOST_MODE.FRIGHTENED) {
      // target is ignored — random at intersections
    } else if (this.mode === GHOST_MODE.SCATTER) {
      this.target = SCATTER_TARGETS[this.name];
    } else if (this.mode === GHOST_MODE.CHASE) {
      this.target = this._chaseTarget(pacman, blinky);
    }

    this._move(dt, this._speed(level));
  }

  // ── Internal helpers ────────────────────────────────────────────────────────

  _speed(level) {
    const lvl = Math.min(level, 8);
    if (this.mode === GHOST_MODE.EATEN) return GHOST_EATEN_SPD;
    if (this.mode === GHOST_MODE.FRIGHTENED) return GHOST_FRIGHT_SPD;
    if (this.maze.get(this.tileCol, this.tileRow) === T.TUNNEL) return GHOST_TUNNEL_SPD;
    return GHOST_SPEED + (lvl - 1) * 0.3;
  }

  _move(dt, speed) {
    const pixStep = speed * TILE * dt;

    // ── Identify current tile (correct math: floor, not round) ─────────────
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;
    const tileCol = Math.floor(cx / TILE);
    const tileRow = Math.floor(cy / TILE);
    const tcX     = tileCol * TILE + TILE / 2;
    const tcY     = tileRow * TILE + TILE / 2;
    const offX    = cx - tcX;
    const offY    = cy - tcY;

    const mv = DIR_VEC[this.dir];

    // ── At (or just crossing) the tile centre on the movement axis?
    //    → snap to centre, re-evaluate direction.
    const onAxisOff = (mv.dx !== 0) ? offX : offY;
    if (Math.abs(onAxisOff) <= pixStep + 0.5) {
      this.x = tileCol * TILE;
      this.y = tileRow * TILE;
      this.dir = this._chooseDir(tileCol, tileRow);
    }

    // ── Lock perpendicular axis to corridor centre ─────────────────────────
    const newMv = DIR_VEC[this.dir];
    if (newMv.dx !== 0) this.y = tileRow * TILE;
    if (newMv.dy !== 0) this.x = tileCol * TILE;

    // ── Advance ────────────────────────────────────────────────────────────
    let nx = this.x + newMv.dx * pixStep;
    let ny = this.y + newMv.dy * pixStep;

    // ── Tunnel wrap ────────────────────────────────────────────────────────
    const maxX = COLS * TILE;
    if (nx + TILE / 2 < 0)    nx = maxX - TILE;
    if (nx + TILE / 2 > maxX) nx = -TILE / 2;

    this.x = nx;
    this.y = ny;
  }

  _canUseGhostHouse() {
    return this.mode === GHOST_MODE.EATEN ||
           this.mode === GHOST_MODE.HOUSE ||
           this.mode === GHOST_MODE.LEAVING;
  }

  _chooseDir(col, row) {
    const forGhost = this._canUseGhostHouse();

    if (this.mode === GHOST_MODE.EATEN) {
      return this._dirToward(col, row, this.target.col, this.target.row, forGhost);
    }

    const opposite = this._opposite(this.dir);
    let bestDir  = -1;
    let bestDist = Infinity;

    for (let d = 0; d < 4; d++) {
      if (d === opposite) continue;

      const v  = DIR_VEC[d];
      const nc = col + v.dx;
      const nr = row + v.dy;

      if (!this.maze.isWalkable(nc, nr, forGhost)) continue;

      // Original: ghosts cannot turn UP at the two "no-up" intersections
      if (d === DIR.UP && !forGhost &&
          (row === 15 || row === 12) &&
          (col === 12 || col === 15)) continue;

      if (this.mode === GHOST_MODE.FRIGHTENED) {
        if (bestDir === -1 || Math.random() < 0.4) bestDir = d;
        continue;
      }

      const dist = (nc - this.target.col) ** 2 + (nr - this.target.row) ** 2;
      if (dist < bestDist || bestDir === -1) {
        bestDist = dist;
        bestDir  = d;
      }
    }

    return bestDir !== -1 ? bestDir : this._opposite(this.dir);
  }

  _dirToward(fromCol, fromRow, toCol, toRow, forGhost) {
    // Simple greedy — pick the walkable neighbour closest to target, no reverse
    const opposite = this._opposite(this.dir);
    let best = -1, bestDist = Infinity;
    for (let d = 0; d < 4; d++) {
      if (d === opposite) continue;
      const v = DIR_VEC[d];
      const nc = fromCol + v.dx, nr = fromRow + v.dy;
      if (!this.maze.isWalkable(nc, nr, forGhost)) continue;
      const dist = (nc - toCol) ** 2 + (nr - toRow) ** 2;
      if (dist < bestDist) { bestDist = dist; best = d; }
    }
    return best !== -1 ? best : this._opposite(this.dir);
  }

  _updateEatenTarget() {
    const wp = EATEN_WAYPOINTS[this._eatenWpIdx];
    if (!wp) return;
    const dist = Math.hypot(
      this.x + TILE / 2 - (wp.col * TILE + TILE / 2),
      this.y + TILE / 2 - (wp.row * TILE + TILE / 2)
    );
    if (dist < TILE * 0.6) {
      this._eatenWpIdx++;
      if (this._eatenWpIdx >= EATEN_WAYPOINTS.length) {
        // Reached house entrance — go back inside
        this._enterHouseFromEaten();
        return;
      }
    }
    const w = EATEN_WAYPOINTS[this._eatenWpIdx] || EATEN_WAYPOINTS[EATEN_WAYPOINTS.length - 1];
    this.target = w;
  }

  _enterHouseFromEaten() {
    // Teleport back to ghost's home position, switch to LEAVING
    this.x    = GHOST_STARTS[this.name].col * TILE;
    this.y    = GHOST_STARTS[this.name].row * TILE;
    this.mode = GHOST_MODE.LEAVING;
    // prevMode was set before eaten — keep it so ghost re-enters correct phase
  }

  _chaseTarget(pacman, blinky) {
    const pc = pacman.getTile();
    switch (this.name) {
      case 'blinky':
        return pc;

      case 'pinky': {
        const v = DIR_VEC[pacman.dir !== undefined ? pacman.dir : DIR.LEFT];
        return { col: pc.col + v.dx * 4, row: pc.row + v.dy * 4 };
      }

      case 'inky': {
        const v  = DIR_VEC[pacman.dir !== undefined ? pacman.dir : DIR.LEFT];
        const px2 = pc.col + v.dx * 2;
        const py2 = pc.row + v.dy * 2;
        const bc  = blinky ? { col: blinky.tileCol, row: blinky.tileRow } : { col: 0, row: 0 };
        return { col: px2 * 2 - bc.col, row: py2 * 2 - bc.row };
      }

      case 'clyde': {
        const dx = this.tileCol - pc.col;
        const dy = this.tileRow - pc.row;
        return (dx * dx + dy * dy) > 64 ? pc : SCATTER_TARGETS.clyde;
      }
    }
    return pc;
  }

  _updateHouse(dt) {
    // Bob up/down inside the house
    this.houseTimer += dt;
    const base = GHOST_STARTS[this.name].row * TILE;
    this.y = base + Math.sin(this.houseTimer * 3) * (TILE * 0.5);
    this.x = GHOST_STARTS[this.name].col * TILE;
  }

  _updateLeaving(dt) {
    // Navigate to the house exit column (col 14), then move up to row 11
    const exitX = 14 * TILE;
    const exitY = 11 * TILE; // just above the door
    const speed = GHOST_SPEED * TILE * dt;

    // First centre horizontally
    if (Math.abs(this.x - exitX) > 1) {
      this.x += (this.x < exitX ? 1 : -1) * Math.min(speed, Math.abs(this.x - exitX));
    } else {
      this.x = exitX;
      // Then move up
      if (this.y > exitY) {
        this.y -= Math.min(speed, this.y - exitY);
      } else {
        this.y   = exitY;
        this.mode = this.prevMode;
        this.dir  = DIR.LEFT;
      }
    }
  }

  _opposite(d) {
    return [DIR.RIGHT, DIR.LEFT, DIR.DOWN, DIR.UP][d];
  }

  // ── Release logic (called by game.js) ───────────────────────────────────────

  shouldRelease(dotsEaten) {
    if (this.mode !== GHOST_MODE.HOUSE) return false;
    const thresholds = { blinky: 0, pinky: 0, inky: 30, clyde: 90 };
    return dotsEaten >= (thresholds[this.name] || 0);
  }

  release(prevMode) {
    this.mode     = GHOST_MODE.LEAVING;
    this.prevMode = prevMode;
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  draw(ctx) {
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;

    if (this.mode === GHOST_MODE.EATEN) {
      this._drawEyes(ctx, cx, cy);
      return;
    }

    let bodyColor = this.color;
    let isFrightened = false;

    if (this.mode === GHOST_MODE.FRIGHTENED) {
      isFrightened = true;
      bodyColor = (this.frightenedFlashing && this.flashToggle) ? '#FFFFFF' : '#2121DE';
    }

    this._drawBody(ctx, cx, cy, bodyColor, isFrightened);
  }

  _drawBody(ctx, cx, cy, color, frightened) {
    const r = TILE * 0.85;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    // Dome
    ctx.arc(cx, cy, r, Math.PI, 0);
    // Right side down
    ctx.lineTo(cx + r, cy + r);
    // Scalloped bottom (3 bumps)
    const bumpW = (r * 2) / 3;
    ctx.quadraticCurveTo(cx + r - bumpW * 0.5, cy + r * 0.55, cx + r - bumpW, cy + r);
    ctx.quadraticCurveTo(cx - bumpW * 0.5,     cy + r * 0.55, cx - bumpW + bumpW * 0.0, cy + r);
    // Middle bump
    ctx.quadraticCurveTo(cx - bumpW + bumpW * 0.5, cy + r * 0.55, cx - bumpW, cy + r);
    ctx.quadraticCurveTo(cx - r + bumpW * 0.5, cy + r * 0.55, cx - r, cy + r);
    ctx.closePath();
    ctx.fill();

    if (!frightened) {
      this._drawEyes(ctx, cx, cy - r * 0.05);
    } else {
      // Frightened face
      ctx.fillStyle = '#FFAFAF';
      ctx.beginPath();
      ctx.arc(cx - r * 0.32, cy - r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.32, cy - r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      // Wavy mouth
      ctx.strokeStyle = '#FFAFAF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const mPoints = [-0.48, -0.24, 0, 0.24, 0.48];
      ctx.moveTo(cx + mPoints[0] * r, cy + r * 0.35);
      for (let i = 0; i < mPoints.length - 1; i++) {
        const mx = cx + (mPoints[i] + mPoints[i + 1]) / 2 * r;
        const my = cy + r * (i % 2 === 0 ? 0.5 : 0.2);
        ctx.quadraticCurveTo(mx, my, cx + mPoints[i + 1] * r, cy + r * 0.35);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawEyes(ctx, cx, cy) {
    const r  = TILE * 0.85;
    const ex = r * 0.3;
    const ey = -r * 0.1;

    // Sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx - ex, cy + ey, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + ex, cy + ey, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupils — look in current direction
    const dv = DIR_VEC[this.dir] || { dx: 0, dy: -1 };
    ctx.fillStyle = '#2222CC';
    ctx.beginPath();
    ctx.arc(cx - ex + dv.dx * r * 0.1, cy + ey + dv.dy * r * 0.12, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + ex + dv.dx * r * 0.1, cy + ey + dv.dy * r * 0.12, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
}
