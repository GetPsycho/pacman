const STATE = {
  INTRO:      0,
  READY:      1,
  PLAYING:    2,
  PAUSED:     3,
  DEATH:      4,
  LEVEL_CLEAR:5,
  GAME_OVER:  6,
};

const GHOST_EAT_SCORES = [200, 400, 800, 1600];

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.maze = new Maze();
    this.renderer = new Renderer(canvas, this.maze);
    this.audio = new AudioEngine();

    this.state = STATE.INTRO;
    this.score = 0;
    this.hiScore = 0;
    this.lives = 3;
    this.level = 1;

    this.pacman = new PacMan(this.maze);
    this.ghosts = {
      blinky: new Ghost('blinky', this.maze),
      pinky:  new Ghost('pinky',  this.maze),
      inky:   new Ghost('inky',   this.maze),
      clyde:  new Ghost('clyde',  this.maze),
    };

    this.ghostEatCombo = 0;
    this.modeTimer = 0;
    this.modePhaseIdx = 0;
    this.globalMode = GHOST_MODE.SCATTER;

    this.fruit           = null;
    this.fruitSpawnCount = 0;

    this.stateTimer = 0;
    this.introFrame = 0;
    this.introPhase = 0;
    this.flashTimer = 0;
    this.flashCount = 0;
    this.flashState = false;

    this.scorePopups = []; // {x, y, pts, timer}

    this._bindKeys();
    this._initModeSchedule();
  }

  _initModeSchedule() {
    this.modeSchedule = MODE_SCHEDULE.map(([s, c]) => ({ scatter: s, chase: c }));
    this.modePhaseIdx = 0;
    this.modeTimer = 0;
    this.globalMode = GHOST_MODE.SCATTER;
  }

  _bindKeys() {
    window.addEventListener('keydown', e => {
      if (this.state === STATE.INTRO || this.state === STATE.GAME_OVER) {
        if (e.key === 'Enter' || e.key === ' ') {
          this.audio.init();
          this.audio.resume();
          this.startGame();
          return;
        }
      }
      if (this.state === STATE.PLAYING) {
        switch (e.key) {
          case 'ArrowLeft':  case 'a': this.pacman.setDirection(DIR.LEFT);  break;
          case 'ArrowRight': case 'd': this.pacman.setDirection(DIR.RIGHT); break;
          case 'ArrowUp':    case 'w': this.pacman.setDirection(DIR.UP);    break;
          case 'ArrowDown':  case 's': this.pacman.setDirection(DIR.DOWN);  break;
          case 'p': case 'Escape': this.state = STATE.PAUSED; this.audio.pauseAudio(); break;
        }
      } else if (this.state === STATE.PAUSED) {
        if (e.key === 'p' || e.key === 'Escape') { this.state = STATE.PLAYING; this.audio.resume(); }
      }
    });

    // Touch / swipe support
    let touchX = 0, touchY = 0;
    this.canvas.addEventListener('touchstart', e => {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.pacman.setDirection(dx > 0 ? DIR.RIGHT : DIR.LEFT);
      } else {
        this.pacman.setDirection(dy > 0 ? DIR.DOWN : DIR.UP);
      }
      if (this.state === STATE.INTRO || this.state === STATE.GAME_OVER) {
        this.audio.init(); this.audio.resume(); this.startGame();
      }
      e.preventDefault();
    }, { passive: false });
  }

  startGame() {
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.maze.reset();
    this.fruitSpawnCount = 0;
    this._resetEntities();
    this._initModeSchedule();
    this._enterReady();
  }

  _resetEntities() {
    this.pacman.reset();
    Object.values(this.ghosts).forEach(g => g.reset());
    this.ghostEatCombo = 0;
    this.fruit         = null;
    // fruitSpawnCount is NOT reset here so it persists across deaths within a level
  }

  _enterReady() {
    this.state = STATE.READY;
    this.stateTimer = 2.5;
    this.audio.playReady();
    this.audio.stopSiren();
    this.audio.stopFrightened();
    this.audio.stopWaka();
  }

  _startPlaying() {
    this.state = STATE.PLAYING;
    this.audio.startSiren(this.level);
  }

  update(dt) {
    // Cap dt to avoid spiral of death
    dt = Math.min(dt, 0.05);

    switch (this.state) {
      case STATE.INTRO:       this._updateIntro(dt);      break;
      case STATE.READY:       this._updateReady(dt);      break;
      case STATE.PLAYING:     this._updatePlaying(dt);    break;
      case STATE.DEATH:       this._updateDeath(dt);      break;
      case STATE.LEVEL_CLEAR: this._updateLevelClear(dt); break;
      case STATE.GAME_OVER:   break;
    }

    // Update score popups
    this.scorePopups = this.scorePopups.filter(p => {
      p.timer -= dt;
      p.y -= 15 * dt;
      return p.timer > 0;
    });
  }

  _updateIntro(dt) {
    this.introFrame++;
    if (this.introFrame > 60) this.introPhase = 1;
    if (this.introFrame > 60 + 4 * 50) this.introPhase = 2;
    if (this.introFrame === 10) {
      this.audio.init();
      this.audio.playIntro();
    }
  }

  _updateReady(dt) {
    this.stateTimer -= dt;
    if (this.stateTimer <= 0) this._startPlaying();
  }

  _updatePlaying(dt) {
    // Global ghost mode timer
    this._updateGlobalMode(dt);

    const anyFrightened = Object.values(this.ghosts).some(
      g => g.mode === GHOST_MODE.FRIGHTENED
    );

    // Update Pac-Man
    this.pacman.update(dt, this.level, anyFrightened);

    // Release ghosts
    this._checkGhostRelease();

    // Update ghosts
    const blinky = this.ghosts.blinky;
    Object.values(this.ghosts).forEach(g =>
      g.update(dt, this.pacman, blinky, this.globalMode, this.level)
    );

    // Eat dots
    this._checkDotEat();

    // Ghost collisions
    this._checkGhostCollision();

    // Fruit
    this._checkFruitSpawn();
    if (this.fruit) {
      this.fruit.timer -= dt;
      if (this.fruit.timer <= 0) {
        this.fruit = null;
      } else {
        this._checkFruitEat();
      }
    }

    // Eaten-ghost eyes sound
    const anyEaten = Object.values(this.ghosts).some(g => g.mode === GHOST_MODE.EATEN);
    if (anyEaten) {
      if (!this.audio._eatenRunning) this.audio.startEaten();
    } else {
      this.audio.stopEaten();
    }

    // Level clear
    if (this.maze.dotsEaten >= this.maze.totalDots) {
      this._enterLevelClear();
    }
  }

  _checkFruitSpawn() {
    if (this.fruitSpawnCount >= FRUIT_SPAWN_DOTS.length) return;
    if (this.maze.dotsEaten >= FRUIT_SPAWN_DOTS[this.fruitSpawnCount]) {
      this.fruitSpawnCount++;
      if (!this.fruit) {
        const fd = FRUIT_DATA.find(f => this.level <= f.maxLevel) || FRUIT_DATA[FRUIT_DATA.length - 1];
        this.fruit = {
          x:      FRUIT_TILE.col * TILE,
          y:      FRUIT_TILE.row * TILE,
          points: fd.points,
          color:  fd.color,
          name:   fd.name,
          timer:  FRUIT_DURATION,
        };
      }
    }
  }

  _checkFruitEat() {
    const px = this.pacman.x + TILE / 2;
    const py = this.pacman.y + TILE / 2;
    const fx = this.fruit.x + TILE / 2;
    const fy = this.fruit.y + TILE / 2;
    if (Math.hypot(px - fx, py - fy) < TILE * 1.5) {
      this._addScore(this.fruit.points);
      this.scorePopups.push({ x: fx, y: fy, pts: this.fruit.points, timer: 1.0 });
      this.audio.playEatFruit();
      this.fruit = null;
    }
  }

  _updateGlobalMode(dt) {
    const ghosts = Object.values(this.ghosts);
    const anyFrightened = ghosts.some(g => g.mode === GHOST_MODE.FRIGHTENED);

    // Detect when the last frightened ghost expires → restore siren
    if (this._wasAnyFrightened && !anyFrightened) {
      this.audio.stopFrightened();
      this.audio.startSiren(this.level);
    }
    this._wasAnyFrightened = anyFrightened;

    if (anyFrightened) return; // pause scatter/chase schedule during frightened

    this.modeTimer += dt;
    const phase = this.modeSchedule[this.modePhaseIdx];
    if (!phase) return;

    const duration = this.globalMode === GHOST_MODE.SCATTER ? phase.scatter : phase.chase;
    if (this.modeTimer >= duration) {
      this.modeTimer = 0;
      if (this.globalMode === GHOST_MODE.SCATTER) {
        this.globalMode = GHOST_MODE.CHASE;
      } else {
        this.globalMode = GHOST_MODE.SCATTER;
        this.modePhaseIdx = Math.min(this.modePhaseIdx + 1, this.modeSchedule.length - 1);
      }
      // Notify ghosts of the new global mode (ghost handles its own reversal)
      ghosts.forEach(g => g.setGlobalMode(this.globalMode));
    }
  }

  _checkGhostRelease() {
    Object.values(this.ghosts).forEach(g => {
      if (g.shouldRelease(this.maze.dotsEaten)) {
        g.release(this.globalMode);
      }
    });
  }

  _checkDotEat() {
    const { col, row } = this.pacman.getTile();
    const eaten = this.maze.eat(col, row);
    if (eaten === T.DOT) {
      this._addScore(10);
      this.audio.playWakaTick();
    } else if (eaten === T.ENERGIZER) {
      this._addScore(50);
      this.ghostEatCombo = 0;
      Object.values(this.ghosts).forEach(g => g.frighten(this.level));
      this.audio.stopSiren();
      this.audio.startFrightened();
    }
  }

  _checkGhostCollision() {
    const px = this.pacman.x + TILE / 2;
    const py = this.pacman.y + TILE / 2;

    for (const g of Object.values(this.ghosts)) {
      const gx = g.x + TILE / 2;
      const gy = g.y + TILE / 2;
      const dist = Math.hypot(px - gx, py - gy);

      if (dist < TILE * 1.2) {
        if (g.mode === GHOST_MODE.FRIGHTENED) {
          g.eaten();
          this.ghostEatCombo++;
          const pts = GHOST_EAT_SCORES[Math.min(this.ghostEatCombo - 1, 3)];
          this._addScore(pts);
          this.scorePopups.push({ x: gx, y: gy, pts, timer: 1.0 });
          this.audio.playEatGhost();
        } else if (
          g.mode !== GHOST_MODE.EATEN &&
          g.mode !== GHOST_MODE.HOUSE
        ) {
          this._enterDeath();
          return;
        }
      }
    }
  }

  _addScore(pts) {
    const oldScore = this.score;
    this.score += pts;
    if (this.score > this.hiScore) this.hiScore = this.score;
    // Extra life at 10000
    if (oldScore < 10000 && this.score >= 10000) {
      this.lives++;
      this.audio.playExtraLife();
    }
  }

  _enterDeath() {
    this.state = STATE.DEATH;
    this.stateTimer = 3.0;
    this.fruit = null; // fruit disappears immediately on death
    this.audio.stopWaka();
    this.audio.stopSiren();
    this.audio.stopFrightened();
    // Brief pause, then death animation
    setTimeout(() => {
      this.pacman.startDeath();
      this.audio.playDeath();
    }, 800);
  }

  _updateDeath(dt) {
    this.stateTimer -= dt;
    if (this.pacman.dead) this.pacman.update(dt, this.level, false);

    if (this.stateTimer <= 0 || (this.pacman.dead && this.pacman.deathDone)) {
      this.lives--;
      if (this.lives <= 0) {
        this.state = STATE.GAME_OVER;
        this.audio.stopAll && this.audio.stopAll();
      } else {
        // Don't reset the maze — dots eaten must be preserved across deaths
        this._resetEntities();
        this._initModeSchedule();
        this._enterReady();
      }
    }
  }

  _enterLevelClear() {
    this.state = STATE.LEVEL_CLEAR;
    this.stateTimer = 3.0;
    this.flashCount = 0;
    this.flashTimer = 0;
    this.flashState = false;
    this.audio.stopSiren();
    this.audio.stopFrightened();
    this.audio.stopWaka();
    this.audio.stopEaten();
  }

  _updateLevelClear(dt) {
    this.stateTimer -= dt;
    this.flashTimer += dt;
    if (this.flashTimer > 0.2) {
      this.flashTimer = 0;
      this.flashState = !this.flashState;
      this.flashCount++;
    }
    if (this.stateTimer <= 0) {
      this.level++;
      this.maze.reset();
      this.fruitSpawnCount = 0;
      this._resetEntities();
      this._initModeSchedule();
      this._enterReady();
    }
  }

  draw() {
    const r = this.renderer;
    r.clear();

    if (this.state === STATE.INTRO) {
      r.drawIntro(this.introPhase, this.introFrame);
      return;
    }

    // Push the maze + sprites down by 3 tile rows (24 px) so the top HUD has breathing room
    const MAZE_Y_OFFSET = 3 * TILE;
    r.ctx.save();
    r.ctx.translate(0, MAZE_Y_OFFSET);

    const flash = this.state === STATE.LEVEL_CLEAR && this.flashState;
    r.drawMaze(flash);

    if (!flash) {
      r.drawDots();
    }

    // Draw entities (hide during level clear flash)
    if (this.state !== STATE.LEVEL_CLEAR) {
      if (this.fruit) r.drawFruit(this.fruit);
      Object.values(this.ghosts).forEach(g => g.draw(r.ctx));
      this.pacman.draw(r.ctx);
    }

    // Score popups (in maze-coordinate space)
    this.scorePopups.forEach(p => r.drawScorePopup(p.pts, p.x, p.y));

    // Overlays anchored to maze
    if (this.state === STATE.READY) r.drawReady();
    if (this.state === STATE.GAME_OVER) r.drawGameOver();
    if (this.state === STATE.PAUSED) {
      r.drawText('PAUSED', COLS * TILE / 2, 15 * TILE, '#FFFF00', 8);
    }

    r.ctx.restore();

    // HUD (score top + lives/fruits bottom) drawn in absolute canvas coords
    r.drawHUD(this.score, this.hiScore, this.lives, this.level);
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
