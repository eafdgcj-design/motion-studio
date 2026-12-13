// Remotion resolves staticFile() against this base. Set it before any
// composition module is imported so /motion-studio/fonts/*.ttf resolves on
// GitHub Pages as well as on a local server.
window.remotion_staticBase = import.meta.env.BASE_URL.replace(/\/$/, '');
