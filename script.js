(function(){
"use strict";
var KEY="estudo-timer:v1";
var data={days:{},subs:[],slog:{},weeks:[],lastWeek:null,cfg:{standbyMin:5,meta:4,auto:true,bg:false,theme:"dark",active:null}};var endT=null;
try{var raw=localStorage.getItem(KEY);if(raw){var o=JSON.parse(raw);data.days=o.days||{};data.run=o.run||null;data.subs=o.subs||[];data.slog=o.slog||{};data.weeks=o.weeks||[];data.lastWeek=o.lastWeek||null;Object.assign(data.cfg,o.cfg||{});}}catch(e){}
function save(){try{data.run=state==="estudando"?{t:Date.now()}:null;localStorage.setItem(KEY,JSON.stringify(data));}catch(e){}}
document.documentElement.dataset.theme=data.cfg.theme;
var loadedRun=data.run||null;data.run=null;

var $=function(id){return document.getElementById(id)};
var DIAS=["dom","seg","ter","qua","qui","sex","sáb"],MESES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
function pad(n){return String(n).padStart(2,"0")}
function key(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function day0(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function addDays(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
function addMonths(d,n){var t=new Date(d.getFullYear(),d.getMonth()+n,1);var last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();return new Date(t.getFullYear(),t.getMonth(),Math.min(d.getDate(),last))}
function monday(d){return addDays(d,-((d.getDay()+6)%7))}
function get(d){return data.days[key(d)]||0}
function sum(a,b){var t=0;for(var d=day0(a);d<=b;d=addDays(d,1))t+=get(d);return t}
function hms(s){return pad(Math.floor(s/3600))+":"+pad(Math.floor(s%3600/60))+":"+pad(s%60)}
function hm(s){return Math.floor(s/3600)+"h "+pad(Math.floor(s%3600/60))+"min"}

/* ---------- motor ---------- */
var wasHid=false,state="parado",last=Date.now(),carry=0,session=0,lastAct=Date.now(),lastSave=0,n=0;
function addToday(sec){var k=key(new Date());data.days[k]=Math.max(0,(data.days[k]||0)+sec);var a=data.cfg.active;if(a&&subOf(a)){var L=data.slog[a]=data.slog[a]||{};L[k]=Math.max(0,(L[k]||0)+sec)}}
function touch(){lastAct=Date.now();if(state==="standby"&&data.cfg.auto){state="estudando";last=Date.now();carry=0}}
["mousemove","mousedown","keydown","wheel","touchstart","scroll"].forEach(function(ev){window.addEventListener(ev,touch,{passive:true})});
function tick(){
  var now=Date.now(),delta=(now-last)/1000;last=now;n++;weekRoll();
  if(state==="estudando"){
    if(delta>43200||(delta>120&&!wasHid))delta=1;
    carry+=delta;var whole=Math.floor(carry);carry-=whole;
    if(whole>0){addToday(whole);session+=whole}
    var limit=data.cfg.standbyMin*60,idle=(now-lastAct)/1000;
    if(data.cfg.standby!==false&&!document.hidden&&document.hasFocus()&&idle>=limit){addToday(-limit);session=Math.max(0,session-limit);state="standby";save();notify()}
  }
  if(now-lastSave>15000){lastSave=now;save()}
  wasHid=document.hidden;render();if(n%15===0)heavy();
}
function notify(){try{if("Notification" in window&&Notification.permission==="granted")new Notification("Estudo Timer",{body:"Timer pausado por inatividade (standby)."})}catch(e){}}
$("toggle").onclick=function(){
  if(state==="estudando"){state="pausado";save()}
  else{state="estudando";last=Date.now();carry=0;lastAct=Date.now();
    try{if("Notification" in window&&Notification.permission==="default")Notification.requestPermission()}catch(e){}}
  render();
};
$("end").onclick=function(){
  var b=this;
  if(!endT){b.textContent="Confirmar encerramento";endT=setTimeout(function(){endT=null;b.textContent="Encerrar o dia"},4000);return}
  clearTimeout(endT);endT=null;b.textContent="Encerrar o dia";state="parado";session=0;carry=0;save();render();heavy();
};

/* ---------- visual ---------- */
var ST={estudando:["Estudando agora","Pausar"],pausado:["Pausado","Retomar estudo"],standby:["Standby: sem atividade","Retomar estudo"],parado:["Parado","Iniciar estudo"]};
function spark(v){var m=Math.max.apply(null,v.concat([1]));return '<div class="sp" aria-hidden="true">'+v.map(function(x){return '<i style="height:'+Math.round(x/m*100)+'%"></i>'}).join("")+'</div>'}
function render(){
  var now=new Date(),today=day0(now),t=get(now),s=ST[state];
  $("clock").textContent=hms(t);
  $("sess").textContent="Sessão atual: "+hm(session);
  var ac=subOf(data.cfg.active);$("status").textContent=s[0]+(ac?" · "+ac.name:"");$("hero").dataset.s=state;$("toggle").textContent=s[1];
  document.title=(state==="estudando"?"▶ ":"")+hms(t)+" · Estudo Timer";

  var goalD=data.cfg.meta*3600,pd=goalD>0?t/goalD:0,C=2*Math.PI*52;
  $("ring").innerHTML='<svg viewBox="0 0 120 120" role="img" aria-label="Meta de hoje: '+Math.round(pd*100)+'%"><circle class="tr" cx="60" cy="60" r="52" fill="none" stroke-width="12"/><circle class="fl" cx="60" cy="60" r="52" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+C+'" stroke-dashoffset="'+C*(1-Math.min(1,pd))+'" transform="rotate(-90 60 60)"/><text class="n" x="60" y="66" text-anchor="middle">'+Math.round(pd*100)+'%</text><text class="l" x="60" y="82" text-anchor="middle">'+(pd>=1?"META BATIDA":"faltam "+hm(Math.max(0,goalD-t)))+'</text></svg><div class="sub">Meta de hoje: '+data.cfg.meta+'h</div>';

  var ws=monday(today),ms=new Date(today.getFullYear(),today.getMonth(),1),ys=new Date(today.getFullYear(),0,1);
  var dm=new Date(today.getFullYear(),today.getMonth()+1,0).getDate(),dy=Math.round((new Date(today.getFullYear(),11,31)-new Date(today.getFullYear(),0,0))/864e5);
  var P=[["b1","Esta semana",ws,7,function(d,k){return addDays(d,7*k)},function(){var v=[];for(var i=0;i<7;i++)v.push(get(addDays(ws,i)));return v}],
         ["b2","Este mês",ms,dm,function(d,k){return addMonths(d,k)},function(){var v=[];for(var i=0;i<dm;i++)v.push(get(addDays(ms,i)));return v}],
         ["b3","Este ano",ys,dy,function(d,k){return addMonths(d,12*k)},function(){var v=[];for(var i=0;i<12;i++)v.push(sum(new Date(ys.getFullYear(),i,1),new Date(ys.getFullYear(),i+1,0)));return v}]];
  var tk="";
  P.forEach(function(p){
    var cur=sum(p[2],today),prev=sum(p[4](p[2],-1),p[4](today,-1)),goal=data.cfg.meta*3600*p[3],pct=goal>0?Math.round(cur*100/goal):0;
    var dl=prev===0?(cur>0?"Sem dados no período anterior":"Ainda sem horas"):((cur>=prev?"+":"")+Math.round((cur-prev)/prev*100)+"% sobre o mesmo trecho anterior ("+hm(prev)+")");
    $(p[0]).innerHTML='<h2>'+p[1]+'</h2><div class="h">'+hm(cur)+'</div>'+p[5]()+'<div><div class="pc"><span>'+pct+'% da meta</span><span>'+p[3]+' dias</span></div><div class="pb"><i style="width:'+Math.min(100,pct)+'%"></i></div></div><div class="dl">'+dl+'</div>';
    tk+=p[1].toUpperCase()+" "+hm(cur)+" ◆ ";
  });
}
$("modes").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;mode=b.dataset.m;[].forEach.call(this.children,function(x){x.classList.toggle("on",x===b)});renderChart()});
var mode="d";
function renderChart(){
  var today=day0(new Date()),items=[],goal=0,i;
  if(mode==="d"){for(i=13;i>=0;i--){var d=addDays(today,-i);items.push([pad(d.getDate())+"/"+pad(d.getMonth()+1),get(d)/3600])}goal=data.cfg.meta}
  else if(mode==="w"){var mo=monday(today);for(i=11;i>=0;i--){var a=addDays(mo,-7*i);items.push([pad(a.getDate())+"/"+pad(a.getMonth()+1),sum(a,addDays(a,6))/3600])}goal=data.cfg.meta*7}
  else{for(i=11;i>=0;i--){var f=new Date(today.getFullYear(),today.getMonth()-i,1),l=new Date(f.getFullYear(),f.getMonth()+1,0);items.push([MESES[f.getMonth()],sum(f,l)/3600])}}
  var max=Math.max(1,goal,Math.max.apply(null,items.map(function(x){return x[1]})))*1.1,h="";
  items.forEach(function(x){h+='<div class="col"><em>'+(x[1]>0?x[1].toFixed(1):"")+'</em><b style="height:'+(x[1]/max*88)+'%"></b><span>'+x[0]+'</span></div>'});
  if(goal>0)h+='<div class="goal" style="bottom:'+(goal/max*88)+'%"><small>meta</small></div>';
  $("chart").innerHTML=h;
}
function renderHeat(){
  var today=day0(new Date()),start=addDays(monday(today),-7*16),h="",g=data.cfg.meta*3600;
  for(var i=0;i<119;i++){
    var d=addDays(start,i);
    if(d>today){h+='<i data-f="1"></i>';continue}
    var s=get(d),r=g>0?s/g:0,lv=s===0?0:r<.34?22:r<.67?48:r<1?74:100;
    h+='<i title="'+pad(d.getDate())+"/"+pad(d.getMonth()+1)+": "+hm(s)+'" style="'+(lv?"background:color-mix(in oklch,var(--bar) "+lv+"%,var(--cell))":"")+'"></i>';
  }
  $("heat").innerHTML=h;
}
function renderRows(){
  var ks=Object.keys(data.days),tk=key(new Date());if(ks.indexOf(tk)<0)ks.push(tk);
  ks.sort().reverse();var g=data.cfg.meta*3600,h="";
  ks.slice(0,180).forEach(function(k){var p=k.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]),s=data.days[k]||0;
    h+="<tr><td>"+p[2]+"/"+p[1]+"/"+p[0]+"</td><td>"+DIAS[d.getDay()]+"</td><td>"+hm(s)+"</td><td>"+(g>0?Math.round(s*100/g)+"%":"-")+"</td></tr>"});
  $("rows").innerHTML=h;
}
function heavy(){renderChart();renderHeat();renderRows();renderList();renderStats()}
$("adjBtn").onclick=function(){
  var hid=$("adj").classList.toggle("hide");this.textContent=hid?"Ajustar tempo":"Fechar ajuste";
  if(!hid){$("aDate").value=key(new Date());$("aDate").max=key(new Date())}
};
$("adj").addEventListener("click",function(e){
  var b=e.target.closest("button[data-op]");if(!b)return;
  var hs=$("aH").value,ms=$("aM").value,msg=$("aMsg");
  if(hs===""&&ms===""){msg.textContent="Informe horas ou minutos.";return}
  var sec=Math.round(Math.max(0,parseFloat(hs)||0)*3600+Math.max(0,parseFloat(ms)||0)*60);
  var dv=$("aDate").value||key(new Date()),p=dv.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]);
  if(d>day0(new Date())){msg.textContent="Escolha hoje ou uma data passada.";return}
  var k=key(d),old=data.days[k]||0,op=b.dataset.op;
  var nv=Math.min(86400,op==="set"?sec:op==="add"?old+sec:Math.max(0,old-sec));
  data.days[k]=nv;
  if(k===key(new Date()))session=Math.max(0,session+(nv-old));
  save();render();heavy();
  msg.textContent=pad(d.getDate())+"/"+pad(d.getMonth()+1)+": "+hm(old)+" para "+hm(nv)+".";
});
/* ---------- matérias e tarefas ---------- */
var COLORS=["oklch(0.89 0.2 125)","oklch(0.85 0.16 85)","oklch(0.76 0.17 350)","oklch(0.68 0.21 35)","oklch(0.78 0.13 240)","oklch(0.8 0.14 175)"];
var selSub=data.subs.length?data.subs[0].id:null,delArm=null;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,5)}
function subOf(id){for(var i=0;i<data.subs.length;i++)if(data.subs[i].id===id)return data.subs[i];return null}
function sSum(id,a,b){var L=data.slog[id]||{},t=0;for(var d=day0(a);d<=b;d=addDays(d,1))t+=L[key(d)]||0;return t}
function sTotal(id){var L=data.slog[id]||{},t=0;for(var k in L)t+=L[k];return t}
function logSub(id,k,delta){var L=data.slog[id]=data.slog[id]||{},old=L[k]||0,nv=Math.max(0,old+delta),real=nv-old;L[k]=nv;data.days[k]=Math.max(0,(data.days[k]||0)+real);if(k===key(new Date()))session=Math.max(0,session+real);return real}
function renderList(){
  var today=day0(new Date()),ws=monday(today),h="",seg="",lg=[],tot=0,w=data.subs.map(function(s){var v=sSum(s.id,ws,today);tot+=v;return v});
  data.subs.forEach(function(s,i){
    var open=s.tasks.filter(function(t){return !t.done}).length;
    h+='<button class="si'+(s.id===selSub?" on":"")+'" data-id="'+s.id+'"><i class="sw" style="background:'+s.color+'"></i><span class="nm">'+esc(s.name)+(data.cfg.active===s.id?" ●":"")+'</span><small>'+open+" tarefa"+(open===1?"":"s")+" · "+hm(sSum(s.id,today,today))+'</small></button>';
    if(w[i]>0){seg+='<i style="flex:'+w[i]+';background:'+s.color+'" title="'+esc(s.name)+'"></i>';lg.push(esc(s.name)+" "+hm(w[i]))}
  });
  $("subList").innerHTML=h||'<p class="note">Nenhuma matéria ainda.</p>';
  $("wkBar").innerHTML=seg;renderTDash();syncAct();
  var nw=new Date(),rm=addDays(monday(day0(nw)),7)-nw;
  $("wkReset").textContent="As tarefas zeram no domingo à meia-noite (em "+Math.floor(rm/864e5)+"d "+Math.floor(rm%864e5/36e5)+"h) e as horas da semana ficam salvas abaixo.";
  $("wkLg").innerHTML=tot?"Esta semana: "+lg.join(" · "):"Nenhuma hora registrada por matéria nesta semana. Escolha uma matéria e use “Contar no cronômetro”.";
}
function renderStats(){
  var s=subOf(selSub),el=$("sStats");if(!s||!el)return;var t=day0(new Date());
  el.innerHTML='<div><b>'+hm(sSum(s.id,t,t))+'</b>hoje</div><div><b>'+hm(sSum(s.id,monday(t),t))+'</b>semana</div><div><b>'+hm(sTotal(s.id))+'</b>total</div>';
}
function renderTasks(){
  var s=subOf(selSub),el=$("tList");if(!s||!el)return;
  function row(t){return '<div class="tk2'+(t.done?" d":"")+'"><input type="checkbox" data-tid="'+t.id+'"'+(t.done?" checked":"")+' aria-label="Concluir tarefa"><span>'+esc(t.t)+'</span><button data-del="'+t.id+'" aria-label="Excluir tarefa">×</button></div>'}
  var o=s.tasks.filter(function(t){return !t.done}),d=s.tasks.filter(function(t){return t.done});
  el.innerHTML=(o.map(row).join("")||'<p class="note">Sem tarefas pendentes.</p>')+(d.length?'<div class="lg" style="margin:14px 0 2px">Concluídas ('+d.length+')</div>'+d.map(row).join(""):"");
}
function renderDetail(){
  var s=subOf(selSub),el=$("subDet");delArm=null;
  if(!s){el.innerHTML='<p class="note">Crie uma matéria para organizar tarefas e registrar horas.</p>';return}
  var on=data.cfg.active===s.id,td=key(new Date());
  el.innerHTML='<h3><i class="sw" style="background:'+s.color+'"></i>'+esc(s.name)+'</h3>'
   +'<div class="btns" style="margin:0"><button data-a="act">'+(on?"Parar de contar nesta matéria":"Contar no cronômetro")+'</button><button class="sec" data-a="del">Excluir matéria</button></div>'
   +'<div class="stats" id="sStats"></div>'
   +'<div class="adj2"><input type="date" id="lD" aria-label="Data"><input type="number" id="lH" min="0" max="24" placeholder="h" aria-label="Horas"><input type="number" id="lM" min="0" max="59" placeholder="min" aria-label="Minutos"><button data-a="ladd">Lançar horas</button><button class="sec" data-a="lsub">Remover horas</button><span class="sub" id="lMsg" aria-live="polite"></span></div>'
   +'<div class="add" style="margin-top:20px"><input type="text" id="tNew" placeholder="Adicionar tarefa" maxlength="120" aria-label="Nova tarefa"><button data-a="tadd">Adicionar</button></div><div id="tList"></div>';
  $("lD").value=td;$("lD").max=td;renderStats();renderTasks();
}
function selectSub(id){selSub=id;renderList();renderDetail()}
function addSub(){var i=$("sName"),nm=i.value.trim();if(!nm)return;var id=uid();data.subs.push({id:id,name:nm.slice(0,40),color:COLORS[data.subs.length%COLORS.length],tasks:[]});data.slog[id]={};i.value="";save();selectSub(id)}
function addTask(){var s=subOf(selSub),i=$("tNew");if(!s||!i)return;var v=i.value.trim();if(!v)return;s.tasks.push({id:uid(),t:v,done:false});i.value="";save();renderTasks();renderList();i.focus()}
$("subList").addEventListener("click",function(e){var b=e.target.closest(".si");if(b)selectSub(b.dataset.id)});
$("sAdd").onclick=addSub;
$("sName").addEventListener("keydown",function(e){if(e.key==="Enter")addSub()});
$("subDet").addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target.id==="tNew")addTask()});
$("subDet").addEventListener("change",function(e){var id=e.target.dataset&&e.target.dataset.tid,s=subOf(selSub);if(!id||!s)return;setDone(id,e.target.checked);save();renderTasks();renderList()});
$("subDet").addEventListener("click",function(e){
  var s=subOf(selSub),x=e.target.closest("button");if(!s||!x)return;
  if(x.dataset.del){s.tasks=s.tasks.filter(function(t){return t.id!==x.dataset.del});save();renderTasks();renderList();return}
  var a=x.dataset.a;
  if(a==="act"){data.cfg.active=data.cfg.active===s.id?null:s.id;save();renderDetail();renderList();render()}
  else if(a==="del"){
    if(delArm!==s.id){delArm=s.id;x.textContent="Confirmar exclusão";setTimeout(function(){delArm=null;x.textContent="Excluir matéria"},4000);return}
    data.subs=data.subs.filter(function(q){return q.id!==s.id});delete data.slog[s.id];
    if(data.cfg.active===s.id)data.cfg.active=null;
    selSub=data.subs.length?data.subs[0].id:null;save();renderList();renderDetail();render();
  }
  else if(a==="tadd")addTask();
  else if(a==="ladd"||a==="lsub"){
    var hs=$("lH").value,ms=$("lM").value,msg=$("lMsg");
    if(hs===""&&ms===""){msg.textContent="Informe horas ou minutos.";return}
    var sec=Math.round(Math.max(0,parseFloat(hs)||0)*3600+Math.max(0,parseFloat(ms)||0)*60);
    var p=($("lD").value||key(new Date())).split("-"),d=new Date(+p[0],+p[1]-1,+p[2]);
    if(d>day0(new Date())){msg.textContent="Escolha hoje ou uma data passada.";return}
    var real=logSub(s.id,key(d),a==="ladd"?sec:-sec);
    save();render();heavy();
    msg.textContent=(real>=0?"Lançado ":"Removido ")+hm(Math.abs(real))+" em "+pad(d.getDate())+"/"+pad(d.getMonth()+1)+".";
  }
});
/* ---------- painel de tarefas ---------- */
function setDone(id,v){data.subs.forEach(function(s){s.tasks.forEach(function(t){if(t.id===id){t.done=v;t.doneAt=v?key(new Date()):null}})})}
function renderTDash(){
  var el=$("kp");if(!el)return;
  var today=day0(new Date()),ws=monday(today),all=[],pend=0,done=0,h="";
  data.subs.forEach(function(s){s.tasks.forEach(function(t){all.push({t:t,s:s});if(t.done)done++;else pend++})});
  var tot=pend+done,rate=tot?Math.round(done*100/tot):0;
  el.innerHTML='<div><span>Pendentes</span><b>'+pend+'</b></div><div><span>Concluídas</span><b>'+done+'</b></div><div><span>Taxa de conclusão</span><b>'+rate+'%</b></div>';
  var cnt=[0,0,0,0,0,0,0],L=["seg","ter","qua","qui","sex","sáb","dom"];
  all.forEach(function(x){if(x.t.done&&x.t.doneAt){var i=Math.round((pk(x.t.doneAt)-ws)/864e5);if(i>=0&&i<7)cnt[i]++}});
  var mx=Math.max(1,Math.max.apply(null,cnt));
  cnt.forEach(function(c,i){h+='<div class="col"><em>'+(c||"")+'</em><b style="height:'+(c/mx*80)+'%"></b><span>'+L[i]+'</span></div>'});
  $("tdDay").innerHTML=h;h="";
  data.subs.forEach(function(s){
    var d=s.tasks.filter(function(t){return t.done}).length,n=s.tasks.length,p=n?Math.round(d*100/n):0;
    h+='<div class="pr"><div class="ph"><span><i class="sw" style="background:'+s.color+'"></i> '+esc(s.name)+'</span><span>'+d+'/'+n+' · '+hm(sSum(s.id,ws,today))+'</span></div><div class="pbar"><i style="width:'+p+'%;background:'+s.color+'"></i></div></div>';
  });
  $("tdSub").innerHTML=h||'<p class="note">Crie uma matéria para ver o progresso.</p>';
  var wk=data.weeks.slice(-7).map(function(w){var d=0,n=0;w.subs.forEach(function(s){d+=s.done;n+=s.total});var a=pk(w.start);return[pad(a.getDate())+"/"+pad(a.getMonth()+1),n?d*100/n:0,n]});
  wk.push(["atual",rate,tot]);h="";
  wk.forEach(function(x){h+='<div class="col"><em>'+(x[2]?Math.round(x[1])+"%":"")+'</em><b style="height:'+(x[1]*.8)+'%"></b><span>'+x[0]+'</span></div>'});
  $("tdWeeks").innerHTML=h;
  var mo=monday(today),W=[];
  for(var q=7;q>=0;q--)W.push(addDays(mo,-7*q));
  var rows=data.subs.map(function(s){return{name:s.name,color:s.color,v:W.map(function(a){return sSum(s.id,a,addDays(a,6))})}});
  var oth=W.map(function(a,i){var t=sum(a,addDays(a,6)),x=0;rows.forEach(function(r){x+=r.v[i]});return Math.max(0,t-x)});
  if(oth.some(function(v){return v>0}))rows.push({name:"Sem matéria",color:"var(--mu)",v:oth});
  var tots=W.map(function(a,i){var t=0;rows.forEach(function(r){t+=r.v[i]});return t});
  var mxw=Math.max(1,Math.max.apply(null,tots)),lab=W.map(function(a,i){return i===7?"atual":pad(a.getDate())+"/"+pad(a.getMonth()+1)});
  function fh(v){return v>0?(v/3600).toFixed(1)+"h":"-"}
  h="";
  W.forEach(function(a,i){
    h+='<div class="col"><em>'+(tots[i]?(tots[i]/3600).toFixed(1):"")+'</em><div class="st" style="height:'+(tots[i]/mxw*80)+'%">'+rows.map(function(r){return r.v[i]>0?'<i style="flex:'+r.v[i]+';background:'+r.color+'" title="'+esc(r.name)+': '+hm(r.v[i])+'"></i>':""}).join("")+'</div><span>'+lab[i]+'</span></div>';
  });
  $("tdWH").innerHTML=h;
  var tb=rows.map(function(r){var s=0;r.v.forEach(function(x){s+=x});return '<tr><td><i class="sw" style="background:'+r.color+'"></i> '+esc(r.name)+'</td>'+r.v.map(function(x){return '<td>'+fh(x)+'</td>'}).join("")+'<td>'+fh(s/8)+'</td></tr>'}).join("");
  var ts=0;tots.forEach(function(x){ts+=x});
  tb+='<tr><td><b>Total</b></td>'+tots.map(function(x){return '<td><b>'+fh(x)+'</b></td>'}).join("")+'<td><b>'+fh(ts/8)+'</b></td></tr>';
  $("tdTbl").innerHTML=rows.length?'<thead><tr><th>Matéria</th>'+lab.map(function(l){return '<th>'+l+'</th>'}).join("")+'<th>Média</th></tr></thead><tbody>'+tb+'</tbody>':"";
  $("tdPend").innerHTML=all.filter(function(x){return !x.t.done}).slice(0,10).map(function(x){
    return '<div class="tk2"><input type="checkbox" data-tid="'+x.t.id+'" aria-label="Concluir tarefa"><span>'+esc(x.t.t)+'</span><small class="sub"><i class="sw" style="background:'+x.s.color+'"></i> '+esc(x.s.name)+'</small></div>';
  }).join("")||'<p class="note">Nenhuma tarefa pendente.</p>';
}
$("tdPend").addEventListener("change",function(e){var id=e.target.dataset&&e.target.dataset.tid;if(!id)return;setDone(id,e.target.checked);save();renderTasks();renderList()});
/* ---------- virada semanal ---------- */
function pk(k){var p=k.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
function archiveWeek(w,withTasks){
  var e=addDays(w,6),subs=[];
  data.subs.forEach(function(s){
    var sec=sSum(s.id,w,e),tk=withTasks?s.tasks:[];
    if(sec>0||tk.length)subs.push({name:s.name,color:s.color,sec:sec,done:tk.filter(function(t){return t.done}).length,total:tk.length});
  });
  var total=sum(w,e);
  if(total===0&&!subs.length)return;
  data.weeks=data.weeks.filter(function(x){return x.start!==key(w)});
  data.weeks.push({start:key(w),total:total,subs:subs});
  data.weeks.sort(function(a,b){return a.start<b.start?-1:1});
}
function weekRoll(){
  var cur=key(monday(day0(new Date())));
  if(!data.lastWeek){data.lastWeek=cur;save();return}
  if(data.lastWeek===cur)return;
  if(data.lastWeek>cur){data.lastWeek=cur;save();return}
  var w=pk(data.lastWeek),first=true,guard=0;
  while(key(w)<cur&&guard++<520){archiveWeek(w,first);first=false;w=addDays(w,7)}
  data.subs.forEach(function(s){s.tasks=[]});
  data.lastWeek=cur;save();
  renderList();renderDetail();renderWeeks();
}
function renderWeeks(){
  var h="";
  data.weeks.slice(-26).reverse().forEach(function(w){
    var a=pk(w.start),b=addDays(a,6),seg="",it=[],acc=0;
    w.subs.forEach(function(s){
      acc+=s.sec;if(s.sec>0)seg+='<i style="flex:'+s.sec+';background:'+s.color+'"></i>';
      it.push(esc(s.name)+" "+hm(s.sec)+(s.total?" · "+s.done+"/"+s.total+" tarefas":""));
    });
    if(w.total>acc){seg+='<i style="flex:'+(w.total-acc)+';background:var(--ln)"></i>';it.push("Sem matéria "+hm(w.total-acc))}
    h+='<div class="wr"><div class="wh"><span>'+pad(a.getDate())+"/"+pad(a.getMonth()+1)+" a "+pad(b.getDate())+"/"+pad(b.getMonth()+1)+'</span><span>'+hm(w.total)+'</span></div>'+(seg?'<div class="wk">'+seg+'</div>':"")+'<div class="lg">'+(it.join(" · ")||"Sem horas registradas.")+'</div></div>';
  });
  $("wkHist").innerHTML=h||'<p class="note">Quando a semana virar, o resumo dela aparece aqui.</p>';
}
weekRoll();renderWeeks();
renderDetail();
function norm(s){return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()}
function csvCell(v){v=String(v);return /[",;\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function say(m){$("iMsg").textContent=m}
function saveFile(name,text){
  if(window.claude&&window.claude.use){
    window.claude.use("downloads").then(function(d){
      if(!d){say("Download indisponível nesta visualização.");return}
      return d.save({filename:name,data:text}).then(function(){say("Arquivo "+name+" salvo.")});
    }).catch(function(e){say(e&&e.code==="declined"?"Download cancelado.":"Não foi possível baixar o arquivo.")});
  }else{
    var a=document.createElement("a");a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(text);a.download=name;
    document.body.appendChild(a);a.click();a.remove();
  }
}
function buildCsv(){
  var ks={},t="\ufeffdata,materia,segundos,horas\n";
  Object.keys(data.days).forEach(function(k){ks[k]=1});
  data.subs.forEach(function(s){Object.keys(data.slog[s.id]||{}).forEach(function(k){ks[k]=1})});
  Object.keys(ks).sort().forEach(function(k){
    var acc=0;
    data.subs.forEach(function(s){var v=(data.slog[s.id]||{})[k]||0;if(v>0){acc+=v;t+=k+","+csvCell(s.name)+","+v+","+(v/3600).toFixed(2)+"\n"}});
    var rest=(data.days[k]||0)-acc;
    if(rest>0)t+=k+",,"+rest+","+(rest/3600).toFixed(2)+"\n";
  });
  return t;
}
$("csv").onclick=function(){saveFile("estudo.csv",buildCsv())};

/* ---------- importar CSV ---------- */
var undoSnap=null;
function parseCsv(text){
  var lines=text.replace(/^\ufeff/,"").split(/\r?\n/).filter(function(l){return l.trim()!==""});
  if(!lines.length)return [];
  var delim=lines[0].split(";").length>lines[0].split(",").length?";":",";
  return lines.map(function(l){
    var out=[],cur="",q=false;
    for(var i=0;i<l.length;i++){var c=l[i];
      if(q){if(c==='"'){if(l[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
      else if(c==='"')q=true;else if(c===delim){out.push(cur);cur=""}else cur+=c}
    out.push(cur);return out.map(function(x){return x.trim()});
  });
}
function toKey(v){
  var m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v),y,mo,d;
  if(m){y=+m[1];mo=+m[2];d=+m[3]}
  else{m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v);if(!m)return "";d=+m[1];mo=+m[2];y=+m[3]}
  var dt=new Date(y,mo-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==mo-1||dt.getDate()!==d)return "";
  return key(dt);
}
function importCsv(text,mode){
  var rows=parseCsv(text);if(!rows.length)return "O arquivo está vazio.";
  var hd=rows[0].map(norm);
  function idx(al){for(var i=0;i<hd.length;i++)if(al.indexOf(hd[i])>=0)return i;return -1}
  var cD=idx(["data","date","dia"]),cS,cH,cM,cB;
  if(cD>=0){cS=idx(["segundos","seconds"]);cH=idx(["horas","hours"]);cM=idx(["minutos","minutes","min"]);cB=idx(["materia","disciplina","subject"]);rows=rows.slice(1)}
  else{cD=0;cS=1;cH=-1;cM=-1;cB=-1}
  if(cS<0&&cH<0&&cM<0)return "Não achei colunas de tempo (segundos, horas ou minutos).";
  var recs=[],bad=0;
  rows.forEach(function(r){
    function g(c){return c>=0&&r[c]!==undefined&&r[c]!==""?parseFloat(String(r[c]).replace(",",".")):NaN}
    var k=toKey(r[cD]||""),vs=g(cS),vh=g(cH),vm=g(cM);
    var sec=!isNaN(vs)?vs:!isNaN(vh)?vh*3600:!isNaN(vm)?vm*60:NaN;
    if(!k||isNaN(sec)||sec<0){bad++;return}
    recs.push({k:k,b:cB>=0?(r[cB]||""):"",s:Math.min(86400,Math.round(sec))});
  });
  if(!recs.length)return "Nenhuma linha válida encontrada.";
  undoSnap=JSON.stringify({days:data.days,subs:data.subs,slog:data.slog});
  var by={},newSubs=0;
  recs.forEach(function(x){(by[x.k]=by[x.k]||[]).push(x)});
  function subByName(n){
    var q=norm(n);
    for(var i=0;i<data.subs.length;i++)if(norm(data.subs[i].name)===q)return data.subs[i];
    var s={id:uid(),name:n.slice(0,40),color:COLORS[data.subs.length%COLORS.length],tasks:[]};
    data.subs.push(s);data.slog[s.id]={};newSubs++;return s;
  }
  Object.keys(by).forEach(function(k){
    var list=by[k],tot=0,hasSub=list.some(function(x){return x.b&&norm(x.b)!=="sem materia"});
    list.forEach(function(x){tot+=x.s});
    if(mode==="rep"&&hasSub)data.subs.forEach(function(s){if(data.slog[s.id])delete data.slog[s.id][k]});
    list.forEach(function(x){
      if(x.b&&norm(x.b)!=="sem materia"){var s=subByName(x.b),L=data.slog[s.id]=data.slog[s.id]||{};L[k]=(L[k]||0)+x.s}
    });
    if(mode==="add")data.days[k]=Math.min(86400,(data.days[k]||0)+tot);
    else{var ss=0;data.subs.forEach(function(s){ss+=(data.slog[s.id]||{})[k]||0});data.days[k]=Math.min(86400,Math.max(tot,ss))}
  });
  if(!selSub&&data.subs.length)selSub=data.subs[0].id;
  save();render();heavy();renderDetail();
  return "Importado: "+recs.length+" registro"+(recs.length===1?"":"s")+" em "+Object.keys(by).length+" dia"+(Object.keys(by).length===1?"":"s")
    +(newSubs?", "+newSubs+" matéria"+(newSubs===1?"":"s")+" nova"+(newSubs===1?"":"s"):"")+(bad?", "+bad+" linha"+(bad===1?"":"s")+" ignorada"+(bad===1?"":"s"):"")+".";
}
$("csvFile").onchange=function(){
  var f=this.files&&this.files[0];if(!f)return;
  if(f.size>5e6){say("Arquivo grande demais (máximo 5 MB).");return}
  var r=new FileReader();
  r.onload=function(){say(importCsv(String(r.result),$("iMode").value));$("csvUndo").classList.toggle("hide",!undoSnap)};
  r.onerror=function(){say("Não consegui ler o arquivo.")};
  r.readAsText(f,"utf-8");this.value="";
};
$("csvPaste").onclick=function(){
  var t=$("csvText").value;
  if(!t.trim()){say("Cole o conteúdo do CSV primeiro.");return}
  say(importCsv(t,$("iMode").value));$("csvUndo").classList.toggle("hide",!undoSnap);
};
$("csvUndo").onclick=function(){
  if(!undoSnap)return;
  var o=JSON.parse(undoSnap);data.days=o.days;data.subs=o.subs;data.slog=o.slog;undoSnap=null;
  if(!subOf(selSub))selSub=data.subs.length?data.subs[0].id:null;
  if(!subOf(data.cfg.active))data.cfg.active=null;
  save();render();heavy();renderDetail();this.classList.add("hide");say("Importação desfeita.");
};
$("nav").addEventListener("click",function(e){var b=e.target.closest("button");if(b)showView(b.dataset.v)});
function showView(v){
  [].forEach.call($("nav").children,function(x){x.classList.toggle("on",x.dataset.v===v)});
  ["estudar","materias","stats","ajustes"].forEach(function(id){$("v-"+id).classList.toggle("on",id===v)});
  if(v!=="estudar")heavy();window.scrollTo(0,0);
}
var selSig="";
function syncAct(){
  var sel=$("actSel"),sig=data.subs.map(function(s){return s.id+s.name}).join("|");
  if(sig!==selSig){selSig=sig;sel.innerHTML='<option value="">Sem matéria</option>'+data.subs.map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+'</option>'}).join("")}
  if(document.activeElement!==sel)sel.value=data.cfg.active&&subOf(data.cfg.active)?data.cfg.active:"";
  $("hint").classList.toggle("hide",data.subs.length>0);
}
$("actSel").onchange=function(){data.cfg.active=this.value||null;save();renderDetail();renderList();render()};
function loadCfg(){$("cStandby").value=data.cfg.standbyMin;$("cMeta").value=data.cfg.meta;$("cAuto").checked=data.cfg.auto;$("cBg").checked=data.cfg.standby!==false}
$("save").onclick=function(){
  data.cfg.standbyMin=Math.min(240,Math.max(1,parseInt($("cStandby").value)||5));
  data.cfg.meta=Math.min(24,Math.max(0.5,parseFloat($("cMeta").value)||4));
  data.cfg.auto=$("cAuto").checked;data.cfg.standby=$("cBg").checked;
  save();loadCfg();render();heavy();var sb=$("save");sb.textContent="Salvo";setTimeout(function(){sb.textContent="Salvar configurações"},1800);
};
$("theme").onclick=function(){data.cfg.theme=data.cfg.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=data.cfg.theme;save();renderHeat()};
window.addEventListener("beforeunload",save);
window.addEventListener("pagehide",save);
window.addEventListener("focus",function(){lastAct=Date.now()});
document.addEventListener("visibilitychange",function(){if(document.hidden){wasHid=true;save()}else{lastAct=Date.now();tick()}});
function startTicker(){
  try{
    var w=new Worker(URL.createObjectURL(new Blob(["setInterval(function(){postMessage(0)},1000)"],{type:"text/javascript"})));
    w.onmessage=tick;w.onerror=function(){w.terminate();setInterval(tick,1000)};return;
  }catch(e){}
  setInterval(tick,1000);
}
(function(){
  var p=loadedRun;if(!p||!p.t)return;
  var gap=Math.round((Date.now()-p.t)/1000);if(gap<0||gap>14*3600)return;
  function go(){state="estudando";last=Date.now();lastAct=Date.now();carry=0;addToday(gap);session+=gap;save();render()}
  if(gap<=120){go();return}
  $("resumeTxt").textContent="O cronômetro estava rodando quando você saiu, há "+hm(gap)+". Contar esse tempo e continuar?";
  $("resume").classList.remove("hide");
  $("rOk").onclick=function(){go();$("resume").classList.add("hide")};
  $("rNo").onclick=function(){$("resume").classList.add("hide")};
})();
loadCfg();render();heavy();startTicker();
})();