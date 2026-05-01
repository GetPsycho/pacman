class Renderer {
  constructor(canvas, maze) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.maze = maze;
    this.flashOn = false;
  }

  clear() {
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawMaze(flash = false) {
    const ctx = this.ctx;
    const wallColor = flash ? '#FFFFFF' : '#1a1aff';
    const doorColor = '#FFB8DE';

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = this.maze.tiles[r][c];
        const x = c * TILE;
        const y = r * TILE;

        if (t === T.WALL) {
          this._drawWallTile(ctx, c, r, wallColor);
        } else if (t === T.GHOST_HOUSE) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(x, y, TILE, TILE);
        } else if (t === T.GHOST_DOOR) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = doorColor;
          ctx.fillRect(x, y + TILE * 0.4, TILE * 2, TILE * 0.2);
        }
      }
    }
  }

  _drawWallTile(ctx, col, row, color) {
    const x = col * TILE;
    const y = row * TILE;
    const r = 2;
    const m = { maze: this.maze, T };

    // Helper: is neighbour a wall?
    const W = (dc, dr) => {
      const t = this.maze.get(col + dc, row + dr);
      return t === T.WALL || t === T.GHOST_HOUSE;
    };

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, TILE - 2, TILE - 2, r);
    ctx.fill();

    // Fill gaps between adjacent walls
    ctx.fillStyle = color;
    if (W(1, 0))  ctx.fillRect(x + TILE / 2, y + 1, TILE / 2 + 1, TILE - 2);
    if (W(-1, 0)) ctx.fillRect(x - 1, y + 1, TILE / 2 + 1, TILE - 2);
    if (W(0, 1))  ctx.fillRect(x + 1, y + TILE / 2, TILE - 2, TILE / 2 + 1);
    if (W(0, -1)) ctx.fillRect(x + 1, y - 1, TILE - 2, TILE / 2 + 1);

    // Corner fills
    if (W(1, 0) && W(0, 1))   ctx.fillRect(x + TILE / 2, y + TILE / 2, TILE / 2 + 1, TILE / 2 + 1);
    if (W(-1, 0) && W(0, 1))  ctx.fillRect(x - 1, y + TILE / 2, TILE / 2 + 1, TILE / 2 + 1);
    if (W(1, 0) && W(0, -1))  ctx.fillRect(x + TILE / 2, y - 1, TILE / 2 + 1, TILE / 2 + 1);
    if (W(-1, 0) && W(0, -1)) ctx.fillRect(x - 1, y - 1, TILE / 2 + 1, TILE / 2 + 1);
  }

  drawDots() {
    const ctx = this.ctx;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = this.maze.tiles[r][c];
        if (t === T.DOT) {
          ctx.fillStyle = '#FFB8AE';
          ctx.beginPath();
          ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (t === T.ENERGIZER) {
          // Pulsing energizer
          const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 200);
          ctx.fillStyle = '#FFB8AE';
          ctx.beginPath();
          ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 3.5 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawHUD(score, hiScore, lives, level) {
    const ctx = this.ctx;
    const y = ROWS * TILE; // HUD below maze

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('1UP', 24, 7);
    ctx.textAlign = 'center';
    ctx.fillText('HIGH SCORE', COLS * TILE / 2, 7);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(score).padStart(6, ' '), 90, 15);
    ctx.textAlign = 'center';
    ctx.fillText(String(hiScore).padStart(6, ' '), COLS * TILE / 2, 15);

    // Lives (pac-man icons)
    for (let i = 0; i < lives; i++) {
      const lx = 12 + i * 14;
      const ly = y + 6;
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, 5, 0.3, Math.PI * 2 - 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Fruit/level indicators (simple circles by level)
    const fruitColors = ['#FF0000','#FFB8AE','#00FFFF','#FFB852','#FFB8FF'];
    for (let i = 0; i < Math.min(level, 5); i++) {
      const fx = COLS * TILE - 12 - i * 14;
      const fy = y + 6;
      ctx.fillStyle = fruitColors[i % fruitColors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawText(text, x, y, color = '#FFFF00', size = 8) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
  }

  drawScorePopup(points, x, y) {
    this.ctx.fillStyle = '#00FFFF';
    this.ctx.font = 'bold 7px "Press Start 2P", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(String(points), x, y);
  }

  // ---- INTRO SCREEN ----
  drawIntro(phase, frameCount) {
    const ctx = this.ctx;
    const W = COLS * TILE;
    const H = (ROWS + 2) * TILE;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // Title
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 12px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAC-MAN', W / 2, 30);

    if (phase >= 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 6px "Press Start 2P", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CHARACTER  /  NICKNAME', 20, 55);

      const ghosts = [
        { name: 'blinky', color: '#FF0000', nick: '"SHADOW"',   label: 'BLINKY' },
        { name: 'pinky',  color: '#FFB8FF', nick: '"SPEEDY"',   label: 'PINKY'  },
        { name: 'inky',   color: '#00FFFF', nick: '"BASHFUL"',  label: 'INKY'   },
        { name: 'clyde',  color: '#FFB852', nick: '"POKEY"',    label: 'CLYDE'  },
      ];

      ghosts.forEach((g, i) => {
        const showIdx = Math.floor((frameCount - 60) / 50);
        if (i > showIdx) return;

        const gy = 70 + i * 22;
        // Mini ghost
        this._drawMiniGhost(ctx, 30, gy, g.color);
        ctx.fillStyle = g.color;
        ctx.font = 'bold 6px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`-${g.label}`, 42, gy + 4);
        ctx.fillText(g.nick, 90, gy + 4);
      });
    }

    if (phase >= 2) {
      // Pac-Man chased by ghosts animation
      const t = (frameCount % 180) / 180;
      const animX = t < 0.5
        ? W + 20 - t * 2 * (W + 40) // ghosts chase pacman left
        : -20 + (t - 0.5) * 2 * (W + 40); // pacman chases ghosts right

      if (t < 0.5) {
        // Ghosts chasing
        for (let i = 3; i >= 0; i--) {
          const ghostX = animX + 20 + i * 18;
          const colors = ['#FF0000','#FFB8FF','#00FFFF','#FFB852'];
          this._drawMiniGhost(ctx, ghostX, 175, colors[i]);
        }
        // Pac-Man fleeing left (mouth mostly open)
        this._drawMiniPacman(ctx, animX, 175, DIR.LEFT, 0.25);
      } else {
        // Frightened ghosts fleeing
        for (let i = 3; i >= 0; i--) {
          const ghostX = animX - 20 - i * 18;
          this._drawMiniGhost(ctx, ghostX, 175, '#2121DE');
        }
        // Pac-Man chasing right
        this._drawMiniPacman(ctx, animX, 175, DIR.RIGHT, 0.2);
      }

      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 6px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('© 1980 MIDWAY MFG. CO.', W / 2, 200);
    }

    // Blinking "PRESS ENTER"
    if (Math.floor(frameCount / 30) % 2 === 0) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 7px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PRESS ENTER', W / 2, 225);
    }
  }

  _drawMiniGhost(ctx, cx, cy, color) {
    const r = 6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy - r + r, r, Math.PI, 0);
    ctx.lineTo(cx + r, cy + r);
    for (let i = 2; i >= 0; i--) {
      ctx.lineTo(cx - r + i * r, cy + r - (i % 2 === 0 ? r * 0.4 : 0));
    }
    ctx.closePath();
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 1, 2, 0, Math.PI * 2);
    ctx.arc(cx + 2, cy - 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMiniPacman(ctx, cx, cy, dir, mouth) {
    const r = 7;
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
    this.drawText('GAME  OVER', W / 2, ROWS * TILE / 2, '#FF0000', 9);
  }

  drawReady() {
    const W = COLS * TILE;
    this.drawText('READY!', W / 2, 20 * TILE + 4, '#FFFF00', 8);
  }
}
