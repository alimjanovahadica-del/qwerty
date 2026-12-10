class StealthGameScene extends Phaser.Scene {
  constructor() {
    super('StealthGameScene');
    this.currentLevel = 1;
    this.levelData = null;
    this.player = null;
    this.enemies = [];
    this.wallGroup = null;
    this.paused = true;
    this.roundOver = false;
    this.timesSpotted = 0;
    this.pointerDownPos = null;
    this.dragVector = { x: 0, y: 0 };
  }

  preload() {
    this.createProceduralTextures();
  }

  createProceduralTextures() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // Floor tile
    g.fillStyle(0x111827, 1);
    g.fillRect(0, 0, 48, 48);
    g.lineStyle(1, 0x1e293b, 0.85);
    g.strokeRect(0, 0, 48, 48);
    g.generateTexture('floor', 48, 48);
    g.clear();

    // Wall tile
    g.fillStyle(0x334155, 1);
    g.fillRect(0, 0, 48, 48);
    g.fillStyle(0x475569, 1);
    g.fillRect(3, 3, 42, 38);
    g.lineStyle(2, 0x0f172a, 1);
    g.strokeRect(0, 0, 48, 48);
    g.generateTexture('wall', 48, 48);
    g.clear();

    // Crate obstacle
    g.fillStyle(0x78350f, 1);
    g.fillRoundedRect(4, 4, 40, 40, 6);
    g.lineStyle(2, 0xb45309, 1);
    g.strokeRoundedRect(6, 6, 36, 36, 5);
    g.lineBetween(8, 8, 40, 40);
    g.generateTexture('crate', 48, 48);
    g.clear();

    // Assassin texture
    g.fillStyle(0xffffff, 1);
    g.fillCircle(24, 24, 15);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(28, 20, 3);
    g.fillCircle(28, 28, 3);
    // Blade
    g.fillStyle(0xe2e8f0, 1);
    g.fillTriangle(36, 26, 47, 29, 36, 32);
    g.generateTexture('assassin', 48, 48);
    g.clear();

    // Enemy Guard texture
    g.fillStyle(0xef4444, 1);
    g.fillCircle(24, 24, 15);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(24, 16, 12, 16);
    // Rifle barrel
    g.fillStyle(0x94a3b8, 1);
    g.fillRect(34, 22, 13, 4);
    g.generateTexture('guard', 48, 48);
    g.clear();

    // Particle spark
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture('spark', 8, 8);
    g.destroy();
  }

  create() {
    window.gameScene = this;

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D
    });

    this.waypointMarker = this.add.circle(0, 0, 10, 0x38bdf8, 0.35).setDepth(6).setVisible(false);
    this.joyBase = this.add.circle(0, 0, 42, 0x38bdf8, 0.16).setScrollFactor(0).setDepth(25).setVisible(false);
    this.joyKnob = this.add.circle(0, 0, 18, 0x38bdf8, 0.45).setScrollFactor(0).setDepth(26).setVisible(false);

    this.setupPointerControls();
    this.loadLevel(1);
    this.setPaused(true);
  }

  setupPointerControls() {
    this.input.on('pointerdown', (pointer) => {
      if (this.paused || this.roundOver) return;
      this.pointerDownPos = { x: pointer.x, y: pointer.y };
      this.dragVector = { x: 0, y: 0 };

      const mode = window.uiManager.state.controlMode;
      if (mode === 'joystick') {
        this.joyBase.setPosition(pointer.x, pointer.y).setVisible(true);
        this.joyKnob.setPosition(pointer.x, pointer.y).setVisible(true);
      }
    });

    this.input.on('pointermove', (pointer) => {
      if (!pointer.isDown || !this.pointerDownPos || this.paused || this.roundOver) return;
      const mode = window.uiManager.state.controlMode;
      if (mode === 'tap') return;

      const dx = pointer.x - this.pointerDownPos.x;
      const dy = pointer.y - this.pointerDownPos.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 14 || mode === 'joystick') {
        const clamped = Math.min(dist, 44);
        const ang = Math.atan2(dy, dx);
        this.joyBase.setPosition(this.pointerDownPos.x, this.pointerDownPos.y).setVisible(true);
        this.joyKnob.setPosition(
          this.pointerDownPos.x + Math.cos(ang) * clamped,
          this.pointerDownPos.y + Math.sin(ang) * clamped
        ).setVisible(true);

        this.dragVector = {
          x: Math.cos(ang) * (clamped / 44),
          y: Math.sin(ang) * (clamped / 44)
        };
      }
    });

    this.input.on('pointerup', (pointer) => {
      this.joyBase.setVisible(false);
      this.joyKnob.setVisible(false);

      if (!this.pointerDownPos || this.paused || this.roundOver) return;
      const moveDist = Math.hypot(pointer.x - this.pointerDownPos.x, pointer.y - this.pointerDownPos.y);
      const mode = window.uiManager.state.controlMode;

      // Tap / Click to move
      if (moveDist <= 14 && mode !== 'joystick' && this.player && this.player.alive) {
        const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const ts = this.levelData.tileSize;
        const startCell = {
          c: Math.floor(this.player.sprite.x / ts),
          r: Math.floor(this.player.sprite.y / ts)
        };
        const endCell = {
          c: Math.floor(worldPoint.x / ts),
          r: Math.floor(worldPoint.y / ts)
        };

        const pathCells = window.Pathfinder.findPath(this.levelData.grid, startCell, endCell);
        if (pathCells.length > 0) {
          const worldPath = pathCells.map((cell) => ({
            x: (cell.c + 0.5) * ts,
            y: (cell.r + 0.5) * ts
          }));
          this.player.setPath(worldPath);
          const last = worldPath[worldPath.length - 1];
          this.waypointMarker.setPosition(last.x, last.y).setVisible(true);
        }
      }

      this.pointerDownPos = null;
      this.dragVector = { x: 0, y: 0 };
    });
  }

  clearLevelObjects() {
    if (this.player) {
      this.player.destroy();
      this.player = null;
    }
    this.enemies.forEach((e) => e.destroy());
    this.enemies = [];
    if (this.mapLayer) {
      this.mapLayer.destroy(true);
      this.mapLayer = null;
    }
    if (this.wallGroup) {
      this.wallGroup.clear(true, true);
    }
  }

  loadLevel(levelNum) {
    this.clearLevelObjects();
    this.currentLevel = levelNum;
    this.roundOver = false;
    this.paused = false;
    this.timesSpotted = 0;
    this.waypointMarker.setVisible(false);

    this.levelData = window.LevelGenerator.getLevelData(levelNum);
    const { cols, rows, tileSize, grid, playerSpawn, enemies } = this.levelData;
    const worldW = cols * tileSize;
    const worldH = rows * tileSize;

    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setBounds(0, 0, worldW, worldH);

    this.mapLayer = this.add.group();
    this.wallGroup = this.physics.add.staticGroup();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) * tileSize;
        const y = (r + 0.5) * tileSize;
        const floor = this.add.image(x, y, 'floor').setDepth(1);
        this.mapLayer.add(floor);

        if (grid[r][c] === 1) {
          const wall = this.wallGroup.create(x, y, 'wall').setDepth(4);
          wall.refreshBody();
        } else if (grid[r][c] === 2) {
          const crate = this.wallGroup.create(x, y, 'crate').setDepth(4);
          crate.refreshBody();
        }
      }
    }

    const skin = window.uiManager.getEquippedSkin();
    this.player = new window.Player(
      this,
      (playerSpawn.c + 0.5) * tileSize,
      (playerSpawn.r + 0.5) * tileSize,
      skin
    );

    this.physics.add.collider(this.player.sprite, this.wallGroup);

    enemies.forEach((cfg) => {
      const enemy = new window.Enemy(this, cfg, tileSize);
      this.physics.add.collider(enemy.sprite, this.wallGroup);
      this.enemies.push(enemy);
    });

    this.cameras.main.startFollow(this.player.sprite, true, 0.12, 0.12);
    window.uiManager.updateHUD(this.currentLevel, this.enemies.length);
  }

  restartLevel() {
    this.loadLevel(this.currentLevel);
  }

  setPaused(flag) {
    this.paused = flag;
    if (flag && this.player && this.player.sprite.body) {
      this.player.sprite.body.setVelocity(0, 0);
    }
    if (flag) {
      this.enemies.forEach((e) => {
        if (e.sprite.body) e.sprite.body.setVelocity(0, 0);
      });
    }
  }

  spawnHitParticles(x, y, color) {
    const emitter = this.add.particles(x, y, 'spark', {
      speed: { min: 70, max: 210 },
      scale: { start: 1.2, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 340,
      tint: color,
      quantity: 16
    });
    this.time.delayedCall(400, () => emitter.destroy());
  }

  fireEnemyShot(enemy, player) {
    if (!player.alive || this.roundOver) return;
    window.soundManager.laser();

    const line = this.add.line(
      0, 0,
      enemy.sprite.x, enemy.sprite.y,
      player.sprite.x, player.sprite.y,
      0xef4444, 0.95
    ).setOrigin(0, 0).setLineWidth(3).setDepth(16);

    this.tweens.add({
      targets: line,
      alpha: 0,
      duration: 180,
      onComplete: () => line.destroy()
    });

    this.spawnHitParticles(player.sprite.x, player.sprite.y, 0xef4444);
    player.die();
    this.roundOver = true;
    window.soundManager.defeat();

    this.time.delayedCall(650, () => {
      window.uiManager.showResult(false, this.currentLevel, 0, 0);
    });
  }

  getKeyboardVector() {
    let x = 0;
    let y = 0;
    if (this.cursors.left.isDown || this.wasd.left.isDown) x -= 1;
    if (this.cursors.right.isDown || this.wasd.right.isDown) x += 1;
    if (this.cursors.up.isDown || this.wasd.up.isDown) y -= 1;
    if (this.cursors.down.isDown || this.wasd.down.isDown) y += 1;
    return { x, y };
  }

  update(time, delta) {
    if (this.paused || !this.player || !this.levelData) return;
    const dt = Math.min(delta / 1000, 0.05);

    const kb = this.getKeyboardVector();
    const inputVec = Math.abs(kb.x) > 0 || Math.abs(kb.y) > 0 ? kb : this.dragVector;

    this.player.update(dt, inputVec);
    if (this.player.waypoints.length === 0) {
      this.waypointMarker.setVisible(false);
    }

    let aliveEnemies = 0;
    let anyChasing = false;

    this.enemies.forEach((enemy) => {
      enemy.update(dt, this.player, this.levelData.grid, this.enemies);
      if (enemy.state !== window.ENEMY_STATES.DEFEATED) {
        aliveEnemies++;
        if (enemy.state === window.ENEMY_STATES.CHASE) anyChasing = true;

        // Check stealth assassination
        if (!this.roundOver && enemy.canBeAssassinatedBy(this.player)) {
          this.player.triggerAttackAnim(enemy.sprite.x, enemy.sprite.y);
          enemy.defeat();
          aliveEnemies--;
          window.soundManager.slash();
          this.spawnHitParticles(enemy.sprite.x, enemy.sprite.y, this.player.skin.color);
          this.cameras.main.shake(90, 0.006);
        }
      }
    });

    if (anyChasing) this.timesSpotted++;
    window.uiManager.updateHUD(this.currentLevel, aliveEnemies);

    if (!this.roundOver && this.player.alive && aliveEnemies === 0) {
      this.roundOver = true;
      window.soundManager.victory();
      const stars = this.timesSpotted === 0 ? 3 : this.timesSpotted < 45 ? 2 : 1;
      const bonusMult = this.player.skin.id === 'gold' ? 1.2 : 1.0;
      const coinsEarned = Math.round((this.levelData.rewardCoins + stars * 15) * bonusMult);

      this.time.delayedCall(500, () => {
        window.uiManager.showResult(true, this.currentLevel, stars, coinsEarned);
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#0a0e17',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: window.innerWidth,
      height: window.innerHeight
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { y: 0 },
        debug: false
      }
    },
    scene: [StealthGameScene]
  };

  new Phaser.Game(config);
});
