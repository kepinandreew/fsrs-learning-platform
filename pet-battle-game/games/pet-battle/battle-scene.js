(function () {
  const svgCache = new Map();
  const CHEERS = ['Ayo serang cepat!', 'Semangat!', 'Kita pasti menang!', 'Fokus, Critical Hit!'];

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
      this.cheerIdx = 0;
      this.battleState = {
        speciesId: 'fire',
        stage: 1,
        hatId: 'none',
        petName: 'Ignimon',
        enemyIdx: 0,
        enemyName: 'Slime Hutan',
        petHp: 4,
        petMaxHp: 4,
        enemyHp: 90,
        enemyMaxHp: 90,
      };
    }

    create() {
      this.bgG = this.add.graphics();
      this.ambientLayer = this.add.container(0, 0).setDepth(4);
      this.hudG = this.add.graphics().setDepth(15);
      this.hudLabels = this.add.container(0, 0).setDepth(16);
      this.petWrap = this.add.container(0, 0).setDepth(10);
      this.enemyWrap = this.add.container(0, 0).setDepth(10);
      this.ready = true;

      this.petWrap.setSize(115, 115).setInteractive({ useHandCursor: true });
      this.petWrap.on('pointerdown', () => this.onPetTapped());

      this.refreshScene();
      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshScene();
      });

      if (window.onBattleArenaReady) window.onBattleArenaReady(this);
    }

    onPetTapped() {
      if (!this.ready) return;
      const sp = window.PetSprites.SPECIES[this.battleState.speciesId] || window.PetSprites.SPECIES.fire;
      window.PetSprites.SoundFX.flip();
      this.tweens.add({
        targets: this.petWrap,
        y: this.petBaseY - 22,
        scaleX: 1.08,
        scaleY: 0.94,
        duration: 140,
        yoyo: true,
      });
      if (window.PetArenaFX) window.PetArenaFX.burstImpact(this, this.petBaseX, this.petBaseY - 12, sp.projHex, false);
      this.spawnFloatingLabel(this.petBaseX, this.petBaseY - 58, CHEERS[this.cheerIdx++ % CHEERS.length], '#fde047');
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
      const h = Math.max(240, this.scale.height || 340);
      const horizon = Math.round(h * 0.62);
      const st = this.battleState;

      this.petBaseX = Math.round(w * 0.23);
      this.petBaseY = Math.round(h * 0.68);
      this.enemyBaseX = Math.round(w * 0.77);
      this.enemyBaseY = Math.round(h * 0.66);

      if (window.PetArenaFX) {
        window.PetArenaFX.drawBiome(
          this.bgG,
          w,
          h,
          horizon,
          { x: this.petBaseX, y: this.petBaseY },
          { x: this.enemyBaseX, y: this.enemyBaseY },
          st.enemyIdx,
        );
        window.PetArenaFX.buildAmbient(this, this.ambientLayer, w, h, horizon, st.enemyIdx);
      }

      const spriteSize = Math.min(136, Math.round(h * 0.43));
      const hat = st.hatId || 'none';
      this.petWrap.removeAll(true);
      this.petWrap.setPosition(this.petBaseX, this.petBaseY).setScale(1).setAlpha(1);
      this.mountSprite(
        this.petWrap,
        `pb_pet_${st.speciesId}_${st.stage}_${hat}`,
        window.PetSprites.renderPetSvg(st.speciesId, st.stage, 200, 'normal', hat),
        spriteSize,
      );

      this.enemyWrap.removeAll(true);
      this.enemyWrap.setPosition(this.enemyBaseX, this.enemyBaseY).setScale(1).setAngle(0).setAlpha(st.enemyHp > 0 ? 1 : 0.35);
      this.mountSprite(
        this.enemyWrap,
        `pb_enemy_${st.enemyIdx}`,
        window.PetSprites.renderEnemySvg(st.enemyIdx, 200),
        spriteSize,
      );

      if (this.petTween) this.petTween.remove();
      if (this.enemyTween) this.enemyTween.remove();
      this.petTween = this.tweens.add({
        targets: this.petWrap,
        y: this.petBaseY - 6,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.enemyTween = this.tweens.add({
        targets: this.enemyWrap,
        y: this.enemyBaseY - 7,
        duration: 1050,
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
      const boxW = Math.min(215, Math.floor(w * 0.41));
      const pad = 12;

      this.hudG.fillStyle(0x0f172a, 0.82);
      this.hudG.fillRoundedRect(pad, 10, boxW, 46, 12);
      this.hudG.lineStyle(2, 0x2dd4bf, 0.95);
      this.hudG.strokeRoundedRect(pad, 10, boxW, 46, 12);

      const petRatio = Math.max(0, Math.min(1, st.petHp / Math.max(1, st.petMaxHp)));
      this.hudG.fillStyle(0x334155, 1);
      this.hudG.fillRoundedRect(pad + 10, 35, boxW - 20, 11, 5);
      this.hudG.fillStyle(petRatio > 0.35 ? 0x22c55e : 0xf59e0b, 1);
      if (petRatio > 0) this.hudG.fillRoundedRect(pad + 10, 35, Math.max(8, (boxW - 20) * petRatio), 11, 5);

      const pTxt = this.add.text(pad + 10, 15, `Lv.${st.stage} ${st.petName} • HP ${st.petHp}/${st.petMaxHp}`, {
        fontFamily: 'Fredoka, Plus Jakarta Sans, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      });

      const vsTxt = this.add.text(w * 0.5, 32, 'VS', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 4,
      }).setOrigin(0.5);

      const rx = w - pad - boxW;
      this.hudG.fillStyle(0x0f172a, 0.82);
      this.hudG.fillRoundedRect(rx, 10, boxW, 46, 12);
      this.hudG.lineStyle(2, 0xfb7185, 0.95);
      this.hudG.strokeRoundedRect(rx, 10, boxW, 46, 12);

      const enRatio = Math.max(0, Math.min(1, st.enemyHp / Math.max(1, st.enemyMaxHp)));
      this.hudG.fillStyle(0x334155, 1);
      this.hudG.fillRoundedRect(rx + 10, 35, boxW - 20, 11, 5);
      this.hudG.fillStyle(0xf43f5e, 1);
      if (enRatio > 0) this.hudG.fillRoundedRect(rx + 10, 35, Math.max(8, (boxW - 20) * enRatio), 11, 5);

      const eTxt = this.add.text(rx + 10, 15, `${st.enemyName} • ${st.enemyHp}/${st.enemyMaxHp}`, {
        fontFamily: 'Fredoka, Plus Jakarta Sans, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      });

      this.hudLabels.add([pTxt, vsTxt, eTxt]);
    }

    spawnFloatingLabel(x, y, text, color) {
      const lbl = this.add.text(x, y, text, {
        fontFamily: 'Fredoka, Plus Jakarta Sans, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: color || '#dc2626',
        stroke: '#0f172a',
        strokeThickness: 4,
      }).setOrigin(0.5).setDepth(26);

      this.tweens.add({
        targets: lbl,
        y: y - 44,
        alpha: 0,
        duration: 820,
        ease: 'Cubic.easeOut',
        onComplete: () => lbl.destroy(),
      });
    }

    finishEnemyHit(damage, hitZone, isUlt, onDone) {
      this.cameras.main.shake(isUlt ? 260 : hitZone === 'CRITICAL' ? 190 : 130, isUlt ? 0.02 : 0.013);
      if (this.battleState.enemyHp <= 0) {
        window.PetSprites.SoundFX.victory?.();
        if (window.PetArenaFX) window.PetArenaFX.celebrateVictory(this, this.scale.width || 640, this.scale.height || 340);
        this.tweens.add({ targets: this.enemyWrap, alpha: 0.25, angle: 26, y: this.enemyBaseY + 18, duration: 320 });
      } else {
        this.tweens.add({ targets: this.enemyWrap, x: this.enemyBaseX + 15, duration: 48, yoyo: true, repeat: 2 });
      }
      this.drawHudBars(this.scale.width || 640);
      const tag = isUlt ? `ULTIMATE -${damage}!!` : hitZone === 'CRITICAL' ? `CRITICAL -${damage}!` : `-${damage} HP`;
      this.spawnFloatingLabel(this.enemyBaseX, this.enemyBaseY - 54, tag, isUlt || hitZone === 'CRITICAL' ? '#fde047' : '#fb7185');
      this.time.delayedCall(320, () => {
        if (onDone) onDone();
      });
    }

    playPlayerAttack(damage, hitZone, onDone, isUltimate) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      const sp = window.PetSprites.SPECIES[this.battleState.speciesId] || window.PetSprites.SPECIES.fire;
      if (isUltimate && window.PetArenaFX?.playUltimateFX) {
        this.tweens.add({ targets: this.petWrap, y: this.petBaseY - 24, duration: 160, yoyo: true });
        window.PetArenaFX.playUltimateFX(
          this,
          sp,
          this.scale.width || 640,
          this.scale.height || 340,
          { x: this.enemyBaseX, y: this.enemyBaseY },
          () => this.finishEnemyHit(damage, hitZone, true, onDone),
        );
        return;
      }

      const isCrit = hitZone === 'CRITICAL';
      this.tweens.add({ targets: this.petWrap, x: this.petBaseX + 38, duration: 130, yoyo: true });
      const orb = this.add.circle(this.petBaseX + 32, this.petBaseY - 10, isCrit ? 15 : 11, sp.projHex).setDepth(21);
      const trailEvent = this.time.addEvent({
        delay: 32,
        repeat: 6,
        callback: () => {
          if (!orb.active) return;
          const t = this.add.circle(orb.x, orb.y, isCrit ? 7 : 5, sp.sparkHex || sp.projHex, 0.8).setDepth(20);
          this.tweens.add({ targets: t, scale: 0.1, alpha: 0, duration: 200, onComplete: () => t.destroy() });
        },
      });

      this.tweens.add({
        targets: orb,
        x: this.enemyBaseX,
        y: this.enemyBaseY - 10,
        duration: 240,
        onComplete: () => {
          trailEvent.remove(false);
          orb.destroy();
          if (window.PetArenaFX) window.PetArenaFX.burstImpact(this, this.enemyBaseX, this.enemyBaseY - 10, sp.projHex, isCrit);
          this.finishEnemyHit(damage, hitZone, false, onDone);
        },
      });
    }

    playEnemyAttack(onDone) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      this.tweens.add({ targets: this.enemyWrap, x: this.enemyBaseX - 36, duration: 130, yoyo: true });
      const orb = this.add.circle(this.enemyBaseX - 30, this.enemyBaseY - 10, 11, 0xf43f5e).setDepth(21);
      this.tweens.add({
        targets: orb,
        x: this.petBaseX,
        y: this.petBaseY - 10,
        duration: 240,
        onComplete: () => {
          orb.destroy();
          this.cameras.main.shake(160, 0.011);
          if (window.PetArenaFX) window.PetArenaFX.burstImpact(this, this.petBaseX, this.petBaseY - 10, 0xf43f5e, false);
          this.tweens.add({ targets: this.petWrap, x: this.petBaseX - 12, duration: 48, yoyo: true, repeat: 2 });
          this.drawHudBars(this.scale.width || 640);
          this.spawnFloatingLabel(this.petBaseX, this.petBaseY - 50, '-1 HP!', '#fb7185');
          this.time.delayedCall(300, () => {
            if (onDone) onDone();
          });
        },
      });
    }
  }

  window.BattleArenaScene = BattleArenaScene;
})();
