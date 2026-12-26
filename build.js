// Builds dist/index.html: one self-contained page. Run with: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const app = ['app-base.js', 'app-knit.js', 'app-cards.js'].map(src).join('\n') + '\nKApp.start();\n';
let html = src('index.template.html');
const put = (mark, text) => { html = html.split(mark).join(text); };
put('/*CSS*/', src('styles.css'));
put('/*CORE*/', src('core.js'));
put('/*APP*/', app);
if (/<\/script/i.test(src('core.js') + app)) throw new Error('script close tag inside JS');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(1) + ' KB');
