(function (root) {
  'use strict';

  function makeChef(scene, x, y, opts) {
    const o = opts || {};
    const pose = o.pose || 'idle';
    const hatId = o.hatId || 'none';
    const scale = o.scale || 1;
    const c = scene.add.container(x, y);

    const aScale = root.ChefBC.atlasScale || 1;
    // Subtle floor shadow
    const shadow = scene.add.ellipse(0, 88 * aScale, 108 * aScale, 22 * aScale, 0x3b1f14, 0.18);
    c.add(shadow);

    const frame = `chef_${pose}`;
    const body = scene.textures.exists('chars') && scene.textures.get('chars').has(frame)
      ? scene.add.image(0, 0, 'chars', frame)
      : scene.add.image(0, 0, 'chef_mixing_a');
    c.add(body);

    // Wearable head accessory overlay aligned to Chef Pip's hat/face anchor
    const accMap = {
      'berry-bow': { frame: 'acc_berry_bow', x: 22, y: -74, s: 0.42 },
      'star-glasses': { frame: 'acc_star_glasses', x: 0, y: -22, s: 0.72 },
      'gold-crown': { frame: 'acc_gold_crown', x: 2, y: -102, s: 0.62 },
    };
    const acc = accMap[hatId];
    if (acc && scene.textures.exists('chars') && scene.textures.get('chars').has(acc.frame)) {
      const accImg = scene.add.image(acc.x * aScale, acc.y * aScale, 'chars', acc.frame).setScale(acc.s);
      c.add(accImg);
      c.accImg = accImg;
    }

    c.bodyImg = body;
    c.setScale(scale);

    c.setPose = (nextPose) => {
      const nf = `chef_${nextPose}`;
      if (scene.textures.exists('chars') && scene.textures.get('chars').has(nf)) {
        body.setFrame(nf);
      }
    };

    return c;
  }

  function makeCustomer(scene, x, y, customerId, expr, scale) {
    const aScale = root.ChefBC.atlasScale || 1;
    const cid = customerId || 'bear';
    const ex = expr || 'wait';
    const frame = `cust_${cid}_${ex}`;
    const c = scene.add.container(x, y);
    const shadow = scene.add.ellipse(0, 82 * aScale, 98 * aScale, 20 * aScale, 0x3b1f14, 0.18);
    c.add(shadow);

    const img = scene.textures.exists('chars') && scene.textures.get('chars').has(frame)
      ? scene.add.image(0, 0, 'chars', frame)
      : scene.add.image(0, 0, `cust_ph_${cid}`);
    c.add(img);
    c.bodyImg = img;
    c.setScale(scale || 1);

    c.setExpression = (nextExpr) => {
      const nf = `cust_${cid}_${nextExpr}`;
      if (scene.textures.exists('chars') && scene.textures.get('chars').has(nf)) {
        img.setFrame(nf);
      }
    };
    return c;
  }

  function makeCake(scene, x, y, cakeId, opts) {
    const o = opts || {};
    const frame = `cake_${cakeId || 'cupcake'}`;
    const c = scene.add.container(x, y);

    if (o.tintHex) {
      const doily = scene.add.circle(0, 8, 56, o.tintHex, 0.25);
      doily.setStrokeStyle(3, o.tintHex, 0.8);
      c.add(doily);
    }

    const img = scene.textures.exists('cakes') && scene.textures.get('cakes').has(frame)
      ? scene.add.image(0, 0, 'cakes', frame)
      : scene.add.image(0, 0, `cake_ph_${cakeId || 'cupcake'}`);
    c.add(img);
    c.setScale(o.scale || 1);
    return c;
  }

  function makeIngredient(scene, x, y, ingId, scale) {
    const frame = `ing_${ingId || 'flour'}`;
    if (scene.textures.exists('items') && scene.textures.get('items').has(frame)) {
      return scene.add.image(x, y, 'items', frame).setScale(scale || 1);
    }
    return scene.add.circle(x, y, 22, 0xffc83d).setStrokeStyle(3, 0x3b1f14).setScale(scale || 1);
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.sprites = { makeChef, makeCustomer, makeCake, makeIngredient };
})(typeof window !== 'undefined' ? window : globalThis);
