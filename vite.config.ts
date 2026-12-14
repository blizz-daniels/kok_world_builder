import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'kok-offline',
      generateBundle(_options, bundle) {
        this.emitFile({
          type: 'asset',
          fileName: 'blueprint.schema.json',
          source: readFileSync(
            new URL('./blueprint.schema.json', import.meta.url),
            'utf8',
          ),
        })
        const files = [
          './',
          './index.html',
          './favicon.svg',
          ...Object.keys(bundle).map((name) => './' + name),
        ]
        const cache = 'kok-' + Object.keys(bundle).join('|')
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source:
            'const key=' +
            JSON.stringify(cache) +
            ';const files=' +
            JSON.stringify(files) +
            ';' +
            "self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));" +
            "self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kok-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));" +
            "self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request,{ignoreVary:true}).then(async r=>r||(e.request.mode==='navigate'&&(await caches.match('./index.html',{ignoreVary:true})))||Response.error())));});",
        })
      },
    },
  ],
})
