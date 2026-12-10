const ASSASSIN_SKINS = [
  { id: 'phantom', name: 'Shadow Rookie', color: 0x38bdf8, hex: '#38bdf8', cost: 0, speedMult: 1.0, stealthMult: 1.0, perk: 'Balanced Operative' },
  { id: 'viper', name: 'Crimson Viper', color: 0xf43f5e, hex: '#f43f5e', cost: 150, speedMult: 1.12, stealthMult: 1.0, perk: '+12% Movement Speed' },
  { id: 'ghost', name: 'Zero Specter', color: 0xa855f7, hex: '#a855f7', cost: 320, speedMult: 1.05, stealthMult: 0.85, perk: '-15% Enemy Detection' },
  { id: 'gold', name: 'Gilded Ronin', color: 0xfbbf24, hex: '#fbbf24', cost: 550, speedMult: 1.15, stealthMult: 0.9, perk: '+15% Speed & +20% Coins' },
  { id: 'cyber', name: 'Apex Cyber-Ninja', color: 0x10b981, hex: '#10b981', cost: 850, speedMult: 1.22, stealthMult: 0.8, perk: 'Elite Speed & Stealth' }
];

class Player {
  constructor(scene, x, y, skinData) {
    this.scene = scene;
    this.skin = skinData || ASSASSIN_SKINS[0];
    this.baseSpeed = 235 * this.skin.speedMult;
    this.stealthFactor = this.skin.stealthMult;
    this.alive = true;
    this.stepTimer = 0;
    this.waypoints = [];
    this.attackCooldown = 0;

    this.shadow = scene.add.ellipse(x, y + 8, 30, 18, 0x000000, 0.42);
    this.sprite = scene.physics.add.sprite(x, y, 'assassin');
    this.sprite.setTint(this.skin.color);
    this.sprite.setDepth(10);
    this.sprite.body.setCircle(14, 10, 10);
    this.sprite.setCollideWorldBounds(true);

    this.slashRing = scene.add.circle(x, y, 24, this.skin.color, 0.0);
    this.slashRing.setStrokeStyle(3, this.skin.color, 0);
    this.slashRing.setDepth(11);
  }

  setPath(worldPoints) {
    this.waypoints = worldPoints;
  }

  clearPath() {
    this.waypoints = [];
  }

  triggerAttackAnim(targetX, targetY) {
    this.attackCooldown = 0.22;
    const angle = Phaser.Math.Angle.Between(this.sprite.x, this.sprite.y, targetX, targetY);
    this.sprite.rotation = angle;

    this.slashRing.setPosition(targetX, targetY);
    this.slashRing.setScale(0.4);
    this.slashRing.setStrokeStyle(4, this.skin.color, 0.95);

    this.scene.tweens.add({
      targets: this.slashRing,
      scale: 1.45,
      alpha: 0,
      duration: 240,
      onComplete: () => {
        this.slashRing.setAlpha(1);
        this.slashRing.setStrokeStyle(3, this.skin.color, 0);
      }
    });
  }

  update(dt, inputVector) {
    if (!this.alive) return;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    let vx = 0;
    let vy = 0;

    if (inputVector && (Math.abs(inputVector.x) > 0.08 || Math.abs(inputVector.y) > 0.08)) {
      this.waypoints = [];
      const len = Math.hypot(inputVector.x, inputVector.y);
      const norm = len > 1 ? 1 / len : 1;
      vx = inputVector.x * norm * this.baseSpeed;
      vy = inputVector.y * norm * this.baseSpeed;
    } else if (this.waypoints.length > 0) {
      const next = this.waypoints[0];
      const dx = next.x - this.sprite.x;
      const dy = next.y - this.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 8) {
        this.waypoints.shift();
      } else {
        vx = (dx / dist) * this.baseSpeed;
        vy = (dy / dist) * this.baseSpeed;
      }
    }

    this.sprite.body.setVelocity(vx, vy);

    const speed = Math.hypot(vx, vy);
    if (speed > 10) {
      const targetAngle = Math.atan2(vy, vx);
      this.sprite.rotation = Phaser.Math.Angle.RotateTo(this.sprite.rotation, targetAngle, dt * 16);
      const bob = 1 + Math.sin(this.scene.time.now * 0.02) * 0.06;
      this.sprite.setScale(bob, 2 - bob);

      this.stepTimer += dt;
      if (this.stepTimer > 0.24) {
        this.stepTimer = 0;
        window.soundManager.step();
      }
    } else {
      const idle = 1 + Math.sin(this.scene.time.now * 0.005) * 0.03;
      this.sprite.setScale(idle, idle);
    }

    this.shadow.setPosition(this.sprite.x, this.sprite.y + 8);
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.sprite.body.setVelocity(0, 0);
    this.sprite.setTint(0x64748b);
    this.scene.tweens.add({
      targets: this.sprite,
      scale: 0.7,
      alpha: 0.55,
      angle: this.sprite.angle + 90,
      duration: 320
    });
  }

  destroy() {
    this.shadow.destroy();
    this.sprite.destroy();
    this.slashRing.destroy();
  }
}

window.ASSASSIN_SKINS = ASSASSIN_SKINS;
window.Player = Player;
