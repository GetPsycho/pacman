const DIR = { NONE: -1, LEFT: 0, RIGHT: 1, UP: 2, DOWN: 3 };
const DIR_VEC = [
  { dx: -1, dy: 0 }, // LEFT
  { dx:  1, dy: 0 }, // RIGHT
  { dx:  0, dy:-1 }, // UP
  { dx:  0, dy: 1 }, // DOWN
];

const PACMAN_SPEEDS = [0, 0.8, 0.9, 0.9, 0.9, 1.0, 1.0, 1.0, 1.0, 1.0];
const PACMAN_FRIGHT_SPEEDS = [0, 0.9, 0.95, 0.95, 0.95, 1.0, 1.0, 1.0, 1.0, 1.0];

// Tolerance in pixels for allowing a turn (distance from tile centre)
const TURN_TOLERANCE = 3.5;

class PacMan {
  constructor(maze) {
    this.maze = maze;
    this.reset();
  }

  reset() {
    // Place pac-man at the exact centre of his starting tile
    this.x = Math.round(PACMAN_START.col * TILE);
    this.y = Math.round(PACMAN_START.row * TILE);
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

  update(dt, level, frightened) {
    if (this.dead) { this._updateDeath(dt); return; }

    const speedFrac = frightened
      ? (PACMAN_FRIGHT_SPEEDS[Math.min(level, 8)] || 1.0)
      : (PACMAN_SPEEDS[Math.min(level, 8)] || 1.0);
    // ~7.5 tiles per second at speed 1.0
    const pixelsPerSec = speedFrac * TILE * 7.5;
    const step = pixelsPerSec * dt;

    this.moving = false;

    // Centre of pac-man in pixels
    const cx = this.x + TILE / 2;
    const cy = this.y + TILE / 2;

    // Nearest tile-centre coords
    const snapCol = Math.round(cx / TILE);
    const snapRow = Math.round(cy / TILE);
    const snapCX  = snapCol * TILE;
    const snapCY  = snapRow * TILE;

    // Distance from nearest tile centre
    const offX = cx - snapCX;
    const offY = cy - snapCY;

    // ------- Try queued turn -------
    // A turn is only possible when pac-man is very close to a tile centre
    if (this.nextDir !== this.dir) {
      const v = DIR_VEC[this.nextDir];
      const isPerp = (v.dx !== 0) !== (DIR_VEC[this.dir].dx !== 0);

      if (isPerp) {
        // Perpendicular turn: need to be close to tile centre on BOTH axes
        if (Math.abs(offX) <= TURN_TOLERANCE && Math.abs(offY) <= TURN_TOLERANCE) {
          if (this._tileWalkable(snapCol + v.dx, snapRow + v.dy)) {
            // Snap exactly to tile centre before turning
            this.x = snapCX - TILE / 2;
            this.y = snapCY - TILE / 2;
            this.dir = this.nextDir;
          }
        }
      } else {
        // Same axis (reverse): always allowed immediately
        this.dir = this.nextDir;
      }
    }

    // ------- Move in current direction -------
    const mv = DIR_VEC[this.dir];

    // Enforce alignment on the perpendicular axis while in a corridor
    // This is what prevents "drift" in a corridor
    if (mv.dx !== 0) {
      // Moving horizontally → snap Y to nearest tile row
      const targetY = snapCY - TILE / 2;
      this.y += (targetY - this.y) * Math.min(1, dt * 30);
    } else {
      // Moving vertically → snap X to nearest tile col
      const targetX = snapCX - TILE / 2;
      this.x += (targetX - this.x) * Math.min(1, dt * 30);
    }

    // Check if the next tile in current direction is walkable
    // Use the snapped centre to determine which tile we're heading into
    const nextCol = snapCol + mv.dx;
    const nextRow = snapRow + mv.dy;
    const headingIntoWall = !this._tileWalkable(nextCol, nextRow);

    // Can we still advance? Stop before the wall boundary.
    if (!headingIntoWall) {
      let nx = this.x + mv.dx * step;
      let ny = this.y + mv.dy * step;

      // Tunnel wrap
      const maxX = COLS * TILE;
      if (nx + TILE / 2 < 0)    nx = maxX - TILE;
      if (nx + TILE / 2 > maxX) nx = -TILE / 2;

      this.x = nx;
      this.y = ny;
      this.moving = true;
    } else {
      // Snap flush against the wall so pac-man doesn't overshoot
      if (mv.dx !== 0) {
        const wallEdge = (mv.dx > 0)
          ? (nextCol * TILE) - TILE          // wall is to the right
          : (nextCol * TILE) + TILE;         // wall is to the left
        if (mv.dx > 0) this.x = Math.min(this.x, wallEdge);
        else           this.x = Math.max(this.x, wallEdge);
      } else {
        const wallEdge = (mv.dy > 0)
          ? (nextRow * TILE) - TILE
          : (nextRow * TILE) + TILE;
        if (mv.dy > 0) this.y = Math.min(this.y, wallEdge);
        else           this.y = Math.max(this.y, wallEdge);
      }
    }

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
