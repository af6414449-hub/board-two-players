const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const jsPath = path.join(root, 'js', '00.js');
const assetsDir = path.join(root, 'assets');
let source = fs.readFileSync(jsPath, 'utf8');
fs.mkdirSync(assetsDir, { recursive: true });

const cache = new Map();
let next = 0;
source = source.replace(/data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)/g, (_, type, encoded) => {
  const key = `${type}:${encoded}`;
  if (!cache.has(key)) {
    const ext = type === 'png' ? 'png' : 'jpg';
    const filename = `image-${String(next++).padStart(3, '0')}.${ext}`;
    fs.writeFileSync(path.join(assetsDir, filename), Buffer.from(encoded, 'base64'));
    cache.set(key, `../assets/${filename}`);
  }
  return cache.get(key);
});

fs.writeFileSync(jsPath, source);
console.log(`Extracted ${cache.size} unique images`);
