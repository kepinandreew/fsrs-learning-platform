(function (root) {
  'use strict';

  function transitionTo(fromScene, targetKey, data) {
    if (!fromScene || !fromScene.scene) return;
    const cam = fromScene.cameras && fromScene.cameras.main;
    const reduce = Boolean(root.ChefBC.appStore && root.ChefBC.appStore.state.settings.reduceMotion);
    if (!cam || reduce) {
      fromScene.scene.start(targetKey, data || {});
      return;
    }

    if (fromScene._transitioning) return;
    fromScene._transitioning = true;
    cam.fadeOut(220, 255, 244, 224);
    cam.once('camerafadeoutcomplete', () => {
      fromScene._transitioning = false;
      fromScene.scene.start(targetKey, data || {});
    });
  }

  function fadeInScene(scene) {
    if (!scene || !scene.cameras || !scene.cameras.main) return;
    const reduce = Boolean(root.ChefBC.appStore && root.ChefBC.appStore.state.settings.reduceMotion);
    if (!reduce) {
      scene.cameras.main.fadeIn(240, 255, 244, 224);
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.sceneFlow = { transitionTo, fadeInScene };
})(typeof window !== 'undefined' ? window : globalThis);
