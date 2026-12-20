// Rebuild the standalone preview after editing the source files.
// Keeping the assets inline avoids extra HTMLPreview proxy requests.
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const html=read('index.html')
 .replace('<link rel="stylesheet" href="shell.css">',()=>'<style>\n'+read('shell.css')+'\n</style>')
 .replace('<script src="shell.js"></script>',()=>'<script>\n'+read('shell.js')+'\n</script>');
if(!html.includes('function studio(')||!html.includes('.widePlot'))throw Error('Preview assets missing');
fs.writeFileSync(path.join(__dirname,'preview.html'),html);
