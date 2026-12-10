const ENEMY_STATES = {
  IDLE: 'IDLE',
  PATROL: 'PATROL',
  SUSPICIOUS: 'SUSPICIOUS',
  CHASE: 'CHASE',
  SEARCH: 'SEARCH',
  DEFEATED: 'DEFEATED'
};

class Enemy {
  constructor(scene, config, tileSize) {
    this.scene = scene;
    this.tileSize = tileSize;
    this.state = ENEMY_STATES.PATROL;
    this.waypoints = config.waypoints.map((w) => ({
      x: (w.c + 0.5) * tileSize,
      y: (w.r + 0.5) * tileSize
    }));
    this.wpIndex = 0;
    this.speed = config.speed;
    this.visionRange = config.visionRange;
    this.visionAngle = config.visionAngle;
    this.isElite = config.isElite;

    const start = this.waypoints[0];
    this.shadow = scene.add.ellipse(start.x, start.y + 8, 30, 18, 0x000000, 0.42);
    this.sprite = scene.physics.add.sprite(start.x, start.y, 'guard');
    this.sprite.setDepth(9);
    this.sprite.body.setCircle(14, 10, 10);
    if (this.isElite) this.sprite.setTint(0xf97316);

    this.visionGraphics = scene.add.graphics();
    this.visionGraphics.setDepth(5);

    this.alertText = scene.add.text(start.x, start.y - 28, '', {
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#fbbf24',
      stroke: '#000',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(15);

    this.stateTimer = 0;
    this.suspicion = 0;
    this.lastKnownPos = null;
    this.shootCooldown = 0.45;
  }

  setState(newState) {
    if (this.state === newState || this.state === ENEMY_STATES.DEFEATED) return;
    this.state = newState;
    this.stateTimer = 0;

    if (newState === ENEMY_STATES.SUSPICIOUS) {
      this.alertText.setText('?');
      this.alertText.setColor('#fbbf24');
      window.soundManager.suspicious();
    } else if (newState === ENEMY_STATES.CHASE) {
      this.alertText.setText('!');
      this.alertText.setColor('#ef4444');
      window.soundManager.alert();
    } else if (newState === ENEMY_STATES.SEARCH) {
      this.alertText.setText('?');
      this.alertText.setColor('#38bdf8');
    } else {
      this.alertText.setText('');
    }
  }

  hasLineOfSight(tx, ty, levelGrid) {
    const x0 = this.sprite.x;
    const y0 = this.sprite.y;
    const dist = Math.hypot(tx - x0, ty - y0);
    const steps = Math.ceil(dist / 12);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (tx - x0) * t;
      const sy = y0 + (ty - y0) * t;
      const c = Math.floor(sx / this.tileSize);
      const r = Math.floor(sy / this.tileSize);
      if (levelGrid[r] && levelGrid[r][c] !== 0) {
        return false;
      }
    }
    return true;
  }

  canSeePlayer(player, levelGrid) {
    if (!player || !player.alive) return false;
    const dx = player.sprite.x - this.sprite.x;
    const dy = player.sprite.y - this.sprite.y;
    const dist = Math.hypot(dx, dy);
    const effectiveRange = this.visionRange * player.stealthFactor;
    if (dist > effectiveRange) return false;

    const angleToPlayer = Math.atan2(dy, dx);
    const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - this.sprite.rotation));
    if (diff > this.visionAngle * 0.5) return false;

