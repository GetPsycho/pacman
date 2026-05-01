const DIR = { NONE: -1, LEFT: 0, RIGHT: 1, UP: 2, DOWN: 3 };
const DIR_VEC = [
  { dx: -1, dy: 0 }, // LEFT
  { dx:  1, dy: 0 }, // RIGHT
  { dx:  0, dy:-1 }, // UP
  { dx:  0, dy: 1 }, // DOWN
];

// Speed tables (fraction of tile/frame at 60fps) per level
const PACMAN_SPEEDS = [0, 0.8, 0.9, 0.9, 0.9, 1.0, 1.0, 1.0, 1.0, 1.0];
const PACMAN_FRIGHT_SPEEDS = [0, 0.9, 0.95, 0.95, 0.95, 1.0, 1.0, 1.0, 1.0, 1.0];

class PacMan {
  constructor(maze) {
    this.maze = maze;
    this.reset();
  }

  reset() {
    this.x = PACMAN_START.col * TILE;
    this.y = PACMAN_START.row * TILE;
    this.dir = DIR.LEFT;
    this.nextDir = DIR.LEFT;
    this.mouthAngle = 0.25; // fraction of PI
    this.mouthOpen = true;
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

  update(dt, level, frightened) {
    if (this.dead) { this._updateDeath(dt); return; }

    const speed = (frightened
      ? (PACMAN_FRIGHT_SPEEDS[Math.min(level, 8)] || 1.0)
      : (PACMAN_SPEEDS[Math.min(level, 8)] || 1.0))
      * TILE * 7.5 * dt; // ~7.5 tiles/sec base

    // Try to turn to nextDir first
    if (this.nextDir !== this.dir) {
      if (this._canMove(this.x, this.y, this.nextDir)) {
        this.dir = this.nextDir;
      }
    }

    if (this._canMove(this.x, this.y, this.dir)) {
      const v = DIR_VEC[this.dir];
      let nx = this.x + v.dx * speed;
      let ny = this.y + v.dy * speed;

      // Tunnel wrap
      const maxX = COLS * TILE;
      if (nx < -TILE / 2) nx = maxX - TILE / 2;
      if (nx > maxX - TILE / 2) nx = -TILE / 2;

      this.x = nx;
      this.y = ny;
      this.moving = true;
    } else {
      // Snap to tile centre on axis
      this._snapToGrid();
      this.moving = false;
    }

    // Animate mouth
    this._animateMouth(dt);
  }

  _canMove(px, py, dir) {
    const v = DIR_VEC[dir];
    const MARGIN = TILE * 0.4;
    // Check the tile ahead with margin
    const checkX = px + v.dx * MARGIN + TILE / 2;
    const checkY = py + v.dy * MARGIN + TILE / 2;
    const { col, row } = this.maze.colRow(checkX, checkY);

    // When turning left/right, allow small tolerance on perpendicular axis
    if (v.dy !== 0) {
      // Moving vertically — check horizontal snap
      const offX = (px + TILE / 2) - (Math.round((px + TILE / 2) / TILE) * TILE);
      if (Math.abs(offX) > TILE * 0.45) return false;
    }
    if (v.dx !== 0) {
      const offY = (py + TILE / 2) - (Math.round((py + TILE / 2) / TILE) * TILE);
      if (Math.abs(offY) > TILE * 0.45) return false;
    }

    return this.maze.isWalkable(col, row, false);
  }

  _snapToGrid() {
    if (this.dir === DIR.LEFT || this.dir === DIR.RIGHT) {
      this.y = Math.round(this.y / TILE) * TILE;
    } else {
      this.x = Math.round(this.x / TILE) * TILE;
    }
  }

  _animateMouth(dt) {
    if (!this.moving) { this.mouthAngle = 0.25; return; }
    this.animTimer += dt;
    if (this.animTimer > 0.06) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 4;
    }
    // 0=open, 1=mid, 2=closed, 3=mid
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
      // Death animation: jaws open from top, rotating clockwise
      const progress = this.deathFrame / 11;
      const startAngle = -Math.PI / 2;
      const sweep = Math.PI * 2 * progress;
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sweep / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, 0, Math.PI * 2 - sweep);
      ctx.closePath();
      ctx.fill();
    } else {
      const angleRad = this.mouthAngle * Math.PI;
      // Rotation based on direction
      const rotations = [Math.PI, 0, -Math.PI / 2, Math.PI / 2];
      const rotation = rotations[this.dir] || 0;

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
