/* index.html과 부속 파일을 하나로 묶는다: node tools/build-single.js */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
let h = rd('index.html');
h = h.replace(/<link rel="stylesheet" href="((?!https)[^"]+)">/g, (_, f) => `<style>\n${rd(f).replace(/url\((?!data:)[^)]*\)/g, 'none')}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${rd(f).replace(/<\/script/gi, '<\\/script').replace(/\/\/# sourceMappingURL.*/g, '')}</script>`)
  .replace(/<link rel="manifest"[^>]*>\n/, '').replace(/<link rel="icon".*\n/, `<link rel="icon" href="data:image/png;base64,${fs.readFileSync(path.join(root, 'icon-192.png')).toString('base64')}">\n`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', '청주맛집장부.html'), h);
console.log('dist/청주맛집장부.html', Math.round(h.length / 1024) + 'KB');
