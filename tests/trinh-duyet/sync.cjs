const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path'),{spawn}=require('child_process');
const S=__dirname,L=console.log;let root=S+'/dist-main';const T={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f==='/')f='/index.html';const p=path.join(root,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(p)]||'text/plain'});r.end(fs.readFileSync(p))});
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;L(c?'ok  ':'SAI ',n,c?'':x)};
const emu=spawn('java',['-jar',S+'/../emu/fs.jar','--port','8811','--rules','/home/user/so-tay-chu-nhiem/firebase/firestore.rules','--project_id','demo-scn'],{stdio:['ignore','pipe','pipe'],env:{...process.env,JAVA_TOOL_OPTIONS:''}});let elog='';emu.stdout.on('data',d=>elog+=d);emu.stderr.on('data',d=>elog+=d);
const DB='http://127.0.0.1:8811/v1/projects/demo-scn/databases/(default)/documents/so_lop';
const names=['Nguyễn Gia An','Trần Bảo Châu','Lê Minh Đức','Phạm Thu Hà'];
const st=names.map((n,i)=>({id:'h'+i,stt:i+1,name:n,gender:'Nam',dob:'',parentPhone:'098765430'+i,parentName:'',group:'Tổ 1',notes:''}));
const rec=(id,s)=>({id,studentId:'h'+s,studentName:names[s],categoryId:'cat_1',categoryName:'Đi học muộn',group:'Chuyên cần',pointsDeducted:2,date:'2026-12-22',createdAt:'2026-12-22'});
const get=(p,k)=>p.evaluate(k=>JSON.parse(localStorage['sochunhiem_'+k+'_v1']||'[]'),k);
const put=(p,k,v)=>p.evaluate(([k,v])=>localStorage.setItem('sochunhiem_'+k+'_v1',JSON.stringify(v)),[k,v]);
const ids=async(p,k='records')=>(await get(p,k)).map(x=>x.id).sort().join();
const status=(p,t)=>p.locator('header button',{hasText:t}).waitFor({timeout:12000}).then(()=>true,()=>false);
const poke=p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')));
const add=async(p,...r)=>{await put(p,'records',[...await get(p,'records'),...r]);await p.reload()};
(async()=>{await new Promise(r=>srv.listen(8934,'127.0.0.1',r));for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:8811/');break}catch{await new Promise(r=>setTimeout(r,300))}}
const U='http://127.0.0.1:8934/';const b=await chromium.launch();const err=[];const dlg=[];let say=true;
const mk=async o=>{const c=await b.newContext({deviceScaleFactor:2,acceptDownloads:true,...o});await c.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());const p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>err.push(e.message));p.on('dialog',d=>{dlg.push(d.message());say?d.accept():d.dismiss()});return p};
const A=await mk({viewport:{width:1100,height:850}}),P=await mk({viewport:{width:390,height:844}});
await A.goto(U);await put(A,'class_info',{className:'9/2',schoolName:'THCS Thử',teacherName:'GV',teacherPhone:'',schoolYear:'2026-2027',currentSemester:'HK1',initialScore:100});await put(A,'students',st);await put(A,'records',[rec('r1',0),rec('r2',1)]);await put(A,'gateway_config',{webhookUrl:'https://x.vn',apiKey:'BIMAT',autoSendDelayMs:400});await A.reload();await A.waitForTimeout(400);
const dump=p=>p.evaluate(()=>JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('sochunhiem_')).sort().map(k=>[k,localStorage[k]])));const before=await dump(A);
root=S+'/dist-sync';await A.goto(U);await A.waitForTimeout(600);ok('nâng cấp: dữ liệu y nguyên',await dump(A)===before);
await A.getByRole('button',{name:'Đồng bộ'}).first().click();await A.screenshot({path:S+'/s1.png'});await A.getByRole('button',{name:/Bật đồng bộ/}).click();const code=(await A.getByText(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/).innerText());ok('tạo mã',!!code);ok('bật đồng bộ không đổi dữ liệu',await dump(A)===before);await A.screenshot({path:S+'/s2.png'});await A.getByRole('button',{name:'Đóng',exact:true}).first().click();
// quy tac
const lst=await fetch(DB);const x=(id,m='GET',body)=>fetch(DB+'/'+id,{method:m,body:body&&JSON.stringify({fields:body})}).then(r=>r.status);
const adm=await fetch(DB,{headers:{Authorization:'Bearer owner'}}).then(r=>r.json());const doc=adm.documents[0],did=doc.name.split('/').pop();
ok('quy tắc: cấm liệt kê',lst.status===403,lst.status);ok('quy tắc: cấm xóa',await x(did,'DELETE')===403);ok('quy tắc: cấm ghi rác/ghi lùi',await x(did,'PATCH',{a:{stringValue:'x'}})===403&&await x(did,'PATCH',doc.fields)===403&&await x('abc','PATCH',{...doc.fields,n:{integerValue:'1'}})===403);
const raw=Buffer.from(doc.fields.data.bytesValue,'base64').toString('latin1')+JSON.stringify(doc);ok('trên mạng không lộ tên, SĐT, mã, khóa API',![names[0],'0987654300','BIMAT',code,code.replace(/-/g,'')].some(s=>raw.includes(s)));
// dien thoai
await P.goto(U);await P.getByRole('button',{name:'Đồng bộ'}).first().click();await P.locator('#sync-code').fill('AAAABBBBCCCC');await P.getByRole('button',{name:'Nối máy này'}).click();await P.getByRole('alert').waitFor();ok('mã sai báo rõ',/Không tìm thấy mã/.test(await P.getByRole('alert').innerText()));
await P.locator('#sync-code').fill(code.toLowerCase());await P.getByRole('button',{name:'Nối máy này'}).click();ok('điện thoại nối được',await status(P,'Đã đồng bộ'));ok('đủ học sinh và lượt chấm',await ids(P)==='r1,r2'&&await ids(P,'students')==='h0,h1,h2,h3');await P.screenshot({path:S+'/s3.png'});await P.getByRole('button',{name:'Đóng',exact:true}).first().click();
// may 1 lam -> may 2 bam cap nhat
await A.locator('nav button').nth(2).click();await A.getByRole('button',{name:'Thêm HS'}).click();await A.locator('form input[type=text]').first().fill('Vũ Em Mới').catch(()=>{});await A.getByPlaceholder(/Nguyễn/).first().fill('Vũ Em Mới').catch(()=>{});await A.locator('form button[type=submit]').click();
await A.waitForTimeout(2600);ok('máy 1 tự gửi sau khi thao tác',await status(A,'Đã đồng bộ'));ok('có em mới trên máy 1',(await get(A,'students')).length===5);
await poke(P);await P.getByRole('button',{name:'Cập nhật',exact:true}).waitFor();ok('chưa bấm thì điện thoại chưa đổi',(await get(P,'students')).length===4);ok('báo đúng nội dung',await P.getByText('thêm 1 học sinh').count()===1);await P.screenshot({path:S+'/s4.png'});
await P.getByRole('button',{name:'Cập nhật',exact:true}).click();ok('bấm Cập nhật',await status(P,'Đã đồng bộ'));ok('điện thoại có em mới',(await get(P,'students')).length===5);await P.locator('nav button').nth(2).click();ok('hiện ngay không cần tải lại',await P.getByText('Vũ Em Mới').count()>0);
// hai may cung lam khi mat mang
await P.context().setOffline(true);await P.evaluate(()=>0);await put(P,'records',[...await get(P,'records').then(r=>r.filter(z=>z.id!=='r2')),rec('p1',2)]);await poke(P);ok('mất mạng: báo chưa đồng bộ',await status(P,'Chưa đồng bộ'));ok('mất mạng: cảnh báo chưa gửi',await P.getByText(/chưa gửi được/).count()===1);await P.screenshot({path:S+'/s5.png'});
await add(A,rec('a1',3));ok('máy 1 gửi',await status(A,'Đã đồng bộ'));await P.context().setOffline(false);await P.reload();await P.getByRole('button',{name:'Cập nhật',exact:true}).waitFor();ok('báo thay đổi máy này sẽ được gộp',await P.getByText(/gộp chung/).count()===1);await P.getByRole('button',{name:'Cập nhật',exact:true}).click();await status(P,'Đã đồng bộ');ok('điện thoại gộp đủ hai bên',await ids(P)==='a1,p1,r1',await ids(P));
await poke(A);await A.getByRole('button',{name:'Cập nhật',exact:true}).click();await status(A,'Đã đồng bộ');ok('máy 1 cũng đủ',await ids(A)==='a1,p1,r1',await ids(A));ok('khóa cổng gửi tin giữ riêng máy 1',(await get(A,'gateway_config')).apiKey==='BIMAT'&&!(await get(P,'gateway_config')).apiKey);
// gui cung luc
await Promise.all([add(A,rec('a2',0)),add(P,rec('p2',1))]);await A.waitForTimeout(2500);for(const m of [A,P,A,P]){await poke(m);await m.waitForTimeout(700);const u=m.getByRole('button',{name:'Cập nhật',exact:true});if(await u.count())await u.click();await m.waitForTimeout(900)}
ok('gửi cùng lúc: hai máy giống nhau, đủ cả',await ids(A)==='a1,a2,p1,p2,r1'&&await ids(P)===await ids(A),await ids(A)+' / '+await ids(P));
// xoa nham het
await A.bringToFront();const many=Array.from({length:40},(_,i)=>rec('m'+i,i%4));await add(A,...many);await status(A,'Đã đồng bộ');const full=await ids(A);await put(A,'records',[]);await put(A,'students',[]);await A.reload();ok('xóa nhiều: giữ lại hỏi',await status(A,'Cần xem'));await poke(P);await P.waitForTimeout(900);const uu=P.getByRole('button',{name:'Cập nhật',exact:true});if(await uu.count())await uu.click();await status(P,'Đã đồng bộ');ok('không lan sang điện thoại',await ids(P)===full);
await A.locator('header button',{hasText:'Cần xem'}).click();await A.screenshot({path:S+'/s6.png'});await A.getByRole('button',{name:/Lấy lại dữ liệu/}).click();await status(A,'Đã đồng bộ');ok('lấy lại đủ',await ids(A)===full&&(await get(A,'students')).length===5);await A.getByRole('button',{name:'Đóng',exact:true}).first().click();
await put(A,'records',[]);await A.reload();await A.locator('header button',{hasText:'Cần xem'}).click();await A.getByRole('button',{name:/Đúng, xóa/}).click();ok('xác nhận xóa thì gửi',await status(A,'Đã đồng bộ')&&(await get(A,'records')).length===0);await A.getByRole('button',{name:'Đóng',exact:true}).first().click();
say=false;await poke(P);await uu.click();await P.waitForTimeout(700);ok('điện thoại hỏi trước khi xóa theo, từ chối thì giữ',await ids(P)===full&&/sẽ xóa/.test(dlg.at(-1)));say=true;
// xoa du lieu trinh duyet nhung con lien ket
await P.evaluate(()=>localStorage.clear());await P.reload();ok('trình duyệt mất dữ liệu: không đẩy bản rỗng, cho lấy lại',await P.getByText(/lấy lại toàn bộ|thêm .* học sinh/).first().waitFor().then(()=>true,()=>false));await uu.click();await status(P,'Đã đồng bộ');ok('lấy lại được lớp',(await get(P,'students')).length===5);
const w=await P.evaluate(()=>document.documentElement.scrollWidth);ok('không tràn ngang',w<=390,w);
// du lieu ca nam
const big=Array.from({length:9000},(_,i)=>({...rec('b'+Math.random().toString(36).slice(2),i%4),createdAt:new Date(1.79e12+i*1e6).toISOString()}));await put(A,'records',big);const t=Date.now();await A.reload();await A.waitForTimeout(500);const good=await status(A,'Đã đồng bộ');const d2=(await fetch(DB,{headers:{Authorization:'Bearer owner'}}).then(r=>r.json())).documents.find(z=>z.name.endsWith(did));ok('9000 lượt chấm vẫn gửi được',good&&d2.fields.data.bytesValue.length>50000,(await A.locator('header').innerText()));L('    dung lượng gửi KB',Math.round(d2.fields.data.bytesValue.length*.75/1024),'ms',Date.now()-t);
ok('không lỗi trang',!err.length,err.join('|'));await b.close();srv.close();emu.kill();L('SO LOI',bad);process.exit(0)})().catch(e=>{L('HỎNG',e.message.slice(0,600),elog.slice(-300));emu.kill();process.exit(1)});
