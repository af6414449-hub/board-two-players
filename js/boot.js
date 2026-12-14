// Keep the loading screen from remaining blank forever on slow devices or
// browsers that cannot decode one of the embedded textures.
window.setTimeout(() => {
  document.body.classList.add('sceneReady');
}, 12000);
