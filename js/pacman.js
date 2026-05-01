const DIR = { NONE: -1, LEFT: 0, RIGHT: 1, UP: 2, DOWN: 3 };
const DIR_VEC = [
  { dx: -1, dy: 0 }, // LEFT
  { dx:  1, dy: 0 }, // RIGHT
  { dx:  0, dy:-1 }, // UP
  { dx:  0, dy: 1 }, // DOWN
];

const PACMAN_SPEEDS = [0, 0.8, 0.9, 0.9, 0.9, 1.0, 1.0, 1.0, 1.0, 1.0];
const PACMAN_FRIGHT_SPEEDS = [0, 0.9, 0.95, 0.95, 0.95, 1.0, 1.0, 1.0, 1.0, 1.0];

// Pre-turn tolerance: how far before a tile centre we can already commit
// the turn (makes corner controls feel responsive without overshoot).
const TURN_PRE_TOLERANCE = 2;

class PacMan {
  constructor(maze) {
    this.maze = maze;
    this.reset();
  }

  reset() {
    // Place pac-man at exact tile centre of his starting tile
    this.x = PACMAN_START.col * TILE;
    this.y = PACMAN_START.row * TILE;
    this.dir = DIR.LEFT;
    this.nextDir = DIR.LEFT;
    this.mouthAngle = 0.25;
    this.animFrame = 0;
    this.animTimer = 0;
    this.dead = false;
    this.deathFrame = 0;
    this.deathTimer = 0;
    this.deathDone = false;
    this.moving = false;
  }

  setDirection(d) {
    this.nextDir = d;
  }

  /**
   * Grid-locked movement.
   *
   * Convention: this.x, this.y = top-left of sprite.
   *   Centre of pac-man:        cx = x + TILE/2
   *   Tile he is currently in:  Math.floor(cx / TILE)
   *   Centre of that tile:      tileCol * TILE + TILE/2
   *
   * Movement rules:
   *  - When moving horizontally, y is locked to the centre of the current row
   *    (no drift, no smoothing).
   *  - When moving vertically,   x is locked to the centre of the current col.
   *  - A perpendicular turn is committed when |offset from tile centre| <= 1 px
   *    on the axis we're moving along, AND the destination tile is walkable.
   *  - A reverse turn (180°) is allowed instantly.
   *  - When the tile directly ahead is a wall, pac-man cannot move past the
   *    centre of his current tile in that direction.
   */
  update(dt, level, frightened) {
    if (this.dead) { this._updateDeath(dt); return; }

    const speedFrac = frightened
      ? (PACMAN_FRIGHT_SPEEDS[Math.min(level, 8)] || 1.0)
      : (PACMAN_SPEEDS[Math.min(level, 8)] || 1.0);
    const step = speedFrac * TILE * 7.5 * dt;

    this.moving = false;

    // ── Current tile and centre offsets ────────────────────────────────────
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;
    const tileCol = Math.floor(cx / TILE);
    const tileRow = Math.floor(cy / TILE);
    const tcX     = tileCol * TILE + TILE / 2; // centre of current tile (pixel)
    const tcY     = tileRow * TILE + TILE / 2;
    const offX    = cx - tcX;                  // signed offset from tile centre
    const offY    = cy - tcY;

    // ── Try a queued direction change ──────────────────────────────────────
    if (this.nextDir !== this.dir && this.nextDir !== DIR.NONE) {
      const cv = DIR_VEC[this.dir];
      const nv = DIR_VEC[this.nextDir];
      const isReverse = (cv.dx === -nv.dx && cv.dy === -nv.dy);

      if (isReverse) {
        // 180° flip — always allowed
        this.dir = this.nextDir;
      } else {
        // Perpendicular turn — only at (or just before) a tile centre,
        // and only if the destination tile is walkable.
        const onAxis = (cv.dx !== 0) ? offX : offY;     // movement-axis offset
        const perpOnAxis = (cv.dx !== 0) ? offY : offX; // perpendicular offset

        if (Math.abs(onAxis) <= TURN_PRE_TOLERANCE &&
            Math.abs(perpOnAxis) <= TURN_PRE_TOLERANCE &&
            this._tileWalkable(tileCol + nv.dx, tileRow + nv.dy)) {
          // Snap exactly to tile centre, then change direction
          this.x = tileCol * TILE;
          this.y = tileRow * TILE;
          this.dir = this.nextDir;
        }
      }
    }

    // ── Lock perpendicular axis to the current row/col centre ─────────────
    const mv = DIR_VEC[this.dir];
    if (mv.dx !== 0) {
      this.y = tileRow * TILE;       // snap top-left so centre = tcY
    } else if (mv.dy !== 0) {
      this.x = tileCol * TILE;
    }

    // ── Advance, blocking on wall ahead ────────────────────────────────────
    const nextCol = tileCol + mv.dx;
    const nextRow = tileRow + mv.dy;
    const wallAhead = !this._tileWalkable(nextCol, nextRow);

    let nx = this.x + mv.dx * step;
    let ny = this.y + mv.dy * step;

    if (wallAhead) {
      // Cannot pass the centre of the current tile in this direction.
      // Centre coord for top-left: tileCol * TILE   (so cx = tcX)
      if (mv.dx > 0)      nx = Math.min(nx, tileCol * TILE);
      else if (mv.dx < 0) nx = Math.max(nx, tileCol * TILE);
      if (mv.dy > 0)      ny = Math.min(ny, tileRow * TILE);
      else if (mv.dy < 0) ny = Math.max(ny, tileRow * TILE);

      // Did we actually move this frame?
      if (nx !== this.x || ny !== this.y) this.moving = true;
    } else {
      this.moving = true;
    }

    // ── Tunnel wrap ────────────────────────────────────────────────────────
    const maxX = COLS * TILE;
    if (nx + TILE / 2 < 0)    nx = maxX - TILE / 2;
    if (nx + TILE / 2 > maxX) nx = -TILE / 2;

    this.x = nx;
    this.y = ny;

    this._animateMouth(dt);
  }

  _tileWalkable(col, row) {
    return this.maze.isWalkable(col, row, false);
  }

  _animateMouth(dt) {
    if (!this.moving) { this.mouthAngle = 0.25; return; }
    this.animTimer += dt;
    if (this.animTimer > 0.055) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 4;
    }
    const angles = [0.25, 0.12, 0.0, 0.12];
    this.mouthAngle = angles[this.animFrame];
  }

  startDeath() {
    this.dead = true;
    this.deathFrame = 0;
    this.deathTimer = 0;
    this.deathDone = false;
    this.moving = false;
  }

  _updateDeath(dt) {
    this.deathTimer += dt;
    if (this.deathTimer > 0.075) {
      this.deathTimer = 0;
      this.deathFrame++;
      if (this.deathFrame >= 12) this.deathDone = true;
    }
  }

  getTile() {
    return this.maze.colRow(this.x + TILE / 2, this.y + TILE / 2);
  }

  draw(ctx) {
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;
    const r = TILE * 0.85;

    ctx.save();
    ctx.fillStyle = '#FFD700';

    if (this.dead) {
      const progress = this.deathFrame / 11;
      const sweep = Math.PI * 2 * (1 - progress);
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -sweep / 2, sweep / 2);
      ctx.closePath();
      ctx.fill();
    } else {
      const angleRad = this.mouthAngle * Math.PI;
      const rotations = [Math.PI, 0, -Math.PI / 2, Math.PI / 2];
      const rotation = rotations[this.dir] !== undefined ? rotations[this.dir] : 0;

      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, angleRad, Math.PI * 2 - angleRad);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
