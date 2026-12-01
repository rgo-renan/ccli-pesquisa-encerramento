// Servidor local: serve public/ e roda as funções reais com um mock do Netlify Blobs.
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const mem = new Map();
const store = { async setJSON(k,v,o={}){ if(o.onlyIfNew&&mem.has(k)) return {modified:false}; mem.set(k,JSON.stringify(v)); return {modified:true}; },
  async get(k){ return mem.has(k)? JSON.parse(mem.get(k)) : null; }, async delete(k){ mem.delete(k); },
  async list({prefix}){ return {blobs:[...mem.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}; } };
globalThis.Netlify = { env: { get: (k) => ({ GESTAO_CHAVE: "teste123" })[k] } };
// injeta o mock no lugar de @netlify/blobs
import { transformSync } from "esbuild";
const load = async (f) => { let src = fs.readFileSync(f,"utf8").replace(/import \{ getStore \} from "@netlify\/blobs";/, "const getStore = () => globalThis.__store;");
  src = transformSync(src,{loader:"ts",format:"esm"}).code.replace(/import[^;]*@netlify\/functions[^;]*;/g,"");
  const tmp = f.replace(/\.mts$/, ".tmp.mjs"); fs.writeFileSync(tmp, src); const m = await import(tmp); fs.unlinkSync(tmp); return m.default; };
globalThis.__store = store;
const enviar = await load(path.resolve("netlify/functions/enviar.mts")), api = await load(path.resolve("netlify/functions/api.mts"));
const types = {".html":"text/html",".js":"text/javascript",".png":"image/png",".css":"text/css"};
http.createServer(async (req,res)=>{
  const u = new URL(req.url, "http://x");
  if (u.pathname.startsWith("/api/")) {
    const body = await new Promise(r=>{let d="";req.on("data",c=>d+=c);req.on("end",()=>r(d));});
    const rq = new Request("http://localhost"+req.url,{method:req.method,headers:req.headers,body:["GET","HEAD"].includes(req.method)?undefined:body});
    const out = await (u.pathname==="/api/enviar"?enviar:api)(rq,{});
    res.writeHead(out.status,{"content-type":"application/json"}); res.end(await out.text()); return;
  }
  let p = path.join("public", u.pathname); if (fs.existsSync(p)&&fs.statSync(p).isDirectory()) p=path.join(p,"index.html");
  if(!fs.existsSync(p)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{"content-type":types[path.extname(p)]||"application/octet-stream"}); fs.createReadStream(p).pipe(res);
}).listen(8899,()=>console.log("ok 8899"));
