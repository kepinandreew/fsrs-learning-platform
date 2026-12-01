(function () {
  const svgCache = new Map();

  function loadSvgImage(key, markup) {
    if (svgCache.has(key)) return svgCache.get(key);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    svgCache.set(key, img);
    return img;
  }

  class BattleArenaScene extends Phaser.Scene {
    constructor() {
      super({ key: 'BattleArenaScene' });
      this.ready = false;
      this.battleState = {
        speciesId: 'fire',
        stage: 1,
        petName: 'Ignimon',
        enemyIdx: 0,
        enemyName: 'Slime Hutan',
        petHp: 4,
        petMaxHp: 4,
        enemyHp: 100,
        enemyMaxHp: 100,
      };
    }

    create() {
      this.bgG = this.add.graphics();
      this.hudG = this.add.graphics().setDepth(15);
      this.hudLabels = this.add.container(0, 0).setDepth(16);
      this.petWrap = this.add.container(0, 0).setDepth(10);
      this.enemyWrap = this.add.container(0, 0).setDepth(10);
      this.ready = true;

      this.refreshScene();
      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshScene();
      });

      if (window.onBattleArenaReady) window.onBattleArenaReady(this);
    }

    setBattleState(partial) {
      this.battleState = { ...this.battleState, ...partial };
      if (this.ready) this.refreshScene();
    }

    mountSprite(container, texKey, svgMarkup, displaySize) {
      const place = () => {
        if (!this.scene || !container.scene) return;
        const spr = this.add.image(0, 0, texKey);
        spr.setDisplaySize(displaySize, displaySize);
        container.add(spr);
      };
      if (this.textures.exists(texKey)) {
        place();
        return;
      }
      const img = loadSvgImage(texKey, svgMarkup);
      const done = () => {
        if (!this.scene || !this.textures) return;
        if (!this.textures.exists(texKey) && img.naturalWidth > 0) {
          this.textures.addImage(texKey, img);
        }
        if (this.textures.exists(texKey)) place();
      };
      if (img.complete && img.naturalWidth > 0) done();
      else img.addEventListener('load', done, { once: true });
    }

    refreshScene() {
      const w = Math.max(280, this.scale.width || 640);
      const h = Math.max(220, this.scale.height || 290);
      const horizon = Math.round(h * 0.62);

      this.petBaseX = Math.round(w * 0.24);
      this.petBaseY = Math.round(h * 0.68);
      this.enemyBaseX = Math.round(w * 0.76);
      this.enemyBaseY = Math.round(h * 0.66);

      // Latar langit & padang rumput arena 2D
      this.bgG.clear();
      this.bgG.fillGradientStyle(0x60a5fa, 0x93c5fd, 0xdbeafe, 0xeff6ff, 1);
      this.bgG.fillRect(0, 0, w, horizon);

      this.bgG.fillStyle(0xffffff, 0.85);
      this.bgG.fillEllipse(w * 0.22, h * 0.22, 90, 28);
      this.bgG.fillEllipse(w * 0.74, h * 0.18, 110, 30);

      this.bgG.fillStyle(0x86efac, 1);
      this.bgG.fillEllipse(w * 0.28, horizon + 6, w * 0.65, 56);
      this.bgG.fillStyle(0x4ade80, 1);
      this.bgG.fillEllipse(w * 0.76, horizon + 8, w * 0.65, 62);

      this.bgG.fillGradientStyle(0x4ade80, 0x4ade80, 0x16a34a, 0x16a34a, 1);
      this.bgG.fillRect(0, horizon, w, h - horizon);

      // Pijakan batu arena pemain & lawan
      this.bgG.fillStyle(0xe2e8f0, 0.95);
      this.bgG.fillEllipse(this.petBaseX, this.petBaseY + 42, 124, 26);
      this.bgG.fillEllipse(this.enemyBaseX, this.enemyBaseY + 42, 124, 26);
      this.bgG.lineStyle(2, 0x94a3b8, 1);
      this.bgG.strokeEllipse(this.petBaseX, this.petBaseY + 42, 124, 26);
      this.bgG.strokeEllipse(this.enemyBaseX, this.enemyBaseY + 42, 124, 26);

      // Render monster pemain & musuh
      const st = this.battleState;
      const spriteSize = Math.min(122, Math.round(h * 0.42));

      this.petWrap.removeAll(true);
      this.petWrap.setPosition(this.petBaseX, this.petBaseY);
      const petKey = `pb_pet_${st.speciesId}_${st.stage}`;
      this.mountSprite(
        this.petWrap,
        petKey,
        window.PetSprites.renderPetSvg(st.speciesId, st.stage, 200, 'normal'),
        spriteSize,
      );

      this.enemyWrap.removeAll(true);
      this.enemyWrap.setPosition(this.enemyBaseX, this.enemyBaseY);
      const enKey = `pb_enemy_${st.enemyIdx}`;
      this.mountSprite(
        this.enemyWrap,
        enKey,
        window.PetSprites.renderEnemySvg(st.enemyIdx, 200),
        spriteSize,
      );

      if (this.petTween) this.petTween.remove();
      if (this.enemyTween) this.enemyTween.remove();
      this.petTween = this.tweens.add({
        targets: this.petWrap,
        y: this.petBaseY - 5,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.enemyTween = this.tweens.add({
        targets: this.enemyWrap,
        y: this.enemyBaseY - 6,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.drawHudBars(w);
    }

    drawHudBars(w) {
      this.hudG.clear();
      this.hudLabels.removeAll(true);
      const st = this.battleState;
      const boxW = Math.min(200, Math.floor(w * 0.42));
      const pad = 12;

      // Panel HP Monster Pemain
      this.hudG.fillStyle(0xffffff, 0.92);
      this.hudG.fillRoundedRect(pad, 10, boxW, 44, 10);
      this.hudG.lineStyle(2, 0x93c5fd, 1);
      this.hudG.strokeRoundedRect(pad, 10, boxW, 44, 10);

      const petRatio = Math.max(0, Math.min(1, st.petHp / Math.max(1, st.petMaxHp)));
      this.hudG.fillStyle(0xe2e8f0, 1);
      this.hudG.fillRoundedRect(pad + 10, 34, boxW - 20, 10, 5);
      this.hudG.fillStyle(0x22c55e, 1);
      if (petRatio > 0) {
        this.hudG.fillRoundedRect(pad + 10, 34, Math.max(8, (boxW - 20) * petRatio), 10, 5);
      }

      const pTxt = this.add.text(pad + 10, 15, `${st.petName} (HP ${st.petHp}/${st.petMaxHp})`, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#1e293b',
      });

      // Panel HP Lawan
      const rx = w - pad - boxW;
      this.hudG.fillStyle(0xffffff, 0.92);
      this.hudG.fillRoundedRect(rx, 10, boxW, 44, 10);
      this.hudG.lineStyle(2, 0xfda4af, 1);
      this.hudG.strokeRoundedRect(rx, 10, boxW, 44, 10);

      const enRatio = Math.max(0, Math.min(1, st.enemyHp / Math.max(1, st.enemyMaxHp)));
      this.hudG.fillStyle(0xe2e8f0, 1);
      this.hudG.fillRoundedRect(rx + 10, 34, boxW - 20, 10, 5);
      this.hudG.fillStyle(0xf43f5e, 1);
      if (enRatio > 0) {
        this.hudG.fillRoundedRect(rx + 10, 34, Math.max(8, (boxW - 20) * enRatio), 10, 5);
      }

      const eTxt = this.add.text(rx + 10, 15, `${st.enemyName} (${st.enemyHp}/${st.enemyMaxHp})`, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#1e293b',
      });

      this.hudLabels.add([pTxt, eTxt]);
    }

    spawnFloatingLabel(x, y, text, color) {
      const lbl = this.add.text(x, y, text, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: color || '#dc2626',
        stroke: '#ffffff',
        strokeThickness: 4,
      }).setOrigin(0.5).setDepth(25);

      this.tweens.add({
        targets: lbl,
        y: y - 38,
        alpha: 0,
        duration: 750,
        ease: 'Cubic.easeOut',
        onComplete: () => lbl.destroy(),
      });
    }

    playPlayerAttack(damage, hitZone, onDone) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      const sp = window.PetSprites.SPECIES[this.battleState.speciesId] || window.PetSprites.SPECIES.fire;
      this.tweens.add({
        targets: this.petWrap,
        x: this.petBaseX + 36,
        duration: 140,
        yoyo: true,
      });

      const orb = this.add.circle(this.petBaseX + 30, this.petBaseY - 8, hitZone === 'CRITICAL' ? 14 : 10, sp.projHex).setDepth(20);
      this.tweens.add({
        targets: orb,
        x: this.enemyBaseX,
        y: this.enemyBaseY - 8,
        duration: 240,
        onComplete: () => {
          orb.destroy();
          this.cameras.main.shake(140, hitZone === 'CRITICAL' ? 0.012 : 0.007);
          this.tweens.add({
            targets: this.enemyWrap,
            x: this.enemyBaseX + 12,
            duration: 50,
            yoyo: true,
            repeat: 2,
          });
          this.drawHudBars(this.scale.width || 640);
          const tag = hitZone === 'CRITICAL' ? `Critical -${damage}!` : hitZone === 'WEAK' ? `Weak -${damage}` : `-${damage} HP`;
          this.spawnFloatingLabel(this.enemyBaseX, this.enemyBaseY - 46, tag, hitZone === 'CRITICAL' ? '#d97706' : '#dc2626');
          this.time.delayedCall(280, () => {
            if (onDone) onDone();
          });
        },
      });
    }

    playEnemyAttack(onDone) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      this.tweens.add({
        targets: this.enemyWrap,
        x: this.enemyBaseX - 34,
        duration: 140,
        yoyo: true,
      });

      const orb = this.add.circle(this.enemyBaseX - 28, this.enemyBaseY - 8, 10, 0xef4444).setDepth(20);
      this.tweens.add({
        targets: orb,
        x: this.petBaseX,
        y: this.petBaseY - 8,
        duration: 240,
        onComplete: () => {
          orb.destroy();
          this.cameras.main.shake(150, 0.01);
          this.tweens.add({
            targets: this.petWrap,
            x: this.petBaseX - 10,
            duration: 50,
            yoyo: true,
            repeat: 2,
          });
          this.drawHudBars(this.scale.width || 640);
          this.spawnFloatingLabel(this.petBaseX, this.petBaseY - 46, '-1 HP', '#e11d48');
          this.time.delayedCall(280, () => {
            if (onDone) onDone();
          });
        },
      });
    }
  }

  window.BattleArenaScene = BattleArenaScene;
})();
