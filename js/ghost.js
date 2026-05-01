const GHOST_MODE = { SCATTER: 0, CHASE: 1, FRIGHTENED: 2, EATEN: 3, HOUSE: 4, LEAVING: 5 };

// Speed fractions per mode (tiles/sec at base speed)
const GHOST_SPEED       = 6.5;
const GHOST_FRIGHT_SPD  = 3.5;
const GHOST_EATEN_SPD   = 12.0;
const GHOST_TUNNEL_SPD  = 3.0;

// Frightened duration by level (seconds)
const FRIGHT_DURATION = [0, 6, 5, 4, 3, 2, 5, 2, 2, 1];
// Flash start (seconds before end)
const FRIGHT_FLASH = 2;

// Scatter/Chase mode schedule (level 1): [[scatter_dur, chase_dur], ...]
const MODE_SCHEDULE = [
  [7, 20], [7, 20], [5, 20], [5, Infinity]
];

const GHOST_COLORS = {
  blinky: '#FF0000',
  pinky:  '#FFB8FF',
  inky:   '#00FFFF',
  clyde:  '#FFB852',
};

class Ghost {
  constructor(name, maze) {
    this.name = name;
    this.maze = maze;
    this.color = GHOST_COLORS[name];
    this.reset();
  }

  reset() {
    const s = GHOST_STARTS[this.name];
    this.x = s.col * TILE;
    this.y = s.row * TILE;
    this.dir = DIR.LEFT;
    this.mode = GHOST_MODE.HOUSE;
    this.prevMode = GHOST_MODE.SCATTER;
    this.target = { col: 0, row: 0 };
    this.frightenedTimer = 0;
    this.frightenedFlashing = false;
    this.flashToggle = false;
    this.flashTimer = 0;
    this.dotCounter = 0;     // personal dot counter for release
    this.houseTimer = 0;
    this.leaving = false;
    this._setHouseExit();
  }

  _setHouseExit() {
    // Blinky starts outside
    if (this.name === 'blinky') {
      this.mode = GHOST_MODE.SCATTER;
      this.x = GHOST_STARTS.blinky.col * TILE;
      this.y = GHOST_STARTS.blinky.row * TILE;
      this.dir = DIR.LEFT;
    }
  }

  get tileCol() { return Math.floor((this.x + TILE / 2) / TILE); }
  get tileRow() { return Math.floor((this.y + TILE / 2) / TILE); }

  frighten(level) {
    if (this.mode === GHOST_MODE.EATEN) return;
    const dur = FRIGHT_DURATION[Math.min(level, 8)] || 1;
    if (dur <= 0) return;
    this.prevMode = (this.mode === GHOST_MODE.FRIGHTENED) ? this.prevMode : this.mode;
    this.mode = GHOST_MODE.FRIGHTENED;
    this.frightenedTimer = dur;
    this.frightenedFlashing = false;
    this.flashToggle = false;
    // Reverse direction
    this.dir = this._opposite(this.dir);
  }

  eaten() {
    this.mode = GHOST_MODE.EATEN;
  }

  _opposite(d) {
    return [DIR.RIGHT, DIR.LEFT, DIR.DOWN, DIR.UP][d];
  }

  update(dt, pacman, blinky, modePhase, level) {
    if (this.mode === GHOST_MODE.HOUSE) {
      this._updateHouse(dt);
      return;
    }
    if (this.mode === GHOST_MODE.LEAVING) {
      this._updateLeaving(dt);
      return;
    }
    if (this.mode === GHOST_MODE.FRIGHTENED) {
      this.frightenedTimer -= dt;
      if (this.frightenedTimer <= 0) {
        this.mode = this.prevMode;
        this.frightenedFlashing = false;
      } else {
        this.frightenedFlashing = this.frightenedTimer <= FRIGHT_FLASH;
        this.flashTimer += dt;
        if (this.flashTimer > 0.2) { this.flashTimer = 0; this.flashToggle = !this.flashToggle; }
      }
    }

    if (this.mode === GHOST_MODE.EATEN) {
      this.target = { col: 14, row: 11 };
    } else if (this.mode === GHOST_MODE.SCATTER) {
      this.target = SCATTER_TARGETS[this.name];
    } else if (this.mode === GHOST_MODE.CHASE) {
      this.target = this._chaseTarget(pacman, blinky);
    }

    const spd = this._speed(level);
    this._move(dt, spd);

    // If eaten and reached ghost door area, re-enter house
    if (this.mode === GHOST_MODE.EATEN) {
      if (Math.abs(this.x - 14 * TILE) < 2 && Math.abs(this.y - 11.5 * TILE) < 2) {
        this.x = 14 * TILE;
        this.y = 14.5 * TILE;
        this.mode = GHOST_MODE.LEAVING;
        this.prevMode = modePhase === GHOST_MODE.SCATTER ? GHOST_MODE.SCATTER : GHOST_MODE.CHASE;
      }
    }
  }

