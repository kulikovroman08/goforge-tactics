const BUILD="v29.10";
const CACHE="goforge-tactics-"+BUILD;
const SCRIPTS=["app.js","writing-bank.js","writing-ui.js","tasks.js","backend-labs.js","design-model.js","design-studio.js","live-labs.js","design-references.js","flow-model.js","theory.js","sync.js"];
const ASSETS=["./","./index.html","./manifest.webmanifest","./icon.svg",...SCRIPTS.map(file=>"./"+file+"?v="+BUILD)];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(new URL(url,self.registration.scope),{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("goforge-tactics-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=="GET"||url.origin!==self.location.origin||!e.request.url.startsWith(self.registration.scope))return;
 const isScript=url.pathname.endsWith(".js")&&url.searchParams.has("v");
 // A versioned script is immutable within this build, and the complete bundle
 // is precached before activation. Never store another build's script here.
 if(isScript){
  e.respondWith((async()=>{
   if(url.searchParams.get("v")===BUILD){const cached=await (await caches.open(CACHE)).match(e.request);if(cached)return cached;}
   try{return await fetch(e.request,{cache:"no-cache"})}catch{return Response.error();}
  })());return;
 }
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const r=await fetch(e.request,{cache:"no-cache"});
   if(r.ok){
    if(e.request.mode==="navigate"||url.pathname.endsWith("/index.html")){
     const html=await r.clone().text();
     // Do not combine newer HTML with older offline script assets.
     if(html.includes('window.GOFORGE_BUILD="'+BUILD+'"'))await cache.put(e.request,r.clone());
    }else await cache.put(e.request,r.clone());
   }
   return r;
  }catch{const saved=await cache.match(e.request);if(saved)return saved;if(e.request.mode==="navigate")return await cache.match("./index.html")||Response.error();return Response.error();}
 })());
});
