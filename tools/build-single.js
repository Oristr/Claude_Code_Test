#!/usr/bin/env node
/* Inline every stylesheet and script into one self-contained HTML file.
   Useful for sharing the console as a single attachment or hosted page.

   Usage: node tools/build-single.js [outfile]
   Default output: dist/swish-ai-investor-factory.html
*/
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = process.argv[2] || path.join(root, 'dist', 'swish-ai-investor-factory.html');

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) =>
  '<style>\n' + fs.readFileSync(path.join(root, href), 'utf8') + '\n</style>');

html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) =>
  '<script>\n' + fs.readFileSync(path.join(root, src), 'utf8') + '\n</script>');

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote ' + out + ' (' + (fs.statSync(out).size / 1024).toFixed(0) + ' KB)');
