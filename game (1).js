class UIManager {
  constructor() {
    this.STORAGE_KEY = 'shadow_stalker_save_v1';
    this.state = this.loadState();
    this.activeSector = 0;
    this.bindEvents();
    this.refreshMenuStats();
  }

  loadState() {
    const defaults = {
      unlockedLevel: 1,
      coins: 100,
      stars: {},
      unlockedSkins: ['phantom'],
      equippedSkin: 'phantom',
      lastDailyDate: '',
      sfx: true,
      music: true,
      volume: 0.7,
      controlMode: 'auto'
    };
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }

  saveState() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn('Save failed:', e);
    }
  }

  getEquippedSkin() {
    return window.ASSASSIN_SKINS.find((s) => s.id === this.state.equippedSkin) || window.ASSASSIN_SKINS[0];
  }

  showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  bindEvents() {
    document.getElementById('btn-play').addEventListener('click', () => {
      window.soundManager.click();
      this.startMission(this.state.unlockedLevel);
    });

    document.getElementById('btn-levels').addEventListener('click', () => {
      window.soundManager.click();
      this.renderLevelSelect();
      this.openModal('levels-modal');
    });

    document.getElementById('btn-skins').addEventListener('click', () => {
      window.soundManager.click();
      this.renderSkins();
      this.openModal('skins-modal');
    });

    document.getElementById('btn-daily').addEventListener('click', () => {
      window.soundManager.click();
      const today = new Date().toISOString().slice(0, 10);
      if (this.state.lastDailyDate === today) {
        this.showToast('Daily supply drop already claimed today!');
      } else {
        this.state.lastDailyDate = today;
        this.state.coins += 120;
        this.saveState();
        this.refreshMenuStats();
        window.soundManager.victory();
        this.showToast('Claimed +120 🪙 Daily Supply Drop!');
      }
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      window.soundManager.click();
      document.getElementById('toggle-sfx').checked = this.state.sfx;
      document.getElementById('toggle-music').checked = this.state.music;
      document.getElementById('volume-slider').value = this.state.volume;
      document.getElementById('control-mode').value = this.state.controlMode;
      this.openModal('settings-modal');
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.soundManager.click();
        this.closeModal(btn.getAttribute('data-close'));
      });
    });

    document.getElementById('toggle-sfx').addEventListener('change', (e) => {
      this.state.sfx = e.target.checked;
      window.soundManager.sfxEnabled = this.state.sfx;
      this.saveState();
    });

    document.getElementById('toggle-music').addEventListener('change', (e) => {
      this.state.music = e.target.checked;
      window.soundManager.musicEnabled = this.state.music;
      if (this.state.music) window.soundManager.startMusic();
      else window.soundManager.stopMusic();
      this.saveState();
    });

    document.getElementById('volume-slider').addEventListener('input', (e) => {
      this.state.volume = parseFloat(e.target.value);
      window.soundManager.volume = this.state.volume;
      this.saveState();
    });

    document.getElementById('control-mode').addEventListener('change', (e) => {
      this.state.controlMode = e.target.value;
      this.saveState();
    });

    document.getElementById('btn-reset-save').addEventListener('click', () => {
      localStorage.removeItem(this.STORAGE_KEY);
      this.state = this.loadState();
      this.refreshMenuStats();
      this.closeModal('settings-modal');
      this.showToast('Progress reset.');
    });

    // HUD & Modals
    document.getElementById('btn-hud-pause').addEventListener('click', () => {
      window.soundManager.click();
      if (window.gameScene) window.gameScene.setPaused(true);
      this.openModal('pause-modal');
    });

    document.getElementById('btn-hud-restart').addEventListener('click', () => {
      window.soundManager.click();
      if (window.gameScene) window.gameScene.restartLevel();
    });

    document.getElementById('btn-resume').addEventListener('click', () => {
      window.soundManager.click();
      this.closeModal('pause-modal');
      if (window.gameScene) window.gameScene.setPaused(false);
    });

    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      window.soundManager.click();
      this.closeModal('pause-modal');
      if (window.gameScene) window.gameScene.restartLevel();
    });

    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      window.soundManager.click();
      this.returnToMainMenu();
    });

    document.getElementById('btn-next-level').addEventListener('click', () => {
      window.soundManager.click();
      this.closeModal('result-modal');
      const next = Math.min(50, (window.gameScene?.currentLevel || 1) + 1);
      this.startMission(next);
    });

    document.getElementById('btn-retry-level').addEventListener('click', () => {
      window.soundManager.click();
      this.closeModal('result-modal');
      if (window.gameScene) window.gameScene.restartLevel();
    });

    document.getElementById('btn-result-menu').addEventListener('click', () => {
      window.soundManager.click();
      this.returnToMainMenu();
    });

    // Apply loaded audio preferences
    window.soundManager.sfxEnabled = this.state.sfx;
    window.soundManager.musicEnabled = this.state.music;
    window.soundManager.volume = this.state.volume;
  }

  openModal(id) {
    document.getElementById(id).classList.add('active');
  }

  closeModal(id) {
    document.getElementById(id).classList.remove('active');
  }

  refreshMenuStats() {
    const totalStars = Object.values(this.state.stars).reduce((a, b) => a + b, 0);
    document.getElementById('menu-coins').textContent = this.state.coins;
    document.getElementById('menu-stars').textContent = `${totalStars} / 150`;
    document.getElementById('menu-unlocked').textContent = this.state.unlockedLevel;
    document.getElementById('btn-play-lvl').textContent = this.state.unlockedLevel;
  }

  renderLevelSelect() {
    const tabsEl = document.getElementById('sector-tabs');
    const gridEl = document.getElementById('levels-grid');
    tabsEl.innerHTML = '';
    gridEl.innerHTML = '';

    for (let s = 0; s < 5; s++) {
      const tab = document.createElement('button');
      tab.className = 'sector-tab' + (s === this.activeSector ? ' active' : '');
      tab.textContent = `Sector ${s + 1} (${s * 10 + 1}-${(s + 1) * 10})`;
      tab.onclick = () => {
        this.activeSector = s;
        this.renderLevelSelect();
      };
      tabsEl.appendChild(tab);
    }

    const start = this.activeSector * 10 + 1;
    for (let lvl = start; lvl < start + 10; lvl++) {
      const unlocked = lvl <= this.state.unlockedLevel;
      const stars = this.state.stars[lvl] || 0;
      const tile = document.createElement('div');
      tile.className = 'level-tile' + (!unlocked ? ' locked' : '') + (lvl === this.state.unlockedLevel ? ' current' : '');
      tile.innerHTML = `
        <div class="level-num">${unlocked ? lvl : '🔒'}</div>
        <div class="level-stars">${unlocked ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : 'LOCKED'}</div>
      `;
      if (unlocked) {
        tile.onclick = () => {
          window.soundManager.click();
          this.closeModal('levels-modal');
          this.startMission(lvl);
        };
      }
      gridEl.appendChild(tile);
    }
  }

  renderSkins() {
    document.getElementById('skins-coins').textContent = this.state.coins;
    const grid = document.getElementById('skins-grid');
    grid.innerHTML = '';

    window.ASSASSIN_SKINS.forEach((skin) => {
      const owned = this.state.unlockedSkins.includes(skin.id);
      const equipped = this.state.equippedSkin === skin.id;

      const card = document.createElement('div');
      card.className = 'skin-card' + (equipped ? ' equipped' : '');
      card.innerHTML = `
        <div class="skin-swatch" style="background:${skin.hex}"></div>
        <div class="skin-name">${skin.name}</div>
        <div class="skin-perk">${skin.perk}</div>
        <button class="btn ${equipped ? 'btn-secondary' : 'btn-primary'}" style="width:100%;padding:8px;">
          ${equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY (${skin.cost} 🪙)`}
        </button>
      `;

      card.querySelector('button').onclick = () => {
        window.soundManager.click();
        if (equipped) return;
        if (owned) {
          this.state.equippedSkin = skin.id;
          this.saveState();
          this.renderSkins();
        } else if (this.state.coins >= skin.cost) {
          this.state.coins -= skin.cost;
          this.state.unlockedSkins.push(skin.id);
          this.state.equippedSkin = skin.id;
          this.saveState();
          this.refreshMenuStats();
          this.renderSkins();
          this.showToast(`Unlocked ${skin.name}!`);
        } else {
          this.showToast('Not enough coins!');
        }
      };

      grid.appendChild(card);
    });
  }

  startMission(levelNum) {
    document.getElementById('main-menu').classList.remove('active');
    document.getElementById('hud').classList.remove('hidden');
    window.soundManager.startMusic();
    if (window.gameScene) {
      window.gameScene.loadLevel(levelNum);
    }
  }

  returnToMainMenu() {
    ['pause-modal', 'result-modal', 'levels-modal', 'skins-modal', 'settings-modal'].forEach((id) =>
      this.closeModal(id)
    );
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('main-menu').classList.add('active');
    window.soundManager.stopMusic();
    this.refreshMenuStats();
    if (window.gameScene) window.gameScene.setPaused(true);
  }

  updateHUD(levelNum, remainingEnemies) {
    document.getElementById('hud-level').textContent = levelNum;
    document.getElementById('hud-enemies').textContent = remainingEnemies;
    document.getElementById('hud-coins').textContent = this.state.coins;
  }

  showResult(won, levelNum, starsEarned, coinsEarned) {
    const badge = document.getElementById('result-badge');
    const title = document.getElementById('result-title');
    const starsEl = document.getElementById('result-stars');
    const desc = document.getElementById('result-desc');
    const coinsEl = document.getElementById('result-coins');
    const nextBtn = document.getElementById('btn-next-level');

    if (won) {
      badge.textContent = 'MISSION ACCOMPLISHED';
      badge.classList.remove('danger');
      title.textContent = 'VICTORY';
      starsEl.textContent = '⭐'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned);
      desc.textContent = `Sector cleared! Mission ${levelNum} completed.`;
      coinsEl.textContent = coinsEarned;
      nextBtn.style.display = levelNum < 50 ? 'block' : 'none';

      this.state.coins += coinsEarned;
      this.state.stars[levelNum] = Math.max(this.state.stars[levelNum] || 0, starsEarned);
      if (levelNum >= this.state.unlockedLevel && levelNum < 50) {
        this.state.unlockedLevel = levelNum + 1;
      }
      this.saveState();
    } else {
      badge.textContent = 'OPERATIVE COMPROMISED';
      badge.classList.add('danger');
      title.textContent = 'DETECTED & ELIMINATED';
      starsEl.textContent = '☆☆☆';
      desc.textContent = 'Stay behind cover and strike enemies from their blind spot.';
      coinsEl.textContent = '0';
      nextBtn.style.display = 'none';
    }

    this.openModal('result-modal');
  }
}

window.uiManager = new UIManager();