  _speed(level) {
    const lvl = Math.min(level, 8);
    if (this.mode === GHOST_MODE.EATEN) return GHOST_EATEN_SPD;
    if (this.mode === GHOST_MODE.FRIGHTENED) return GHOST_FRIGHT_SPD;
    // Tunnel slow
    const t = this.maze.get(this.tileCol, this.tileRow);
    if (t === T.TUNNEL) return GHOST_TUNNEL_SPD;
    return GHOST_SPEED + (lvl - 1) * 0.3;
  }

  _move(dt, speed) {
    const pixSpeed = speed * TILE * dt;
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;

    // Check if we're at an intersection (centre of tile)
    const snapX = Math.round(cx / TILE) * TILE;
    const snapY = Math.round(cy / TILE) * TILE;
    const atIntersection = Math.abs(cx - snapX) < pixSpeed + 1 && Math.abs(cy - snapY) < pixSpeed + 1;

    if (atIntersection) {
      this.x = snapX - TILE / 2;
      this.y = snapY - TILE / 2;
      const col = Math.round(cx / TILE);
      const row = Math.round(cy / TILE);

      const newDir = this._chooseDir(col, row);
      this.dir = newDir;
    }

    const v = DIR_VEC[this.dir];
    let nx = this.x + v.dx * pixSpeed;
    let ny = this.y + v.dy * pixSpeed;

    // Tunnel wrap
    const maxX = COLS * TILE;
    if (nx < -TILE / 2) nx = maxX - TILE / 2;
    if (nx > maxX - TILE / 2) nx = -TILE / 2;

    this.x = nx;
    this.y = ny;
  }

