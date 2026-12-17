import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'vite'

// Compile an independent offline bundle. No deployment credentials are copied into Git.
const result=await build({
 configFile:false,logLevel:'error',
 define:{'import.meta.env.VITE_SUPABASE_URL':'""','import.meta.env.VITE_SUPABASE_ANON_KEY':'""'},
 build:{write:false,rollupOptions:{input:'src/main.ts'}}
})
const {output}=Array.isArray(result)?result[0]:result
const scripts=output.filter(item=>item.type==='chunk')
if(scripts.length!==1)throw Error('Standalone build requires a single JS chunk')
const source=scripts[0].code.replace(/<\/script/gi,'<\\/script')
const css=output.find(item=>item.fileName.endsWith('.css')).source
const html=readFileSync('index.html','utf8').replace(/<script type="module">.*?<\/script>/,()=>`<style>${css}</style>
<script>window.addEventListener('error',()=>{document.querySelector('#notice').textContent='Başlatılamadı. WebGL desteğini kontrol edin.'},true)</script>
<script type="module">${source}</script>`)
writeFileSync('Saha07.html',html)