    return this.hasLineOfSight(player.sprite.x, player.sprite.y, levelGrid);
  }

  canBeAssassinatedBy(player) {
    if (this.state === ENEMY_STATES.DEFEATED || !player.alive) return false;
    const dx = player.sprite.x - this.sprite.x;
    const dy = player.sprite.y - this.sprite.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 42) return false;

    // If not actively chasing, or player strikes from outside forward cone
    if (this.state !== ENEMY_STATES.CHASE) return true;
    const angleToPlayer = Math.atan2(dy, dx);
    const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - this.sprite.rotation));
    return diff > Math.PI * 0.45;
  }

  alertNearby(enemies, pos) {
    enemies.forEach((other) => {
      if (other !== this && other.state !== ENEMY_STATES.DEFEATED) {
        const d = Math.hypot(other.sprite.x - this.sprite.x, other.sprite.y - this.sprite.y);
        if (d < 220 && other.state !== ENEMY_STATES.CHASE) {
          other.lastKnownPos = { x: pos.x, y: pos.y };
          other.setState(ENEMY_STATES.SEARCH);
        }
      }
    });
  }

  update(dt, player, levelGrid, allEnemies) {
    if (this.state === ENEMY_STATES.DEFEATED) return;

    this.stateTimer += dt;
    const seesPlayer = this.canSeePlayer(player, levelGrid);

    if (seesPlayer) {
      this.lastKnownPos = { x: player.sprite.x, y: player.sprite.y };
      if (this.state === ENEMY_STATES.CHASE) {
        this.shootCooldown -= dt;
        if (this.shootCooldown <= 0) {
          this.shootCooldown = 0.65;
          this.scene.fireEnemyShot(this, player);
        }
      } else {
        this.suspicion += dt * (this.isElite ? 3.2 : 2.3);
        if (this.state !== ENEMY_STATES.SUSPICIOUS) {
          this.setState(ENEMY_STATES.SUSPICIOUS);
        }
        if (this.suspicion >= 0.55) {
          this.setState(ENEMY_STATES.CHASE);
          this.shootCooldown = 0.25;
          this.alertNearby(allEnemies, this.lastKnownPos);
        }
      }
    } else {
      this.suspicion = Math.max(0, this.suspicion - dt * 0.8);
    }

    let vx = 0;
    let vy = 0;

    if (this.state === ENEMY_STATES.IDLE) {
      this.sprite.rotation += Math.sin(this.stateTimer * 2.5) * dt * 0.9;
      if (this.stateTimer > 1.3) {
        this.setState(ENEMY_STATES.PATROL);
      }
    } else if (this.state === ENEMY_STATES.PATROL) {
      const target = this.waypoints[this.wpIndex];
      const dx = target.x - this.sprite.x;
      const dy = target.y - this.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
        this.setState(ENEMY_STATES.IDLE);
      } else {
        vx = (dx / dist) * this.speed;
        vy = (dy / dist) * this.speed;
      }
    } else if (this.state === ENEMY_STATES.SUSPICIOUS) {
      if (this.lastKnownPos) {
        const angle = Phaser.Math.Angle.Between(
          this.sprite.x, this.sprite.y,
          this.lastKnownPos.x, this.lastKnownPos.y
        );
        this.sprite.rotation = Phaser.Math.Angle.RotateTo(this.sprite.rotation, angle, dt * 6);
      }
      if (!seesPlayer && this.stateTimer > 1.6) {
        this.setState(ENEMY_STATES.PATROL);
      }
    } else if (this.state === ENEMY_STATES.CHASE) {
      if (this.lastKnownPos) {
        const dx = this.lastKnownPos.x - this.sprite.x;
        const dy = this.lastKnownPos.y - this.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 36) {
          vx = (dx / dist) * (this.speed * 1.48);
          vy = (dy / dist) * (this.speed * 1.48);
        }
      }
      if (!seesPlayer && this.stateTimer > 2.2) {
        this.setState(ENEMY_STATES.SEARCH);
      }
    } else if (this.state === ENEMY_STATES.SEARCH) {
      if (this.lastKnownPos) {
        const dx = this.lastKnownPos.x - this.sprite.x;
        const dy = this.lastKnownPos.y - this.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          vx = (dx / dist) * (this.speed * 1.15);
          vy = (dy / dist) * (this.speed * 1.15);
        } else {
          this.sprite.rotation += dt * 3.5;
        }
      }
      if (this.stateTimer > 3.5) {
        this.lastKnownPos = null;
        this.setState(ENEMY_STATES.PATROL);
      }
    }

    this.sprite.body.setVelocity(vx, vy);
    if (Math.hypot(vx, vy) > 8) {
      const targetAngle = Math.atan2(vy, vx);
      this.sprite.rotation = Phaser.Math.Angle.RotateTo(this.sprite.rotation, targetAngle, dt * 10);
    }

    this.shadow.setPosition(this.sprite.x, this.sprite.y + 8);
    this.alertText.setPosition(this.sprite.x, this.sprite.y - 28);
    this.drawVisionCone(levelGrid);
  }

  drawVisionCone(levelGrid) {
    this.visionGraphics.clear();
    if (this.state === ENEMY_STATES.DEFEATED) return;

    let color = 0x38bdf8;
    let alpha = 0.2;
    if (this.state === ENEMY_STATES.SUSPICIOUS || this.state === ENEMY_STATES.SEARCH) {
      color = 0xfbbf24;
      alpha = 0.28;
    } else if (this.state === ENEMY_STATES.CHASE) {
      color = 0xef4444;
      alpha = 0.34;
    }

    const rays = 24;
    const startAngle = this.sprite.rotation - this.visionAngle * 0.5;
    const stepAngle = this.visionAngle / rays;
    const points = [{ x: this.sprite.x, y: this.sprite.y }];

    for (let i = 0; i <= rays; i++) {
      const ang = startAngle + stepAngle * i;
      let hitDist = this.visionRange;
      for (let d = 14; d <= this.visionRange; d += 12) {
        const px = this.sprite.x + Math.cos(ang) * d;
        const py = this.sprite.y + Math.sin(ang) * d;
        const c = Math.floor(px / this.tileSize);
        const r = Math.floor(py / this.tileSize);
        if (levelGrid[r] && levelGrid[r][c] !== 0) {
          hitDist = d;
          break;
        }
      }
      points.push({
        x: this.sprite.x + Math.cos(ang) * hitDist,
        y: this.sprite.y + Math.sin(ang) * hitDist
      });
    }

    this.visionGraphics.fillStyle(color, alpha);
    this.visionGraphics.beginPath();
    this.visionGraphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.visionGraphics.lineTo(points[i].x, points[i].y);
    }
    this.visionGraphics.closePath();
    this.visionGraphics.fillPath();
  }

  defeat() {
    if (this.state === ENEMY_STATES.DEFEATED) return;
    this.state = ENEMY_STATES.DEFEATED;
    this.sprite.body.setVelocity(0, 0);
    this.sprite.body.enable = false;
    this.visionGraphics.clear();
    this.alertText.setText('');
    this.sprite.setTint(0x475569);

    this.scene.tweens.add({
      targets: this.sprite,
      scale: 0.72,
      alpha: 0.45,
      angle: this.sprite.angle + 110,
      duration: 280
    });
  }

  destroy() {
    this.shadow.destroy();
    this.sprite.destroy();
    this.visionGraphics.destroy();
    this.alertText.destroy();
  }
}

window.ENEMY_STATES = ENEMY_STATES;
window.Enemy = Enemy;
