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
   * Outline rendering (arcade style):
   *   - background everywhere is black (corridors fill the whole tile)
   *   - walls are drawn as thin blue lines on every edge between a WALL tile
   *     and a non-WALL tile (corridor); inner edges between two WALL tiles
   *     get nothing (interior of a wall block is black)
   *
   * This makes corridors visually full-tile-wide (8 px) instead of the
   * previous 6-px carved area, so sprites pass cleanly without overlapping
   * solid wall blocks.
   */
  _drawMazeTubStyle(wallColor) {
    const ctx = this.ctx;
    const r   = 3; // corner-arc radius in pixels

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

    // GHOST_HOUSE and GHOST_DOOR are treated as solid so wall tiles adjacent
    // to them don't generate inner outlines, which would cause double-lines.
    const isWall = (c, row) => {
      if (row < 0 || row >= ROWS || c < 0 || c >= COLS) return false;
      const t = this.maze.tiles[row][c];
      return t === T.WALL || t === T.GHOST_HOUSE || t === T.GHOST_DOOR;
    };

    ctx.strokeStyle = wallColor;
    ctx.lineWidth   = 1;
    ctx.lineCap     = 'butt';
    ctx.beginPath();

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (!isWall(col, row)) continue;

        const x  = col * TILE;
        const y  = row * TILE;
        const eT = !isWall(col,     row - 1);
        const eB = !isWall(col,     row + 1);
        const eL = !isWall(col - 1, row    );
        const eR = !isWall(col + 1, row    );

        // Straight edges — truncated by r where a corner arc will fill the gap
        if (eT) {
          const x0 = x + (eL ? r : 0), x1 = x + TILE - (eR ? r : 0);
          if (x0 < x1) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
        }
        if (eB) {
          const x0 = x + (eL ? r : 0), x1 = x + TILE - (eR ? r : 0);
          if (x0 < x1) { ctx.moveTo(x0, y + TILE); ctx.lineTo(x1, y + TILE); }
        }
        if (eL) {
          const y0 = y + (eT ? r : 0), y1 = y + TILE - (eB ? r : 0);
          if (y0 < y1) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
        }
        if (eR) {
          const y0 = y + (eT ? r : 0), y1 = y + TILE - (eB ? r : 0);
          if (y0 < y1) { ctx.moveTo(x + TILE, y0); ctx.lineTo(x + TILE, y1); }
        }

        // Corner arcs — quarter-circles connecting two perpendicular exposed edges
        // Top-Left  : center (x+r, y+r),         270°→180° counter-clockwise
        if (eT && eL) {
          ctx.moveTo(x + r, y);
          ctx.arc(x + r, y + r, r, 3 * Math.PI / 2, Math.PI, true);
        }
        // Top-Right : center (x+TILE-r, y+r),     270°→360° clockwise
        if (eT && eR) {
          ctx.moveTo(x + TILE - r, y);
          ctx.arc(x + TILE - r, y + r, r, 3 * Math.PI / 2, 2 * Math.PI, false);
        }
        // Bottom-Left : center (x+r, y+TILE-r),   90°→180° clockwise
        if (eB && eL) {
          ctx.moveTo(x + r, y + TILE);
          ctx.arc(x + r, y + TILE - r, r, Math.PI / 2, Math.PI, false);
        }
        // Bottom-Right: center (x+TILE-r, y+TILE-r), 90°→0° counter-clockwise
        if (eB && eR) {
          ctx.moveTo(x + TILE - r, y + TILE);
          ctx.arc(x + TILE - r, y + TILE - r, r, Math.PI / 2, 0, true);
        }
      }
    }
    ctx.stroke();

    // Ghost house bottom wall — row 15 tiles are no longer "exposed" on their
    // top (GHOST_HOUSE is now solid in isWall), so we draw this edge explicitly.
    ctx.strokeStyle = wallColor;
    ctx.lineWidth   = 1;
    ctx.lineCap     = 'butt';
    ctx.beginPath();
    ctx.moveTo(10 * TILE, 15 * TILE);
    ctx.lineTo(18 * TILE, 15 * TILE);
    ctx.stroke();

    // Ghost door
    ctx.strokeStyle = '#FFB8DE';
    ctx.lineWidth   = 2;
    ctx.lineCap     = 'square';
    ctx.beginPath();
    ctx.moveTo(13 * TILE, 11 * TILE + TILE / 2);
    ctx.lineTo(15 * TILE, 11 * TILE + TILE / 2);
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

    // Lives (pac-man icons below maze) — maze is shifted down by 2 rows, lives go below it
    const hudY = (ROWS + 2) * TILE + 6;
    for (let i = 0; i < Math.min(lives - 1, 5); i++) {
      const lx = 12 + i * 14;
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.moveTo(lx, hudY);
      ctx.arc(lx, hudY, 5, 0.4, Math.PI * 2 - 0.4);
      ctx.closePath();
      ctx.fill();
    }

    // Level fruit icons — drawn as actual fruit shapes, most recent on the right
    for (let i = 0; i < Math.min(level, 5); i++) {
      const lvl = level - i;
      const fd  = FRUIT_DATA.find(f => lvl <= f.maxLevel) || FRUIT_DATA[FRUIT_DATA.length - 1];
      const fx  = W - 12 - i * 14;
      this._drawFruitShape(ctx, fx, hudY, 5, fd.color);
    }
  }

  // ── Fruit bonus ──────────────────────────────────────────────────────────────

  // Shared shape used both for the in-game fruit and for HUD icons.
  _drawFruitShape(ctx, cx, cy, r, color) {
    ctx.save();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#5D8A0A';
    ctx.lineWidth   = Math.max(1, r * 0.18);
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.4, cy - r - r * 0.3, cx + r * 0.2, cy - r - r * 0.6);
    ctx.stroke();

    ctx.restore();
  }

  drawFruit(fruit) {
    const pulse = 0.85 + 0.15 * Math.sin(Date.now() / 150);
    this._drawFruitShape(
      this.ctx,
      fruit.x + TILE / 2,
      fruit.y + TILE / 2,
      TILE * 0.65 * pulse,
      fruit.color
    );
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
