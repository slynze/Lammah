const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-now';
const DATA_FILE = path.join(process.env.DATA_DIR || __dirname, 'data.json');
fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
const PUBLIC = path.join(__dirname, 'public');
let data = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) : { family: [], question: null, answers: [], suspicious: [], scores: {}, published: false, season: 1, editLimit: 1 };
const sessions = new Set();
const clients = new Set();
function save() { fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2)); }
function broadcast() { for (const res of clients) res.write(`event: update\ndata: ${JSON.stringify({ published: data.published, question: data.question && { text: data.question.text, hint: data.question.hint, startsAt: data.question.startsAt }, scores: data.scores, season: data.season })}\n\n`); }
function json(res, code, value) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); }
function readBody(req) { return new Promise((resolve, reject) => { let s=''; req.on('data', c => { s+=c; if(s.length>100000) reject(new Error('too large')); }); req.on('end',()=>{try{resolve(JSON.parse(s||'{}'))}catch{reject(new Error('bad json'))}}); }); }
function isAdmin(req) { return (req.headers.cookie||'').split(';').some(c=>{const [k,v]=c.trim().split('=');return k==='admin'&&sessions.has(v)}); }
function norm(s) { return String(s||'').normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/[ى]/g,'ي').replace(/[ة]/g,'ه').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\p{L}\p{N}]/gu,''); }
function publicState() { const q=data.question; return { family:data.family, question:q?{text:Date.now()<Date.parse(q.startsAt)?'':q.text,hint:Date.now()<Date.parse(q.startsAt)?'':q.hint,startsAt:q.startsAt}:null, started:!!q&&Date.now()>=Date.parse(q.startsAt), published:data.published, winners:data.published?data.winners||[]:[], gift:data.published?q.gift:'', scores:data.scores, season:data.season, editLimit:data.editLimit, adhkar:q?.dhikr?[q.dhikr]:['سبحان الله وبحمده، سبحان الله العظيم','لا حول ولا قوة إلا بالله','أستغفر الله وأتوب إليه','اللهم صل وسلم على نبينا محمد'] }; }
const routes = http.createServer(async (req,res)=>{
  const u=new URL(req.url,'http://localhost');
  try {
    if(u.pathname==='/api/events'){res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});res.write('retry: 3000\n\n');clients.add(res);req.on('close',()=>clients.delete(res));return;}
    if(u.pathname==='/api/state'&&req.method==='GET') return json(res,200,publicState());
    if(u.pathname==='/api/login'&&req.method==='POST'){const b=await readBody(req);if(b.password!==PASSWORD)return json(res,401,{error:'كلمة المرور غير صحيحة'});const token=crypto.randomBytes(32).toString('hex');sessions.add(token);res.setHeader('Set-Cookie',`admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`);return json(res,200,{ok:true});}
    if(u.pathname.startsWith('/api/admin/')&&!isAdmin(req))return json(res,401,{error:'يلزم تسجيل دخول المشرف'});
    if(u.pathname==='/api/admin/state')return json(res,200,{...publicState(),question:data.question,answers:data.answers,suspicious:data.suspicious||[],editLimit:data.editLimit,family:data.family});
    if(u.pathname==='/api/answer'&&req.method==='POST'){const b=await readBody(req);if(!data.question)return json(res,400,{error:'لا يوجد سؤال منشور'});const name=String(b.name||'').trim().slice(0,50),answer=String(b.answer||'').trim().slice(0,300);if(Date.now()<Date.parse(data.question.startsAt)){data.suspicious=data.suspicious||[];data.suspicious.push({name,time:new Date().toISOString(),reason:'محاولة قبل البداية'});save();broadcast();return json(res,400,{error:'لم يبدأ التحدي بعد'});}if(!name||!answer)return json(res,400,{error:'اكتب اسمك وإجابتك'});let a=data.answers.find(x=>norm(x.name)===norm(name));if(a){if(a.edits>=data.editLimit)return json(res,400,{error:'استخدمت عدد التعديلات المتاح'});a.answer=answer;a.time=new Date().toISOString();a.edits++;a.flag='';}else{a={name,answer,time:new Date().toISOString(),edits:0,verdict:data.question.accepted.some(x=>norm(x)===norm(answer)),flag:''};data.answers.push(a);}save();broadcast();return json(res,200,{ok:true,dhikr:data.question.dhikr||null,edits:a.edits,editLimit:data.editLimit});}
    if(u.pathname==='/api/admin/question'&&req.method==='POST'){const b=await readBody(req);if(!b.text||!b.accepted?.length||!b.startsAt)return json(res,400,{error:'أكمل السؤال والإجابات المقبولة وموعد البدء'});data.question={text:String(b.text),hint:String(b.hint||''),accepted:b.accepted.map(String),gift:String(b.gift||''),startsAt:new Date(b.startsAt).toISOString(),dhikr:String(b.dhikr||'')};data.family=(b.family||[]).map(String).filter(Boolean);data.editLimit=Math.max(0,Math.min(20,Number(b.editLimit)||0));data.answers=[];data.suspicious=[];data.published=false;data.winners=[];save();broadcast();return json(res,200,{ok:true});}
    if(u.pathname==='/api/admin/verdict'&&req.method==='POST'){const b=await readBody(req);const a=data.answers[Number(b.index)];if(!a)return json(res,404,{error:'الإجابة غير موجودة'});a.verdict=!!b.verdict;a.flag='';save();return json(res,200,{ok:true});}
    if(u.pathname==='/api/admin/publish'&&req.method==='POST'){if(data.published)return json(res,400,{error:'أُعلنت نتيجة هذا الأسبوع بالفعل'});const valid=data.answers.filter(a=>a.verdict).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));data.winners=valid.slice(0,3).map((a,i)=>({name:a.name,medal:['🥇','🥈','🥉'][i]}));for(const a of valid.slice(0,3))data.scores[a.name]=(data.scores[a.name]||0)+([3,2,1][valid.indexOf(a)]||0);data.published=true;save();broadcast();return json(res,200,{ok:true});}
    if(u.pathname==='/api/admin/season'&&req.method==='POST'){data.scores={};data.season++;save();broadcast();return json(res,200,{ok:true});}
    if(u.pathname.startsWith('/api/'))return json(res,404,{error:'غير موجود'});
    const file=u.pathname==='/'?path.join(PUBLIC,'index.html'):path.join(PUBLIC,path.normalize(u.pathname).replace(/^[/\\]+/,''));if(!file.startsWith(PUBLIC))return json(res,403,{error:'ممنوع'});if(!fs.existsSync(file))return json(res,404,{error:'غير موجود'});res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});fs.createReadStream(file).pipe(res);
  } catch(e) { json(res,400,{error:e.message||'خطأ'}); }
});
httpServerListen();
function httpServerListen(){routes.listen(PORT,'0.0.0.0',()=>console.log(`مسابقة العائلة تعمل على http://localhost:${PORT}`));}