  _chooseDir(col, row) {
    const opposite = this._opposite(this.dir);
    let bestDir = this.dir;
    let bestDist = Infinity;

    const forGhost = this.mode === GHOST_MODE.EATEN;

    for (let d = 0; d < 4; d++) {
      if (d === opposite) continue; // can't reverse (except on frighten)

      const v = DIR_VEC[d];
      const nc = col + v.dx;
      const nr = row + v.dy;

      if (!this.maze.isWalkable(nc, nr, forGhost)) continue;

      // Ghosts cannot go up through certain tiles (rows 12,15 at intersection cols)
      if (d === DIR.UP && !forGhost &&
        (row === 15 || row === 12) &&
        (col === 12 || col === 15)) continue;

      if (this.mode === GHOST_MODE.FRIGHTENED) {
        // Random direction
        if (Math.random() < 0.5 || bestDir === this.dir) {
          bestDir = d;
          bestDist = 0;
        }
        continue;
      }

      const dist = (nc - this.target.col) ** 2 + (nr - this.target.row) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }

  _chaseTarget(pacman, blinky) {
    const pc = pacman.getTile();
    switch (this.name) {
      case 'blinky':
        return pc;
      case 'pinky': {
        const v = DIR_VEC[pacman.dir] || DIR_VEC[DIR.UP];
        return { col: pc.col + v.dx * 4, row: pc.row + v.dy * 4 };
      }
      case 'inky': {
        const v = DIR_VEC[pacman.dir] || DIR_VEC[DIR.UP];
        const px2 = pc.col + v.dx * 2;
        const py2 = pc.row + v.dy * 2;
        const bc = blinky ? { col: blinky.tileCol, row: blinky.tileRow } : { col: 0, row: 0 };
        return { col: px2 * 2 - bc.col, row: py2 * 2 - bc.row };
      }
      case 'clyde': {
        const dx = this.tileCol - pc.col;
        const dy = this.tileRow - pc.row;
        const dist2 = dx * dx + dy * dy;
        return dist2 > 64 ? pc : SCATTER_TARGETS.clyde;
      }
    }
    return pc;
  }

  _updateHouse(dt) {
    // Bob up and down in house
    this.houseTimer += dt;
    const amplitude = TILE * 0.6;
    const base = GHOST_STARTS[this.name].row * TILE;
    this.y = base + Math.sin(this.houseTimer * 3) * amplitude;
    this.x = GHOST_STARTS[this.name].col * TILE;
  }

  _updateLeaving(dt) {
    // Move to house exit (col 14, row 11.5)
    const targetX = 14 * TILE;
    const targetY = 11.5 * TILE;
    const speed = GHOST_SPEED * TILE * dt;

    if (Math.abs(this.x - targetX) > 1) {
      this.x += this.x < targetX ? speed : -speed;
    } else {
      this.x = targetX;
      if (Math.abs(this.y - targetY) > 1) {
        this.y += this.y < targetY ? speed : -speed;
      } else {
        this.y = targetY;
        this.mode = this.prevMode;
        this.dir = DIR.LEFT;
      }
    }
  }

  shouldRelease(dotsEaten, totalDots) {
    if (this.mode !== GHOST_MODE.HOUSE) return false;
    const thresholds = { blinky: 0, pinky: 0, inky: 30, clyde: 90 };
    return dotsEaten >= thresholds[this.name];
  }

  release(prevMode) {
    this.mode = GHOST_MODE.LEAVING;
    this.prevMode = prevMode;
  }

  draw(ctx) {
    if (this.mode === GHOST_MODE.HOUSE || this.mode === GHOST_MODE.LEAVING) {
      this._drawBody(ctx, this.color);
      return;
    }
    if (this.mode === GHOST_MODE.EATEN) {
      this._drawEyes(ctx, this.x + TILE / 2, this.y + TILE / 2);
      return;
    }
    if (this.mode === GHOST_MODE.FRIGHTENED) {
      const c = this.frightenedFlashing && this.flashToggle ? '#FFFFFF' : '#2121DE';
      this._drawBody(ctx, c, true);
      return;
    }
    this._drawBody(ctx, this.color);
  }

  _drawBody(ctx, color, frightened = false) {
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;
    const r = TILE * 0.85;
    const top = cy - r;
    const bottom = cy + r;
    const left = cx - r;
    const right = cx + r;

    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    // Top dome
    ctx.arc(cx, top + r, r, Math.PI, 0);
    // Right side down, scalloped bottom
    ctx.lineTo(right, bottom);
    const skirts = 3;
    const skirtW = (r * 2) / skirts;
    for (let i = skirts; i >= 0; i--) {
      const sx = left + i * skirtW;
      const sy = bottom - (i % 2 === 0 ? r * 0.3 : 0);
      ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();

    if (!frightened) {
      this._drawEyes(ctx, cx, cy - r * 0.1);
    } else {
      // Frightened face
      ctx.fillStyle = '#FFAFAF';
      ctx.beginPath();
      // Two small dots for eyes
      ctx.arc(cx - r * 0.3, cy - r * 0.15, r * 0.12, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.3, cy - r * 0.15, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      // Wavy mouth
      ctx.strokeStyle = '#FFAFAF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy + r * 0.3);
      for (let i = 0; i <= 4; i++) {
        ctx.lineTo(cx - r * 0.5 + i * r * 0.25, cy + r * 0.3 + (i % 2 === 0 ? r * 0.15 : -r * 0.05));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawEyes(ctx, cx, cy) {
    const r = TILE * 0.85;
    // White sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.3, cy - r * 0.15, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.3, cy - r * 0.15, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pupils (direction-dependent)
    const dv = DIR_VEC[this.dir] || { dx: 0, dy: -1 };
    ctx.fillStyle = '#2222CC';
    ctx.beginPath();
    ctx.arc(cx - r * 0.3 + dv.dx * r * 0.1, cy - r * 0.15 + dv.dy * r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.3 + dv.dx * r * 0.1, cy - r * 0.15 + dv.dy * r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
}
