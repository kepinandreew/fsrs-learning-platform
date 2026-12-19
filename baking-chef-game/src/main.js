(function (root) {
  'use strict';

  async function preloadFonts() {
    if (!document.fonts || typeof document.fonts.load !== 'function') return;
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('700 24px Fredoka'),
          document.fonts.load('800 20px Nunito'),
        ]),
        new Promise((res) => setTimeout(res, 1200)),
      ]);
    } catch {}
  }

  async function boot() {
    await preloadFonts();
    const ns = root.ChefBC;
    ns.appStore = ns.createStore();
    if (ns.mockApi && ns.mockApi.installMockIfRequested()) {
      ns.appStore.state.user = { userId: 'demo-qa', displayName: 'Chef Demo', email: 'demo@chef.local' };
    }
    ns.audio = ns.createAudioManager(ns.appStore);

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      width: window.innerWidth || 1280,
      height: window.innerHeight || 720,
      backgroundColor: '#FFF4E0',
      dom: { createContainer: true },
      render: { antialias: true, roundPixels: false },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
      input: { activePointers: 1 },
      scene: [
        ns.BootScene,
        ns.LoginScene,
        ns.HubScene,
        ns.ShopScene,
        ns.AlbumScene,
        ns.LeaderboardScene,
        ns.SettingsScene,
        ns.PantryScene,
        ns.KitchenScene,
        ns.OvenScene,
        ns.ServeScene,
        ns.ResultScene,
      ],
    });

    document.addEventListener('visibilitychange', () => {
      if (!game.sound) return;
      if (document.hidden) game.sound.pauseAll();
      else game.sound.resumeAll();
    });

    ns.game = game;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
