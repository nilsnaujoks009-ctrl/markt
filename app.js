const $=id=>document.getElementById(id);
const f=n=>n==null||!isFinite(n)?'–':n.toLocaleString('de-DE',{maximumFractionDigits:2});
const r=n=>f(n==null?n:Math.round(n));
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const nice=n=>n.toLowerCase().replace(/_/g,' ');
const hue=n=>[...n].reduce((a,c)=>(a*31+c.charCodeAt(0))%360,7);
const store={get(k,d){try{return JSON.parse(localStorage.getItem('mi_'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('mi_'+k,JSON.stringify(v))}catch(e){}}};
// Rezepte: [Zutat, Anzahl, Ergebnis, Anzahl]
const RECIPES=[];
const both=[['DIAMOND','DIAMOND_BLOCK'],['EMERALD','EMERALD_BLOCK'],['IRON_INGOT','IRON_BLOCK'],['GOLD_INGOT','GOLD_BLOCK'],['NETHERITE_INGOT','NETHERITE_BLOCK'],['COPPER_INGOT','COPPER_BLOCK'],['COAL','COAL_BLOCK'],['REDSTONE','REDSTONE_BLOCK'],['LAPIS_LAZULI','LAPIS_BLOCK'],['RAW_IRON','RAW_IRON_BLOCK'],['RAW_GOLD','RAW_GOLD_BLOCK'],['RAW_COPPER','RAW_COPPER_BLOCK'],['WHEAT','HAY_BLOCK'],['SLIME_BALL','SLIME_BLOCK'],['DRIED_KELP','DRIED_KELP_BLOCK'],['IRON_NUGGET','IRON_INGOT'],['GOLD_NUGGET','GOLD_INGOT']];
for(const [a,b] of both)RECIPES.push([a,9,b,1],[b,1,a,9]);
RECIPES.push(['BONE_MEAL',9,'BONE_BLOCK',1],['BONE_BLOCK',1,'BONE_MEAL',9],['BONE',1,'BONE_MEAL',3],['BLAZE_ROD',1,'BLAZE_POWDER',2],['SUGAR_CANE',1,'SUGAR',1],['MELON_SLICE',9,'MELON',1],
['QUARTZ',4,'QUARTZ_BLOCK',1],['GLOWSTONE_DUST',4,'GLOWSTONE',1],['CLAY_BALL',4,'CLAY',1],['SNOWBALL',4,'SNOW_BLOCK',1],['AMETHYST_SHARD',4,'AMETHYST_BLOCK',1],['HONEYCOMB',4,'HONEYCOMB_BLOCK',1],['SAND',4,'SANDSTONE',1],['RED_SAND',4,'RED_SANDSTONE',1]);
for(const w of ['OAK','SPRUCE','BIRCH','JUNGLE','ACACIA','DARK_OAK','MANGROVE','CHERRY','PALE_OAK'])RECIPES.push([w+'_LOG',1,w+'_PLANKS',4]);
const TABS={deals:'Deals',all:'Alle Items',trends:'Entwicklung',plan:'Einkaufsplan',craft:'Crafting',auctions:'Auktionen',merchant:'Händler',watch:'Merkliste',stock:'Mein Lager',calc:'Rechner',help:'Hilfe'};
let items=[],merchant=[],auctions=[],tab='deals',stamp=0;
let watch=store.get('watch',{}),stock=store.get('stock',[]),sales=store.get('sales',[]);

// Bewertung: vorsichtiger Verkaufspreis, damit Ausreißer den Gewinn nicht aufblasen
function rate(i){
  const tax=+$('tax').value/100,cap=+$('cap').value||0;
  const o={...i,bid:null,ask:null,p:null,pct:null,n:0,total:0,score:0,risk:'Keine Daten'};
  if(i.buy==null||i.sell==null)return o;
  o.bid=i.buy+0.1; o.ask=Math.max(0,i.med?Math.min(i.sell-0.1,i.med*1.1):i.sell-0.1);
  o.p=o.ask*(1-tax)-o.bid; o.pct=o.p/o.bid*100;
  o.n=i.qty?Math.max(0,Math.min(Math.floor(cap*0.2/o.bid),Math.floor(i.qty*0.1))):0;
  o.total=Math.max(0,o.p)*o.n;
  o.risk=!i.med?'Keine Daten':i.tx<5?'Selten gehandelt':i.vol>0.6?'Schwankt stark':i.sell>i.med*2?'Angebot überteuert':'Stabil';
  if(o.p>0&&o.n>0){const liq=Math.min(1,(i.tx||0)/100),calm=Math.max(0,1-(i.vol??1)),ret=Math.min(1,o.pct/100);
    o.score=Math.round(100*(0.4*liq+0.35*calm+0.25*ret));}
  return o;
}
const cube=h=>`<svg class="cube" viewBox="0 0 64 70" aria-hidden="true"><path fill="hsl(${h} 55% 62%)" d="M32 2 62 18 32 34 2 18Z"/><path fill="hsl(${h} 50% 42%)" d="M2 18 32 34V68L2 52Z"/><path fill="hsl(${h} 50% 30%)" d="M62 18 32 34V68L62 52Z"/></svg>`;
// Item-Texturen; faellt ein Bild aus, erscheint der Wuerfel
const tex=(name,url,cls='tex')=>`<img class="${cls}" loading="lazy" alt="" data-name="${esc(name)}" src="${esc(/^https:\/\//.test(url||'')?url:'https://img.mc-api.io/'+name.toLowerCase()+'.png')}">`;
document.addEventListener('error',e=>{const t=e.target;if(t.tagName==='IMG'&&t.dataset.name)t.outerHTML=cube(hue(t.dataset.name))},true);
function line(v,cls,w=100,h=40){
  const n=v.filter(x=>x!=null);if(n.length<2)return '';
  const lo=Math.min(...n),sp=Math.max(...n)-lo||1;
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" vector-effect="non-scaling-stroke" points="${v.map((y,x)=>y==null?'':x/(v.length-1)*w+','+(h-2-(y-lo)/sp*(h-4))).join(' ')}"/></svg>`;
}
const pc=v=>v==null?'–':`<span class="${v>0?'g':v<0?'bad':''}">${v>0?'+':''}${f(v)} %</span>`;
function card(i){
  return `<div class="card" data-open="${esc(i.name)}" tabindex="0" role="button" style="--h:${hue(i.name)}"><div class="top"><span class="tag${i.risk==='Stabil'?'':' risk'}">${i.risk}</span><button class="star${watch[i.name]?' on':''}" data-star="${esc(i.name)}" aria-label="Merken">★</button>${tex(i.name)}</div>${line(i.spark||[],'spark')}<div class="body"><b>${esc(nice(i.name))}</b>
<span class="row">Kaufauftrag<i>${f(i.bid)} $</i></span><span class="row">Angebot<i>${f(i.ask)} $</i></span><span class="row">Gewinn/Stk.<i class="${i.p>0?'g':'bad'}">${f(i.p)} $</i></span><span class="row">Käufe/Tag<i>${r(i.tx)}</i></span><span class="row">24 h<i>${pc(i.d1)}</i></span><span class="row">Deal-Punkte<i>${i.score}</i></span></div></div>`;
}
const table=(head,rows,empty)=>`<div class="wrap"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${head.length}">${empty}</td></tr>`}</tbody></table></div>`;
const link=n=>`<button class="mini" data-open="${esc(n)}">${tex(n,null,'icon')} ${esc(nice(n))}</button>`;

function filtered(all){
  const q=$('q').value.trim().toUpperCase().replace(/ /g,'_'),c=$('cat').value,key=$('sort').value;
  return all.filter(i=>(!q||i.name.includes(q))&&(!c||i.cat===c)).sort((a,b)=>(b[key]??-1e18)-(a[key]??-1e18));
}
const views={
  deals(all){const d=filtered(all.filter(i=>i.p>0&&i.n>0&&i.risk==='Stabil'));
    return `<p>Nur Items mit Gewinn, regelmäßigen Käufen und ruhigem Preis.</p><div class="cards">${d.slice(0,48).map(card).join('')||'<p>Gerade kein sicherer Deal. Schau unter „Alle Items“.</p>'}</div>`},
  all(all){const d=filtered(all);return `<p>${d.length} Items, die ersten 96 werden gezeigt.</p><div class="cards">${d.slice(0,96).map(card).join('')}</div>`},
  trends(all){
    const t=(title,list,col)=>`<h2>${title}</h2>`+table(['Item','Angebot','Änderung'],list.slice(0,10).map(i=>`<tr><td>${link(i.name)}</td><td>${f(i.sell)} $</td><td>${col(i)}</td></tr>`),'Noch nicht genug eigene Messungen.');
    const by=(k,d)=>all.filter(i=>i[k]!=null&&i[k]*d>0&&(i.tx||0)>=5).sort((a,b)=>(b[k]-a[k])*d);
    const med=i=>i.med&&i.sell?(i.sell/i.med-1)*100:null;
    const cheap=all.filter(i=>med(i)!=null&&med(i)<-15&&i.tx>=5).sort((a,b)=>med(a)-med(b));
    return t('Gerade billiger als üblich',cheap,i=>pc(Math.round(med(i))))+t('Gewinner 24 Stunden',by('d1',1),i=>pc(i.d1))+t('Verlierer 24 Stunden',by('d1',-1),i=>pc(i.d1))+t('Gewinner 7 Tage',by('d7',1),i=>pc(i.d7))+t('Verlierer 7 Tage',by('d7',-1),i=>pc(i.d7))},
  plan(all){let rest=+$('cap').value||0,sum=0;const rows=[];
    for(const i of all.filter(i=>i.score>0&&i.risk==='Stabil').sort((a,b)=>b.score-a.score)){const n=Math.min(i.n,Math.floor(rest/i.bid));if(n<1)continue;rest-=n*i.bid;sum+=n*i.p;
      rows.push(`<tr><td>${link(i.name)}</td><td>${f(i.bid)}</td><td>${f(i.ask)}</td><td>${f(n)}</td><td>${r(n*i.bid)}</td><td class="g">${r(n*i.p)}</td></tr>`);if(rows.length===10)break}
    return `<p>Verteilt dein Kapital auf die besten stabilen Deals. Möglicher Gewinn, falls alles verkauft wird: <b class="g">${r(sum)} $</b>. Übrig: ${r(rest)} $.</p>`+table(['Item','Kaufauftrag bei','Angebot bei','Stück','Einsatz','Gewinn'],rows,'Gerade kein passender Deal.')},
  craft(all){
    const tax=+$('tax').value/100,cap=+$('cap').value||0,mode=store.get('mode','order'),by=Object.fromEntries(all.map(i=>[i.name,i]));
    const q=$('cq')?.value||store.get('cq','');
    const list=RECIPES.map(([a,na,b,nb])=>{const x=by[a],y=by[b];if(!x||!y||y.ask==null)return null;
      const unit=mode==='order'?(x.buy!=null?x.buy+0.1:null):x.sell;if(unit==null)return null;
      const cost=unit*na,income=y.ask*nb*(1-tax),p=income-cost;
      const runs=Math.max(0,Math.floor(Math.min(cap*0.2/cost,(x.qty||0)*0.1/na,(y.qty||0)*0.1/nb)));
      return {a,na,b,nb,unit,cost,income,p,pct:p/cost*100,runs,total:p*runs,calm:y.risk==='Stabil'}}).filter(Boolean)
      .filter(c=>nice(c.a+' '+c.b).includes(q.toLowerCase())).sort((a,b)=>(b.p>0)-(a.p>0)||b.total-a.total||b.pct-a.pct);
    const best=list.find(c=>c.p>0&&c.calm&&c.runs>0);
    return `<p>Zutat kaufen, craften, Ergebnis verkaufen. Gewinn nach Steuer, vorsichtig gerechnet.</p>
<div class="bar"><label>Zutaten kaufen per<select id="mode"><option value="order"${mode==='order'?' selected':''}>Kaufauftrag (günstiger, dauert)</option><option value="now"${mode==='now'?' selected':''}>Sofortkauf (teurer, gleich da)</option></select></label><label class="grow">Rezept suchen<input id="cq" value="${esc(q)}" placeholder="z. B. diamond"></label></div>`
    +(best?`<div class="facts"><div><small>Bester Craft-Deal</small>${tex(best.b,null,'icon')} <b>${best.na}× ${nice(best.a)} → ${best.nb}× ${nice(best.b)}</b></div><div><small>Gewinn pro Craft</small><span class="g">${f(best.p)} $</span></div><div><small>Crafts</small>${r(best.runs)}</div><div><small>Möglicher Gewinn</small><span class="g">${r(best.total)} $</span></div></div>`:'<p>Gerade kein sicherer Craft-Deal.</p>')
    +table(['Rezept','Zutat/Stk.','Kosten','Erlös','Gewinn/Craft','Rendite','Crafts','Möglich','Preis'],list.map(c=>`<tr><td>${tex(c.a,null,'icon')} ${c.na}× ${nice(c.a)} → ${tex(c.b,null,'icon')} ${c.nb}× ${nice(c.b)}</td><td>${f(c.unit)}</td><td>${f(c.cost)}</td><td>${f(c.income)}</td><td class="${c.p>0?'g':'bad'}">${f(c.p)}</td><td>${pc(Math.round(c.pct))}</td><td>${r(c.runs)}</td><td>${r(Math.max(0,c.total))}</td><td>${c.calm?'Stabil':'Unsicher'}</td></tr>`),'Kein passendes Rezept.')},
  auctions(){const open=auctions.filter(a=>Date.parse(a.end)>Date.now());
    return `<p>Sofortkauf mindestens 25 % unter dem mittleren Preis gleicher Angebote. Verglichen werden Angebotspreise, keine Verkäufe. Der Stand ist bis zu eine Stunde alt, prüfe im Spiel mit <b>/ah</b>.</p>`+table(['Item','Stück','Sofortkauf','Üblich angeboten','Unterschied','Vergleiche','Endet'],open.map(a=>`<tr><td>${tex(a.material,a.icon,'icon')} ${esc(a.title)}</td><td>${a.amount}</td><td>${r(a.price)} $</td><td>${r(a.usual)} $</td><td class="g">${r(a.usual-a.price)} $</td><td>${a.count}</td><td>${new Date(a.end).toLocaleString('de-DE',{weekday:'short',hour:'2-digit',minute:'2-digit'})}</td></tr>`),'Gerade kein Schnäppchen gefunden.')},
  merchant(){const rows=t=>merchant.filter(m=>m.target===t).map(m=>{const i=items.find(x=>x.name===m.name),per=i?.sell!=null?i.sell/m.rate:null;return {...m,i,per}}).sort((a,b)=>(a.per??1e18)-(b.per??1e18));
    return ['opshards','redcoins'].map(t=>{const u=t==='opshards'?'OPShards':'Redcoins';return `<h2>${u}</h2>`+table(['Item','Kurs','Gegenüber Basis','Marktpreis',`$ je ${u.slice(0,-1)}`],rows(t).map(m=>`<tr><td>${m.i?tex(m.name,null,'icon'):''} ${esc(nice(m.name))}</td><td>${f(m.rate)}</td><td>${pc(Math.round((m.rate/m.base-1)*1000)/10)}</td><td>${f(m.i?.sell)}</td><td>${f(m.per)}</td></tr>`),'Keine Kurse.')}).join('')+'<p>Die günstigste Quelle steht oben. Ein Plus beim Kurs heißt, du bekommst gerade mehr als normal.</p>'},
  watch(all){const rows=Object.entries(watch).map(([n,w])=>{const i=all.find(x=>x.name===n)||{};
      const hit=(w.below&&i.buy<=w.below)||(w.above&&i.sell>=w.above);
      return `<tr><td>${link(n)}</td><td>${f(i.buy)}</td><td>${f(i.sell)}</td><td>${f(w.below||null)}</td><td>${f(w.above||null)}</td><td class="${hit?'g':''}">${hit?'Alarm!':'wartet'}</td><td><button class="mini" data-unwatch="${esc(n)}">Entfernen</button></td></tr>`});
    return `<p>Öffne ein Item und setze dort deinen Alarmpreis. Benachrichtigungen kommen nur, solange die Seite offen ist.</p><button id="notify">Benachrichtigungen erlauben</button>`+table(['Item','Einkauf','Verkauf','Alarm Einkauf ≤','Alarm Verkauf ≥','Status',''],rows,'Noch nichts gemerkt.')},
  stock(all){const tax=+$('tax').value/100;let bound=0;
    const rows=stock.map((s,k)=>{const i=all.find(x=>x.name===s.name),p=i&&i.ask!=null?(i.ask*(1-tax)-s.price)*s.qty:null;bound+=s.price*s.qty;
      return `<tr><td>${link(s.name)}</td><td>${f(s.qty)}</td><td>${f(s.price)}</td><td>${f(Math.ceil(s.price/(1-tax)*100)/100)}</td><td>${f(i?.ask)}</td><td class="${p>0?'g':'bad'}">${r(p)}</td><td><button class="mini" data-sell="${k}">Verkauft</button> <button class="mini" data-del="${k}">Löschen</button></td></tr>`});
    const total=sales.reduce((a,s)=>a+s.profit,0);
    return `<p>Gebundenes Kapital: <b>${r(bound)} $</b>. Echter Gewinn bisher: <b class="${total<0?'bad':'g'}">${r(total)} $</b></p>
<div class="bar"><input id="ln" list="names" placeholder="ITEM_NAME" aria-label="Item"><datalist id="names">${items.map(i=>`<option value="${esc(i.name)}">`).join('')}</datalist><input id="lq" type="number" placeholder="Stück" aria-label="Stück"><input id="lp" type="number" step="0.01" placeholder="Preis/Stk." aria-label="Einkaufspreis"><button id="add">Einkauf speichern</button></div>`
    +table(['Item','Stück','Gekauft für','Ohne Verlust ab','Angebot jetzt','Gewinn jetzt',''],rows,'Dein Lager ist leer.')
    +'<h2>Verkäufe</h2>'+(line(sales.reduce((a,s)=>[...a,(a.at(-1)||0)+s.profit],[0]),'chart')||'')
    +table(['Datum','Item','Stück','Verkauft für','Gewinn'],sales.slice().reverse().map(s=>`<tr><td>${new Date(s.t).toLocaleDateString('de-DE')}</td><td>${esc(nice(s.name))}</td><td>${f(s.qty)}</td><td>${f(s.sold)}</td><td class="${s.profit>0?'g':'bad'}">${r(s.profit)}</td></tr>`),'Noch keine Verkäufe.')
    +'<div class="tools"><button id="export">Sicherung speichern</button><label class="mini">Sicherung laden<input id="import" type="file" accept=".json"></label></div>'},
  calc(){return `<h2>Flip-Rechner</h2><div class="bar"><label>Einkaufspreis<input id="cb" type="number" value="10"></label><label>Verkaufspreis<input id="cs" type="number" value="14"></label><label>Stück<input id="cn" type="number" value="1000"></label></div><p id="cout"></p>`},
  help(){return `<h2>So handelst du</h2><p>1. Kaufauftrag mit <b>/markt</b> zum angezeigten Preis stellen.<br>2. Warten, bis er erfüllt ist.<br>3. Ware zum angezeigten Angebotspreis einstellen.<br>4. Im Lager eintragen und beim Verkauf auf „Verkauft“ klicken.</p><h2>Was die Werte bedeuten</h2><p><b>Angebot</b>: vorsichtiger Verkaufspreis, höchstens 10 % über dem mittleren Preis der letzten 14 Tage.<br><b>Deal-Punkte</b> (0 bis 100): wie oft gehandelt, wie ruhig der Preis, wie hoch die Rendite.<br><b>Stabil</b> heißt nicht sicher. Prüfe immer die Preise im Spiel und fang klein an.</p>`}
};
function calc(){const t=+$('tax').value/100,b=+$('cb').value,s=+$('cs').value,n=+$('cn').value,p=(s*(1-t)-b)*n;
  $('cout').innerHTML=`Einsatz ${r(b*n)} $, Gewinn <b class="${p>0?'g':'bad'}">${r(p)} $</b> (${f(p/(b*n)*100)} %). Ohne Verlust ab ${f(Math.ceil(b/(1-t)*100)/100)} $ Verkaufspreis.`}
function render(){
  const all=items.map(rate),good=all.filter(i=>i.score>0&&i.risk==='Stabil').sort((a,b)=>b.score-a.score);
  $('stats').innerHTML=[[items.length,'Items'],[good.length,'stabile Deals'],[good[0]?nice(good[0].name):'–','bester Deal']].map(([v,l])=>`<div><span class="big">${esc(v)}</span><small>${l}</small></div>`).join('');
  $('nav').innerHTML=Object.entries(TABS).map(([k,v])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${v}</button>`).join('');
  $('filters').hidden=!['deals','all'].includes(tab);
  $('view').innerHTML=views[tab](all);
  if(tab==='calc')calc();
}
async function open_(name){
  const i=items.map(rate).find(x=>x.name===name);if(!i)return;
  const h=await fetch('items/'+encodeURIComponent(name)+'.json',{cache:'no-store'}).then(x=>x.json()).catch(()=>({own:[],api:[]}));
  const w=watch[name]||{},d=$('dlg');
  d.innerHTML=`<h2>${tex(name,null,'icon big-icon')} ${esc(nice(name))}</h2><div class="facts">${[['Einkauf jetzt',f(i.buy)+' $'],['Verkauf jetzt',f(i.sell)+' $'],['Üblicher Preis',f(i.med)+' $'],['Gewinn/Stk.',f(i.p)+' $'],['Käufe/Tag',r(i.tx)],['24 h / 7 Tage',pc(i.d1)+' / '+pc(i.d7)],['Einschätzung',i.risk]].map(([a,b])=>`<div><small>${a}</small>${b}</div>`).join('')}</div>
<div class="tools" id="range">${[[1,'24 h'],[7,'7 Tage'],[30,'30 Tage'],[9999,'Alles']].map(([v,l])=>`<button class="mini" data-range="${v}">${l}</button>`).join('')}</div><div id="charts"></div>
<div class="bar"><label>Alarm: Einkauf ≤<input id="wb" type="number" step="0.01" value="${w.below||''}"></label><label>Alarm: Verkauf ≥<input id="wa" type="number" step="0.01" value="${w.above||''}"></label><button id="wsave">Merken</button><button id="close">Schließen</button></div>`;
  const draw=days=>{
    const own=h.own.filter(p=>p[0]>stamp-days*86400),api=h.api.filter(p=>Date.parse(p[0])>(stamp-days*86400)*1000);
    const range=v=>{const n=v.filter(x=>x!=null);return n.length?f(Math.min(...n))+' bis '+f(Math.max(...n))+' $':'–'};
    const block=(title,v)=>`<p>${title}: ${range(v)}</p>`+(line(v,'chart')||'<p>Noch zu wenige Messpunkte.</p>');
    $('charts').innerHTML=block('Gemessener Einkaufspreis',own.map(p=>p[1]))+block('Gemessener Verkaufspreis',own.map(p=>p[2]))+block('Offizieller Tagesschnitt',api.map(p=>p[1]))
     +table(['Tag','Schnitt','Min','Max','Stück','Käufe'],api.slice().reverse().slice(0,30).map(p=>`<tr><td>${p[0]}</td><td>${f(p[1])}</td><td>${f(p[2])}</td><td>${f(p[3])}</td><td>${f(p[4])}</td><td>${f(p[5])}</td></tr>`),'Noch kein Tagesverlauf geladen.');
    d.querySelectorAll('[data-range]').forEach(b=>b.classList.toggle('on',+b.dataset.range===days));
  };
  d.showModal();draw(30);
  d.onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.range)draw(+b.dataset.range);
    if(b.id==='close')d.close();
    if(b.id==='wsave'){watch[name]={below:+$('wb').value||0,above:+$('wa').value||0};store.set('watch',watch);d.close();render()}};
}
document.addEventListener('click',e=>{
  if($('dlg').contains(e.target))return;
  const t=e.target.closest('[data-tab],[data-star],[data-open],[data-unwatch],[data-sell],[data-del],#add,#notify,#export');if(!t)return;
  if(t.dataset.tab){tab=t.dataset.tab;render()}
  else if(t.dataset.star){const n=t.dataset.star;if(watch[n])delete watch[n];else watch[n]={below:0,above:0};store.set('watch',watch);render()}
  else if(t.dataset.open)open_(t.dataset.open);
  else if(t.dataset.unwatch){delete watch[t.dataset.unwatch];store.set('watch',watch);render()}
  else if(t.dataset.del!=null){if(confirm('Eintrag löschen?')){stock.splice(t.dataset.del,1);store.set('stock',stock);render()}}
  else if(t.dataset.sell!=null){const s=stock[t.dataset.sell],sold=parseFloat((prompt('Zu welchem Preis pro Stück verkauft?')||'').replace(',','.'));if(!(sold>0))return;
    const q=Math.min(s.qty,parseInt(prompt('Wie viele Stück?',s.qty))||0);if(q<1)return;
    sales.push({t:Date.now(),name:s.name,qty:q,sold,profit:(sold*(1-$('tax').value/100)-s.price)*q});s.qty-=q;if(!s.qty)stock.splice(t.dataset.sell,1);store.set('stock',stock);store.set('sales',sales);render()}
  else if(t.id==='add'){const name=$('ln').value.trim().toUpperCase().replace(/ /g,'_'),qty=+$('lq').value,price=+$('lp').value;if(name&&qty>0&&price>0){stock.push({name,qty,price});store.set('stock',stock);render()}}
  else if(t.id==='notify'){window.Notification&&Notification.requestPermission()}
  else if(t.id==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({watch,stock,sales})],{type:'application/json'}));a.download='markt-sicherung.json';a.click()}
});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.matches('input'))e.preventDefault(),$('q').focus();
  if(e.key==='Enter'&&e.target.matches('.card'))open_(e.target.dataset.open)});
