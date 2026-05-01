class Renderer {
  constructor(canvas, maze) {
    this.canvas  = canvas;
    this.ctx     = canvas.getContext('2d');
    this.maze    = maze;
  }

  clear() {
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // ── Maze ────────────────────────────────────────────────────────────────────

  drawMaze(flash = false) {
    const wallColor = flash ? '#FFFFFF' : '#1a1aff';
    this._drawMazeTubStyle(wallColor);
  }

  /**
   * "Tube" rendering: fill the maze area with wall colour, then carve out
   * black corridors with rounded corners — exactly like the arcade original.
   */
  _drawMazeTubStyle(wallColor) {
    const ctx = this.ctx;
    const cr  = 2.5; // corridor rounding radius

    // 1. Fill the entire maze area with wall colour
    ctx.fillStyle = wallColor;
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

    // 2. Fill a black rect for every non-wall tile, using roundRect so
    //    inner corridor junctions get natural rounded corners.
    ctx.fillStyle = '#000000';

    const isOpen = (c, r) => {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
      const t = this.maze.tiles[r][c];
      return t !== T.WALL;
    };

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (!isOpen(col, row)) continue;

        const t = this.maze.tiles[row][col];
        // Ghost house interior shown slightly darker blue instead of black
        const isHouse = (t === T.GHOST_HOUSE || t === T.GHOST_DOOR);

        const x = col * TILE;
        const y = row * TILE;

        const L = isOpen(col - 1, row);
        const R = isOpen(col + 1, row);
        const U = isOpen(col, row - 1);
        const D = isOpen(col, row + 1);

        // Extend slightly into neighbours to avoid gaps
        const x0 = x - (L ? 0 : 0);
        const y0 = y - (U ? 0 : 0);
        const w  = TILE + (L ? 0 : 0) + (R ? 0 : 0);
        const h  = TILE + (U ? 0 : 0) + (D ? 0 : 0);

        // Corner radii: only round corners that are NOT adjacent to another open tile
        const tl = (!L && !U) ? cr : 0;
        const tr = (!R && !U) ? cr : 0;
        const br = (!R && !D) ? cr : 0;
        const bl = (!L && !D) ? cr : 0;

        ctx.fillStyle = isHouse ? '#000010' : '#000000';
        ctx.beginPath();
        ctx.roundRect(x0, y0, w, h, [tl, tr, br, bl]);
        ctx.fill();
      }
    }

    // 3. Ghost door — pink horizontal bar
    ctx.strokeStyle = '#FFB8DE';
    ctx.lineWidth   = 2;
    ctx.lineCap     = 'square';
    ctx.beginPath();
    ctx.moveTo(13 * TILE, 15 * TILE);
    ctx.lineTo(15 * TILE, 15 * TILE);
    ctx.stroke();
  }

  // ── Dots ────────────────────────────────────────────────────────────────────

  drawDots() {
    const ctx = this.ctx;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t  = this.maze.tiles[r][c];
        const cx = c * TILE + TILE / 2;
        const cy = r * TILE + TILE / 2;
        if (t === T.DOT) {
          ctx.fillStyle = '#FFB8AE';
          ctx.beginPath();
          ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (t === T.ENERGIZER) {
          const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 200);
          ctx.fillStyle = '#FFB8AE';
          ctx.beginPath();
          ctx.arc(cx, cy, 3.5 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // ── HUD ─────────────────────────────────────────────────────────────────────

  drawHUD(score, hiScore, lives, level) {
    const ctx = this.ctx;
    const W   = COLS * TILE;
    const yTop = 7;

    // Labels
    ctx.fillStyle = '#FFFFFF';
    ctx.font      = 'bold 6px "Press Start 2P", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('1UP', 20, yTop);
    ctx.textAlign = 'center';
    ctx.fillText('HIGH SCORE', W / 2, yTop);

    // Values
    ctx.fillStyle = '#FFFFFF';
    ctx.font      = 'bold 6px "Press Start 2P", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(score).padStart(6, ' '), 84, yTop + 8);
    ctx.textAlign = 'center';
    ctx.fillText(String(hiScore).padStart(6, ' '), W / 2, yTop + 8);

    // Lives (pac-man icons below maze)
    const hudY = ROWS * TILE + 6;
    for (let i = 0; i < Math.min(lives - 1, 5); i++) {
      const lx = 12 + i * 14;
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.moveTo(lx, hudY);
      ctx.arc(lx, hudY, 5, 0.4, Math.PI * 2 - 0.4);
      ctx.closePath();
      ctx.fill();
    }

    // Level fruit icons (coloured circles)
    const fruitColors = ['#FF0000','#FFB8AE','#00FFFF','#FFB852','#FFB8FF'];
    for (let i = 0; i < Math.min(level, 5); i++) {
      const fx = W - 12 - i * 14;
      ctx.fillStyle = fruitColors[i % fruitColors.length];
      ctx.beginPath();
      ctx.arc(fx, hudY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── Text helpers ─────────────────────────────────────────────────────────────

  drawText(text, x, y, color = '#FFFF00', size = 8) {
    const ctx = this.ctx;
    ctx.fillStyle  = color;
    ctx.font       = `bold ${size}px "Press Start 2P", monospace`;
    ctx.textAlign  = 'center';
    ctx.fillText(text, x, y);
  }

  drawScorePopup(points, x, y) {
    this.ctx.fillStyle  = '#00FFFF';
    this.ctx.font       = 'bold 6px "Press Start 2P", monospace';
    this.ctx.textAlign  = 'center';
    this.ctx.fillText(String(points), x, y);
  }

  // ── Intro screen ─────────────────────────────────────────────────────────────

  drawIntro(phase, frameCount) {
    const ctx = this.ctx;
    const W   = COLS * TILE;
    const H   = this.canvas.height;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // Title
    ctx.fillStyle = '#FFD700';
    ctx.font      = 'bold 14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAC-MAN', W / 2, 32);

    if (phase >= 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font      = 'bold 5px "Press Start 2P", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CHARACTER   /   NICKNAME', 18, 55);

      const ghosts = [
        { name: 'blinky', color: '#FF0000', nick: '"SHADOW"',  label: '-BLINKY' },
        { name: 'pinky',  color: '#FFB8FF', nick: '"SPEEDY"',  label: '-PINKY'  },
        { name: 'inky',   color: '#00FFFF', nick: '"BASHFUL"', label: '-INKY'   },
        { name: 'clyde',  color: '#FFB852', nick: '"POKEY"',   label: '-CLYDE'  },
      ];
      const showCount = Math.floor((frameCount - 60) / 50);
      ghosts.forEach((g, i) => {
        if (i >= showCount) return;
        const gy = 70 + i * 22;
        this._drawMiniGhost(ctx, 26, gy + 4, g.color);
        ctx.fillStyle = g.color;
        ctx.font      = 'bold 5px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(g.label, 38, gy + 8);
        ctx.fillText(g.nick,  90, gy + 8);
      });
    }

    if (phase >= 2) {
      const t      = ((frameCount % 200) / 200);
      const ltr    = t < 0.5; // left to right (ghosts chasing pac)
      const animX  = ltr
        ? W + 20 - t * 2 * (W + 60)
        : -20 + (t - 0.5) * 2 * (W + 60);

      if (ltr) {
        for (let i = 3; i >= 0; i--) {
          const c = ['#FF0000','#FFB8FF','#00FFFF','#FFB852'];
          this._drawMiniGhost(ctx, animX + 20 + i * 18, 178, c[i]);
        }
        this._drawMiniPacman(ctx, animX, 178, DIR.LEFT, 0.25);
      } else {
        for (let i = 3; i >= 0; i--) {
          this._drawMiniGhost(ctx, animX - 20 - i * 18, 178, '#2121DE');
        }
        this._drawMiniPacman(ctx, animX, 178, DIR.RIGHT, 0.2);
      }

      ctx.fillStyle = '#FFD700';
      ctx.font      = 'bold 5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('© 1980 MIDWAY MFG. CO.', W / 2, 202);
    }

    // Blinking "PRESS ENTER"
    if (Math.floor(frameCount / 30) % 2 === 0) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font      = 'bold 7px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PRESS ENTER', W / 2, 228);
    }
  }

  _drawMiniGhost(ctx, cx, cy, color) {
    const r = 6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0);
    ctx.lineTo(cx + r, cy + r * 1.1);
    ctx.quadraticCurveTo(cx + r * 0.6, cy + r * 0.7, cx + r * 0.3, cy + r * 1.1);
    ctx.quadraticCurveTo(cx,           cy + r * 0.7, cx - r * 0.3, cy + r * 1.1);
    ctx.quadraticCurveTo(cx - r * 0.6, cy + r * 0.7, cx - r,       cy + r * 1.1);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 1, 2, 0, Math.PI * 2);
    ctx.arc(cx + 2, cy - 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMiniPacman(ctx, cx, cy, dir, mouth) {
    const r   = 7;
    const rot = [Math.PI, 0, -Math.PI / 2, Math.PI / 2][dir];
    ctx.save();
    ctx.fillStyle = '#FFD700';
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, mouth * Math.PI, Math.PI * 2 - mouth * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawGameOver() {
    const W = COLS * TILE;
    this.drawText('GAME  OVER', W / 2, 20 * TILE, '#FF0000', 9);
  }

  drawReady() {
    const W = COLS * TILE;
    this.drawText('READY!', W / 2, 20 * TILE + 4, '#FFFF00', 8);
  }
}
