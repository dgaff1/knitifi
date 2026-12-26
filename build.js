// Builds dist/index.html: one self-contained page, plus the home-screen files beside it. Run with: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const app = ['app-base.js', 'app-knit.js', 'app-cards.js'].map(src).join('\n') + '\nKApp.start();\n';
let html = src('index.template.html');
const put = (mark, text) => { html = html.split(mark).join(text); };
put('/*CSS*/', src('styles.css'));
put('/*CORE*/', src('core.js'));
put('/*APP*/', app);
if (/<\/script/i.test(src('core.js') + app)) throw new Error('script close tag inside JS');
const dist = path.join(__dirname, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
// Home-screen pieces sit beside index.html: icons, manifest and the service worker.
// The worker's version is a hash of everything it keeps, so any change replaces the offline copy.
const hash = require('crypto').createHash('sha256').update(html).update(src('sw.js'));
fs.readdirSync(path.join(__dirname, 'src', 'pwa')).filter(f => f[0] !== '.').sort().forEach(f => {
  const bytes = fs.readFileSync(path.join(__dirname, 'src', 'pwa', f));
  hash.update(f).update(bytes);
  fs.writeFileSync(path.join(dist, f), bytes);
});
fs.writeFileSync(path.join(dist, 'sw.js'), src('sw.js').split('/*VERSION*/').join(hash.digest('hex').slice(0, 12)));
console.log('dist/index.html', (html.length / 1024).toFixed(1) + ' KB');
