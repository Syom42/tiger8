import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer, preview } from 'vite';
import { loadPilot } from './import-israel-foods.mjs';

const outDir = await mkdtemp(join(tmpdir(), 'tiger8-food-demo-'));
const rows = await loadPilot();
const loader = await createServer({ configFile:false, envDir:false, server:{middlewareMode:true,hmr:false}, optimizeDeps:{noDiscovery:true} });
let catalog, mealInput;
try {
  const { catalogFoods } = await loader.ssrLoadModule('/shared/israelCatalog.ts');
  ({ mealInput } = await loader.ssrLoadModule('/shared/food.ts'));
  catalog = catalogFoods(rows.map(r => ({...r,sourceName:r.source_name})));
} finally { await loader.close(); }

const meals = new Map();
await build({
  envDir:false, publicDir:false, define:{'import.meta.env.VITE_ISRAEL_FOOD_PILOT':'"1"'},
  build:{outDir}, plugins:[{name:'local-food-entry',enforce:'pre',transform(_,id){
    if (id.replaceAll('\\','/').endsWith('/src/main.tsx')) return `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {FoodScreen} from './app/screens/FoodScreen'; import './styles/index.css';
      document.documentElement.dir='rtl';
      createRoot(document.getElementById('root')).render(<main><aside style={{padding:12}}>הדגמה מקומית · 75 מזונות · ללא חיבור לחשבון</aside><FoodScreen/></main>);
    `;
  }}],
});
const server = await preview({
  configFile:false,envDir:false,build:{outDir},preview:{host:'127.0.0.1',port:5274,strictPort:true},
  plugins:[{name:'isolated-journal',configurePreviewServer(s){
    s.middlewares.use('/api',async (req,res)=>{
      const url=new URL(req.url,'http://127.0.0.1');
      const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
      if(req.method==='GET' && url.pathname==='/food/israel') return reply(200,catalog);
      if(req.method==='GET' && url.pathname==='/food/meals') return reply(200,[...meals.values()].filter(m=>m.date===url.searchParams.get('date')));
      const id=/^\/food\/meals\/([\da-f-]{36})$/i.exec(url.pathname)?.[1];
      if(id && req.method==='DELETE') return reply(meals.delete(id)?200:404,{id});
      if(id && req.method==='PUT'){
        try {
          let body=''; for await(const part of req){body+=part;if(body.length>64000)return reply(413,{error:'Meal too large'});}
          const parsed=mealInput.safeParse(JSON.parse(body));
          if(!parsed.success)return reply(400,{error:'Invalid meal'});
          const meal={id,...parsed.data}; meals.set(id,meal); return reply(200,meal);
        } catch(error){return reply(400,{error:String(error)});}
      }
      reply(404,{error:'This service is not enabled in the local catalog demo'});
    });
  }}],
});
server.printUrls();
for(const signal of ['SIGINT','SIGTERM']) process.once(signal,async()=>{
  await server.close();await rm(outDir,{recursive:true});process.exit(0);
});
