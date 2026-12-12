/* A still crow on the gallery's outer iron rail. */
(function () {
  'use strict';
  window.createGalataBird = function (model, render) {
    var T = window.THREE;
    var contact = model.perches.filter(function (point) {
      return point.kind === 'railing' && point.position.y > 41 && point.position.y < 42;
    })[3];
    if (!contact) return { update: function () {} };

    var ready = false;
    var shown = false;
    var material = new T.SpriteMaterial({
      color: 0xffffff,
      depthTest: true,
      depthWrite: true,
      alphaTest: .25,
      fog: true
    });
    var bird = new T.Sprite(material);
    bird.name = 'Gallery crow';
    // Crop the settled pose; its talon centre remains exactly on the rail.
    var crop = { x: 54, y: 581, width: 381, height: 249 };
    bird.center.set((276.5 - crop.x) / crop.width, 1 - (826 - crop.y) / crop.height);
    bird.scale.set(.72, .72 * crop.height / crop.width, 1);
    bird.position.copy(contact.position);
    bird.visible = false;
    bird.raycast = function () {};
    contact.parent.add(bird);

    var image = new Image();
    image.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = crop.width;
      canvas.height = crop.height;
      var context = canvas.getContext('2d');
      if (!context) return;
      context.drawImage(image, crop.x, crop.y, crop.width, crop.height,
        0, 0, crop.width, crop.height);
      var texture = new T.CanvasTexture(canvas);
      texture.encoding = T.sRGBEncoding;
      texture.minFilter = T.LinearFilter;
      texture.generateMipmaps = false;
      material.map = texture;
      material.needsUpdate = true;
      ready = true;
      bird.visible = shown;
      render();
    };
    image.src = 'images/crow-perch-8.png';

    // Rendering stays demand-driven; no animation also respects reduced motion.
    return {
      update: function (camera, visible) {
        shown = !!visible;
        bird.visible = ready && shown;
      }
    };
  };
}());
