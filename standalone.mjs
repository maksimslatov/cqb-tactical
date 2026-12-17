import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const asset=ext=>readFileSync('dist/assets/'+readdirSync('dist/assets').find(f=>f.startsWith('main-')&&f.endsWith(ext)),'utf8')
const source=asset('.js').replace(/<\/script/gi,'<\\/script')
const html=readFileSync('index.html','utf8').replace(/<script type="module">.*?<\/script>/,()=>`<style>${asset('.css')}</style>
<script>window.addEventListener('error',()=>{document.querySelector('p').textContent='Başlatılamadı. WebGL desteğini kontrol edin.'},true)</script>
<script type="module">${source}</script>`)
writeFileSync('Saha07.html',html)
