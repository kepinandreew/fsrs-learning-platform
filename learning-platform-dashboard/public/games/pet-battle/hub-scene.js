(function () {
  const svgCache = new Map();
  const HUB_QUOTES = [
    'Klik stage untuk bertarung!',
    'Isi Mana di Dojo Flashcard!',
    'Aku suka buah beri!',
    'Ayo berevolusi ke Lv.3!',
  ];

  function loadSvg(key, markup) {
    if (svgCache.has(key)) return svgCache.get(key);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    svgCache.set(key, img);
    return img;
  }

  class MonsterHubScene extends Phaser.Scene {
    constructor() {
      super({ key: 'MonsterHubScene' });
      this.ready = false;
      this.quoteIdx = 0;
      this.hubState = {
        speciesId: 'fire',
        stage: 1,
        hatId: 'none',
        selectedStageIdx: 0,
        unlockedStage: 0,
        mana: 0,
      };
    }

    create() {
      this.bgG = this.add.graphics();
      this.ambientLayer = this.add.container(0, 0).setDepth(3);
      this.mapLayer = this.add.container(0, 0).setDepth(8);
      this.petWrap = this.add.container(0, 0).setDepth(12);
      this.fxLayer = this.add.container(0, 0).setDepth(18);
      this.ready = true;

      this.petWrap.setSize(120, 120).setInteractive({ useHandCursor: true });
      this.petWrap.on('pointerdown', () => this.pokeCompanion());

      this.refreshHub();
      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshHub();
      });

      if (window.onMonsterHubReady) window.onMonsterHubReady(this);
    }

    setHubState(partial) {
      this.hubState = { ...this.hubState, ...partial };
      if (this.ready) this.refreshHub();
    }

    mountSvg(container, texKey, markup, size) {
      const place = () => {
        if (!this.scene || !container.scene) return;
        const spr = this.add.image(0, 0, texKey);
        spr.setDisplaySize(size, size);
        container.add(spr);
      };
      if (this.textures.exists(texKey)) {
        place();
        return;
      }
      const img = loadSvg(texKey, markup);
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

    pokeCompanion(customMsg) {
      if (!this.ready) return;
      window.PetSprites.SoundFX.flip();
      this.tweens.add({
        targets: this.petWrap,
        y: this.petHomeY - 22,
        scaleX: 1.1,
        scaleY: 0.92,
        duration: 140,
        yoyo: true,
      });

      for (let i = 0; i < 6; i++) {
        const ang = -Math.PI * 0.85 + (Math.PI * 0.7 * i) / 5;
        const heart = this.add.circle(this.petWrap.x, this.petWrap.y - 22, 4, i % 2 === 0 ? 0xf43f5e : 0xfacc15).setDepth(22);
        this.tweens.add({
          targets: heart,
          x: this.petWrap.x + Math.cos(ang) * 38,
          y: this.petWrap.y - 36 + Math.sin(ang) * 26,
          alpha: 0,
          duration: 480,
          onComplete: () => heart.destroy(),
        });
      }

      const msg = customMsg || HUB_QUOTES[this.quoteIdx++ % HUB_QUOTES.length];
      const bubble = this.add.text(this.petWrap.x, this.petHomeY - 68, msg, {
        fontFamily: 'Fredoka, Plus Jakarta Sans, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#0f172a',
        backgroundColor: '#fef08a',
        padding: { x: 9, y: 4 },
      }).setOrigin(0.5).setDepth(24);
      this.tweens.add({ targets: bubble, y: bubble.y - 22, alpha: 0, duration: 1050, onComplete: () => bubble.destroy() });
    }

    feedTreat() {
      if (!this.ready) return;
      window.PetSprites.SoundFX.good();
      const dropX = this.petHomeX + 34;
      const berry = this.add.circle(dropX, this.petHomeY - 90, 9, 0xf43f5e).setStrokeStyle(2, 0x881337).setDepth(20);
      this.tweens.add({
        targets: berry,
        y: this.petHomeY + 12,
        duration: 320,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: this.petWrap,
            x: dropX,
            duration: 180,
            yoyo: true,
            onYoyo: () => {
              berry.destroy();
              this.pokeCompanion('Nyam! Enak sekali!');
            },
          });
        },
      });
    }

    refreshHub() {
      const w = Math.max(300, this.scale.width || 720);
      const h = Math.max(240, this.scale.height || 300);
      const st = this.hubState;

      this.bgG.clear();
      this.bgG.fillGradientStyle(0x0284c7, 0x0ea5e9, 0x7dd3fc, 0xe0f2fe, 1);
      this.bgG.fillRect(0, 0, w, h);

      // Matahari hangat & pulau melayang
      this.bgG.fillStyle(0xfef08a, 0.35);
      this.bgG.fillCircle(w * 0.14, h * 0.18, 34);
      this.bgG.fillStyle(0xfde047, 0.95);
      this.bgG.fillCircle(w * 0.14, h * 0.18, 21);

      // Tebing bawah pulau melayang
      this.bgG.fillStyle(0x78350f, 1);
      this.bgG.fillEllipse(w * 0.5, h * 0.78, w * 0.88, h * 0.42);
      this.bgG.fillStyle(0x16a34a, 1);
      this.bgG.fillEllipse(w * 0.5, h * 0.71, w * 0.91, h * 0.36);
      this.bgG.fillStyle(0x4ade80, 1);
      this.bgG.fillEllipse(w * 0.5, h * 0.68, w * 0.86, h * 0.29);

      // Kolam kristal kecil di pulau
      this.bgG.fillStyle(0x38bdf8, 0.9);
      this.bgG.fillEllipse(w * 0.24, h * 0.79, 86, 22);

      // Awan bergerak lembut
      this.ambientLayer.removeAll(true);
      [0.26, 0.76].forEach((rx, i) => {
        const cl = this.add.ellipse(w * rx, h * (0.16 + i * 0.08), 96, 24, 0xffffff, 0.78);
        this.ambientLayer.add(cl);
        this.tweens.add({
          targets: cl,
          x: cl.x + (i === 0 ? 32 : -32),
          duration: 4400 + i * 800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      });

      // Monster Pendamping di kiri pulau (+ aura emas bila Mana 100%)
      this.petHomeX = Math.round(w * 0.25);
      this.petHomeY = Math.round(h * 0.61);
      this.petWrap.removeAll(true);
      this.petWrap.setPosition(this.petHomeX, this.petHomeY);
      if (st.mana >= 100) {
        const aura = this.add.circle(0, 6, 56, 0xfacc15, 0.32).setStrokeStyle(2.5, 0xfde047, 0.9);
        this.petWrap.add(aura);
      }
      const pKey = `hub_pet_${st.speciesId}_${st.stage}_${st.hatId || 'none'}`;
      this.mountSvg(
        this.petWrap,
        pKey,
        window.PetSprites.renderPetSvg(st.speciesId, st.stage, 190, 'happy', st.hatId),
        122,
      );

      if (this.wanderTween) this.wanderTween.remove();
      this.wanderTween = this.tweens.add({
        targets: this.petWrap,
        x: this.petHomeX + 16,
        y: this.petHomeY - 6,
        duration: 1500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.drawAdventureNodes(w, h);
    }

    drawAdventureNodes(w, h) {
      this.mapLayer.removeAll(true);
      const enemies = window.PetSprites.ENEMIES;
      const pts = [
        { x: Math.round(w * 0.5), y: Math.round(h * 0.72) },
        { x: Math.round(w * 0.69), y: Math.round(h * 0.58) },
        { x: Math.round(w * 0.85), y: Math.round(h * 0.71) },
      ];

      const pathG = this.add.graphics();
      pathG.lineStyle(5, 0xfef3c7, 0.9);
      pathG.lineBetween(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      pathG.lineBetween(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
      this.mapLayer.add(pathG);

      enemies.forEach((en, idx) => {
        const p = pts[idx];
        const selected = idx === this.hubState.selectedStageIdx;
        const node = this.add.container(p.x, p.y);
        const pad = this.add
          .ellipse(0, 14, selected ? 76 : 64, selected ? 26 : 22, selected ? 0xfacc15 : 0xffffff, 0.95)
          .setStrokeStyle(3, selected ? 0xb45309 : 0x0d9488);
        node.add(pad);

        this.mountSvg(node, `hub_boss_${idx}`, window.PetSprites.renderEnemySvg(idx, 120), selected ? 58 : 48);

        const lbl = this.add.text(0, 32, `${idx + 1}. ${en.stageName}`, {
          fontFamily: 'Fredoka, Plus Jakarta Sans, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: selected ? '#fef08a' : '#ffffff',
          backgroundColor: selected ? '#0f172a' : '#14532d',
          padding: { x: 6, y: 2 },
        }).setOrigin(0.5);
        node.add(lbl);

        node.setSize(76, 76).setInteractive({ useHandCursor: true });
        node.on('pointerdown', () => {
          window.PetSprites.SoundFX.flip();
          this.hubState.selectedStageIdx = idx;
          this.refreshHub();
          if (window.onHubStageSelect) window.onHubStageSelect(idx);
        });
        this.mapLayer.add(node);
      });
    }
  }

  window.MonsterHubScene = MonsterHubScene;
})();