document.addEventListener('change',async e=>{if(e.target.id!=='import')return;
  try{const d=JSON.parse(await e.target.files[0].text());watch=d.watch||{};stock=d.stock||[];sales=d.sales||[];store.set('watch',watch);store.set('stock',stock);store.set('sales',sales);render()}catch(x){alert('Datei nicht lesbar.')}});
document.addEventListener('input',e=>{const id=e.target.id;
  if(['cb','cs','cn'].includes(id))return calc();
  if(id==='mode'){store.set('mode',e.target.value);return render()}
  if(id==='cq'){const at=e.target.selectionStart;store.set('cq',e.target.value);render();$('cq').focus();$('cq').setSelectionRange(at,at);return}
  if(['q','cat','sort','cap','tax'].includes(id)){store.set(id,e.target.value);if(tab==='calc')calc();else render()}});
function load(){
  return fetch('data.json',{cache:'no-store'}).then(x=>x.json()).then(d=>{
    if(d.time===stamp)return;stamp=d.time;items=d.items;merchant=d.merchant||[];auctions=d.auctions||[];
    $('stand').textContent='Stand: '+new Date(d.time*1000).toLocaleString('de-DE');
    const c=$('cat').value;$('cat').innerHTML='<option value="">Alle</option>'+[...new Set(items.map(i=>i.cat))].map(x=>`<option>${esc(x)}</option>`).join('');$('cat').value=c;
    render();
    if(window.Notification&&Notification.permission==='granted')for(const [n,w] of Object.entries(watch)){const i=items.find(x=>x.name===n);if(i&&((w.below&&i.buy<=w.below)||(w.above&&i.sell>=w.above)))new Notification('Preisalarm: '+nice(n))}
  }).catch(()=>$('stand').textContent='Daten fehlen noch. Bitte später neu laden.');
}
['cap','tax','sort','q'].forEach(id=>{const v=store.get(id,null);if(v!=null)$(id).value=v});
load();setInterval(load,300000);
