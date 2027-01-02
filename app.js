'use strict';
{
const P=document.getElementById('phone');
// ---- Data from the sheet. R is the last answer, S what the screen needs from it
const DAILY='Daily',LIM='Limit',GOAL='Goal',LIVE=[DAILY,LIM,GOAL];
// A goal is no limit: it can be more or less in any month, so nothing warns about it and no total is compared with it
const isGoal=c=>M().plan[c]?.[0]===GOAL;
let S={tab:'today',locked:1,arg:null,pad:null,extra:0,acc:['','']},R=null,W={},inc=[],undo=null,timer;
const day0=()=>Date.UTC(R.year,M().mi,1)/864e5;
const rel=(iso)=>Date.parse(iso)/864e5-day0()+1;
const iso=d=>new Date((day0()+d-1)*864e5).toISOString().slice(0,10);
const partDays=(pay,L)=>String(pay).split(',').map(x=>+(x.match(/\d+\s*$/)||[L])[0]).map(d=>Math.min(d||L,L));
// Payments of one income in a month: fixed amounts first, the open one gets the rest of the plan
// An income without any day can come whenever: nothing asks for it and today's money waits for it to be entered. Only the forecasts count on it
const anyDay=c=>c.t==='Income'&&!c.pay&&!R.parts.some(x=>x.c===c.n);
const anyInc=mi=>R.cats.filter(anyDay).reduce((t,c)=>t+Math.max(0,planAt(c.n,mi)-(mi===M().mi?inMonth(c.n,mi):0)),0);
function incomes(mi,L){const o=[];for(const c of R.cats)if(c.t==='Income'&&!anyDay(c)){const plan=planAt(c.n,mi);if(!plan)continue;let q=R.parts.filter(x=>x.c===c.n).map(x=>({...x}));if(!q.length){const n=partDays(c.pay,L);q=n.map(d=>({d,a:n.length>1?plan/n.length:null}))}
 const fix=q.reduce((t,x)=>t+(x.a||0),0),open=q.filter(x=>x.a==null);if(!open.length&&q.length)q[q.length-1].a+=plan-fix;for(const x of open)x.a=(plan-fix)/open.length;
 q.forEach(x=>{if(x.a>.004)o.push([c.n+'#'+x.d,c.n,Math.round(x.a*100)/100,Math.min(x.d,L),c.n])})}return o.sort((a,b)=>a[3]-b[3])}
const planAt=(c,mi)=>mi>11?R.cats.find(x=>x.n===c)?.normal||0:R.plan[c]?.[mi]||0;
const lenOf=mi=>new Date(Date.UTC(R.year,mi+1,0)).getUTCDate();
// Bills, loans and known appointments: id, name, amount, day, section if it sits inside one, flags
function dues(mi){const L=lenOf(mi),o=[];for(const c of R.cats)if(c.t!=='Income'&&!LIVE.includes(c.t)){const a=planAt(c.n,mi);if(a>.004||c.t==='If possible')o.push([c.n,c.n,a,partDays(c.pay,L)[0],null,{poss:c.t==='If possible',type:c.t}])}
 for(const x of R.fixed)o.push(['fix:'+x.name,x.name,x.amount,x.day,x.cat,{}]);
 const p=R.year+'-'+String(mi+1).padStart(2,'0');for(const x of R.events)if(x.d.startsWith(p))o.push(['ev:'+x.n+x.d,x.n,x.a,+x.d.slice(8),x.c,{}]);
 for(const x of R.extras)if(x.c==='Optional'&&x.m===mi+1&&x.a>0)o.push(['big:'+x.n,x.n||'Bigger purchase',x.a,L,'Optional',{big:1}]);
 return o}
function build(){const early=R.today<R.year+'-01-01',late=R.today>R.year+'-12-31',now=early?R.year+'-01-01':late?R.year+'-12-31':R.today,mi=+now.slice(5,7)-1,L=lenOf(mi),day=+now.slice(8);
 const plan={};for(const c of R.cats)if(LIVE.includes(c.t))plan[c.n]=[c.t,planAt(c.n,mi)];
 Object.assign(S,{early,day,m:{name:MN[mi],mi,days:L,plan,dues:dues(mi)}});W=R;inc=incomes(mi,L);
 const isInc=new Set(R.cats.filter(c=>c.t==='Income').map(c=>c.n));
 S.all=R.log.map(x=>({id:x.k||'r'+x.r,d:rel(x.d),c:x.c,a:x.a,n:x.n,raw:x,inc:isInc.has(x.c)?1:0})).sort((a,b)=>a.d-b.d);
 S.log=S.all.filter(x=>x.d>=1&&x.d<=L);
 // Say which entry paid which bill or income
 for(const x of S.log){let hit;if(x.inc)hit=inc.filter(y=>y[4]===x.c&&!isDone(y[0])&&Math.abs(y[3]-x.d)<=10).sort((a,b)=>Math.abs(a[3]-x.d)-Math.abs(b[3]-x.d))[0];else hit=M().dues.find(y=>y[4]?y[4]===x.c&&y[1]===x.n&&!isDone(y[0]):y[0]===x.c);if(hit)x.b=hit[0]}}
const bigInc=()=>inc.reduce((t,x)=>t+x[2],0)/4;
function planOf(mi){const o={};for(const c in M().plan)o[c]=planAt(c,mi);return o}
const sum=o=>Object.values(o).reduce((t,x)=>t+x,0);
const inMonth=(c,mi)=>R.log.filter(x=>x.c===c&&+x.d.slice(5,7)===mi+1).reduce((t,x)=>t+x.a,0);
function monthOf(mi){const pl=planOf(mi);for(const c in pl)if(isGoal(c))delete pl[c];return{pl,ac:mi<=M().mi?Object.fromEntries(Object.keys(pl).map(c=>[c,inMonth(c,mi)])):null}}
// Sections by use: each entry counts, older ones count less. Today's entries wait until tomorrow, so buttons don't jump
function byUse(){const w={};for(const x of S.all)if(!x.inc&&!x.b&&x.d<S.day)w[x.c]=(w[x.c]||0)+.5**((S.day-x.d)/14);return Object.keys(M().plan).sort((a,b)=>(w[b]||0)-(w[a]||0))}
const billsOf=mi=>dues(mi).filter(x=>!x[4]);
const big=mi=>R.extras.filter(x=>x.c==='Optional'&&x.m===mi+1);
// Money left at the end of a month: this month's forecast, then the plan
function endOf(mi){let b=bal()+anyInc(M().mi);for(const x of inc)if(!isDone(x[0]))b+=x[2];for(const x of M().dues)if(!x[4]&&!isDone(x[0]))b-=x[2];for(const c in M().plan)b-=Math.max(0,cat(c).fc-spent(c));
 for(let i=M().mi+1;i<=mi;i++){b+=anyInc(i);for(const x of incomes(i,lenOf(i)))b+=x[2];for(const x of billsOf(i))b-=x[2];b-=sum(planOf(i))}return b}
function family(yr){const ix=yr?[...Array(M().mi+1).keys()]:[M().mi],add=a=>ix.reduce((t,i)=>t+a[i],0);return{r:Object.entries(R.family.cats).map(([c,a])=>[c,add(a)]).filter(x=>x[1]>.004).sort((a,b)=>b[1]-a[1]),who:R.family.who.map(w=>({name:w.name,look:w.look,a:add(w.t)}))}}
// What could go to the credit card in the first ten days: money the chosen sections left unspent last month.
// Never more than the card owes, or than is free after the plan until the next income
function repay(){const mi=M().mi-1;if(!R.card||mi<0||S.day>10||!R.log.some(x=>+x.d.slice(5,7)===mi+1&&M().plan[x.c]))return{a:0};
 const a=R.card.spare.reduce((t,c)=>t+planAt(c,mi)-inMonth(c,mi),0)-S.log.filter(x=>/^credit card/i.test(x.c)).reduce((t,x)=>t+x.a,0),t=tight();return{a:Math.max(0,Math.floor(Math.min(a,cardUsed(),t.total-need()*t.n))),mi}}
// A light line when money is tight: never two days in a row, gone with a tap. All of them are our own
// A coin in front marks a line from their game
const LINES={petrol:['Not buying it is 100% off.','*Your gold is soulbound until payday.','Your wallet is on a diet. It is doing great.','*Low on mana. Sit down, drink some water, spend nothing.','The shop will still be there after payday.','*Do not pull the boss before payday.','Boring days build good months.','*You survived death. You will survive until payday.','*Shopping is on cooldown. Ready again on payday.','Hold the line. Payday is already on its way.','*Not an upgrade. Leave the loot.','*The undead do not impulse buy.','The best deal today is at home, in the fridge.','*Save the gold now, get the mount later.','Every euro you keep today is one you don\'t have to earn again.','*The auction house can wait. It always does.','Nothing is a surprisingly good thing to buy today.','*Daily quest: spend 0 gold. Reward: a calm evening.','Future you just sent a thank-you note.','Your bank account asked for a quiet evening.','Slow is fine. Slow still gets to debt-free.','Tight weeks end. Good habits stay.'],
 ballet:[['Hold the pose. Payday is the curtain call.','Noturi pozu! Algas diena būs tavs fināls.'],['*Your gold is soulbound until payday.','*Tavs zelts ir piesaistīts tev līdz algas dienai.'],['Even a prima ballerina rests between the acts. So can your wallet.','Pat primabalerīna starp cēlieniem atpūšas. Tavs maciņš arī drīkst.'],['*Even the best healer needs a break. So does your wallet.','*Pat labākajam dziedniekam vajag atpūtu. Arī tavam maciņam.'],['Shoulders down, chin up, wallet closed.','Pleci lejā, zods augšā, maciņš ciet.'],['*Low on mana. Sit down, drink some water, spend nothing.','*Mana gandrīz beigusies. Apsēdies, padzeries ūdeni un neko netērē.'],['Small steps make the whole dance.','No maziem soļiem top visa deja.'],['*Save the gold now, get the mount later.','*Krāj zeltu tagad, jājamdzīvnieku iegūsi vēlāk.'],['One graceful turn past the shop window. Bravo!','Viens graciozs piruets garām skatlogam. Bravo!'],['*Do not pull the boss before payday.','*Neuzbrūc bosam pirms algas dienas.'],['The swan looks calm too, and paddles hard under the water.','Arī gulbis izskatās mierīgs, bet zem ūdens cītīgi airē.'],['*Daily quest: spend 0 gold. Reward: a calm evening.','*Dienas uzdevums: iztērē 0 zelta. Balva: mierīgs vakars.'],['The pause is part of the music.','Arī pauze ir daļa no mūzikas.'],['Not every day needs a grand jeté. Today a small plié is enough.','Ne katrai dienai vajag lielo lēcienu. Šodien pietiks ar mazu plijē.'],['Balance is your thing, on stage and in the budget.','Līdzsvars ir tava stiprā puse gan uz skatuves, gan budžetā.'],['The new shoes will wait. The audience already loves you.','Jaunās kurpes pagaidīs. Publika tevi jau mīl.']]};
// A personal message, if the sheet has any for this person: after 2 days, then 3, then 2. The texts never live in this page
let noted=0;
function note(){const l=R.notes||[];let c=L.note;if(!l.length)return'';
 if(c?.d!==R.today){if(c&&Date.parse(R.today)-Date.parse(c.d)<(2+c.i%2)*864e5||L.cheer?.d===R.today&&!L.cheer.off)return'';c=L.note={d:R.today,i:c?c.i+1:0};noted=0;keep()}
 if(c.off)return'';const x=l[c.i%l.length],t=esc(S.lang==='lv'?x[1]||x[0]:x[0]||x[1]),first=!noted;noted=1;if(first)setTimeout(()=>{if(S.tab==='today'&&!S.locked)fx('love')},450);
 return `<button class="card cheer note${first?' in':''}" data-do="note" data-raw><span class="b">${t}</span></button>`}
let cheered=0;
function cheer(hard){if(S.early||!hard||R.notes?.length&&L.note?.d===R.today)return'';let c=L.cheer;const l=LINES[pink()?'ballet':'petrol'];
 if(c?.d!==R.today){if(c&&Date.parse(R.today)-Date.parse(c.d)<2*864e5)return'';c=L.cheer={d:R.today,i:c?(c.i+1)%l.length:0};cheered=0;keep()}
 if(c.off)return'';const x=l[c.i%l.length],t=Array.isArray(x)?x[S.lang==='lv'?1:0]:x,first=!cheered;cheered=1;
 return `<button class="card cheer${first?' in':''}" data-do="cheer" data-raw>${t[0]==='*'?coin(30):''}<span class="b">${esc(t.replace('*',''))}</span></button>`}
// ---- Small moments, all drawn here. They lie over the page, take no taps, leave by themselves and stay off with reduced motion
const coin=h=>`<svg class="coin" width="${h}" height="${h}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#B5791A"/><circle cx="20" cy="19" r="17" fill="#F0BE4A"/><circle cx="20" cy="19" r="12.500" fill="none" stroke="#C98A1B" stroke-width="2"/><path d="M20 10l2.700 6 6.300.7-4.700 4.300 1.300 6.300L20 24l-5.600 3.300 1.300-6.300-4.700-4.300 6.300-.7z" fill="#C98A1B"/></svg>`;
const skull=h=>`<svg class="skull" width="${h}" height="${h}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3C10 3 4 10 4 18c0 6 3 10 7 12v5c0 1 1 2 2 2h14c1 0 2-1 2-2v-5c4-2 7-6 7-12 0-8-6-15-16-15z" fill="#DDE5CF"/><path d="M29 6c4 3 7 7 7 12 0 6-3 10-7 12v5c0 1-1 2-2 2h-4c3-9 8-17 6-31z" fill="#B9C6A4"/><ellipse cx="13.500" cy="20" rx="4.500" ry="5" fill="#1B2A1F"/><ellipse cx="26.500" cy="20" rx="4.500" ry="5" fill="#1B2A1F"/><circle cx="13.500" cy="20.500" r="1.700" fill="#9BE04A"/><circle cx="26.500" cy="20.500" r="1.700" fill="#9BE04A"/><path d="M20 25l-2 4h4z" fill="#1B2A1F"/><path d="M16 32v5M20 32v5M24 32v5" stroke="#1B2A1F" stroke-width="1.300"/></svg>`;
// Debts as raid bosses. A full bar is what was owed at New Year. Empty until the script sends that number
function bosses(){const D=R.debts,l=[['Credit line',D.line],...D.loans,[D.later[0]?.name,D.later[0]]].filter(x=>x[1]?.start>0);if(pink()||!l.length)return'';const now=l.find(x=>x[1].left>.01);
 return `<div class="card"><h3>Raid bosses</h3><p class="m">A full bar is what you owed at New Year.</p>${l.map(x=>{const p=Math.max(0,Math.min(1,x[1].left/x[1].start)),dead=x[1].left<=.01;return `<div class="sec boss-row">${skull(34)}<div><div class="sp"><span class="b">${x[0]}</span><span class="b">${dead?'Defeated':e(x[1].left)}</span></div><div class="hp"><i style="width:${p*100}%"></i></div><span class="m">${dead?'Rest in peace':(p>.995&&p<1?'99':Math.round(p*100))+'% health'+(x===now?', attack this one first':'')}</span></div></div>`}).join('')}</div>`}
const heart=h=>`<svg width="${h}" height="${h}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/></svg>`;
const paidFx=c=>fx(/^(Loan|If possible)$/.test(R.cats.find(x=>x.n===c)?.t)?'boss':'quest');
// Everything this person entered in one month, newest first. A tap opens the entry to change or delete it
function logView(){const mi=S.arg==null?M().mi:+S.arg,m=R.year+'-'+String(mi+1).padStart(2,'0'),days=[];
 for(const x of S.all.filter(y=>y.raw.d.slice(0,7)===m).reverse()){if(days.at(-1)?.d!==x.d)days.push({d:x.d,l:[]});days.at(-1).l.push(x)}
 return `<div class="step"><button data-do="mlog:${mi-1}" ${mi<1?'disabled':''} aria-label="Earlier month">${ic('back')}</button><span class="b">${MN[mi]} ${R.year}</span><button data-do="mlog:${mi+1}" ${mi>=M().mi?'disabled':''} aria-label="Later month">${ic('fwd')}</button></div>
 ${days.length?'':'<div class="card"><p class="m">Nothing entered this month.</p></div>'}${days.map(y=>{const s=y.l.reduce((t,x)=>t+(x.inc?0:x.a),0);return `<div class="card"><div class="sp"><h3>${dt(y.d)}</h3>${s&&y.l.length>1?`<span class="m">${e(s)}</span>`:''}</div>${y.l.map(x=>`<button class="row" data-do="edit:${esc(x.id)}"><div><p class="b">${esc(x.c)}</p>${x.n?`<p class="m" data-raw>${esc(x.n)}</p>`:''}${x.raw.w?'<p class="m">Credit card</p>':''}</div><span class="b">${x.inc?'+':''}${e(x.a)}</span></button>`).join('')}</div>`}).join('')}`}
// Taken by the bank itself: the money is held until then, and one tap afterwards confirms it
const isAuto=x=>(R.auto||[]).includes(x[0]);
// The newest emailed bill, when it belongs to the running month
const billOf=id=>{const b=(R.bills||[]).find(x=>x.c===id);return b&&b.due.slice(0,7)===R.year+'-'+String(M().mi+1).padStart(2,'0')&&/^https:\/\//.test(b.u)?b:null};
const oddBill=(b,plan)=>plan&&b.a>plan*1.5&&b.a-plan>5;
function fx(kind){if(calm())return;document.querySelector('.fx')?.remove();const b=document.createElement('div');b.className='fx';b.setAttribute('aria-hidden','true');document.body.append(b);
 const W=innerWidth,H=innerHeight,put=(html,x,y,frames,o)=>{const n=document.createElement('i');n.innerHTML=html;n.style.left=x+'px';n.style.top=y+'px';b.append(n);n.animate(frames,{fill:'both',...o});return n};
 if(kind==='love'){for(let i=0;i<11;i++){const x=W*(.06+.088*i),s=16+i*7%19,w=(i%2?1:-1)*(14+i*5%16),up=H*(.3+i*3%7*.06);put(heart(s),x,H*.62,[{transform:'translate(0,0) scale(.3)',opacity:0},{transform:`translate(${w}px,${-up*.35}px) scale(1)`,opacity:.95,offset:.3},{transform:`translate(${-w}px,${-up*.7}px)`,opacity:.8,offset:.7},{transform:`translate(${w}px,${-up}px) scale(.9)`,opacity:0}],{duration:2300,delay:i*4%11*90,easing:'ease-out'})}
  const y=H*.5,f=[];for(let i=0;i<=16;i++){const t=i/16;f.push({transform:`translate(${-90+(W+150)*t}px,${-Math.abs(Math.sin(t*Math.PI*2))*90}px) scaleX(${i%4===2?-1:i%2?.15:1})`})}put(dancer(130),0,y,f,{duration:2600,delay:200})}
 else{const boss=kind==='boss';for(let i=0;i<12;i++){const a=(i/11-.5)*2.4,r=90+i*37%70;put(coin(15+i*5%9),W/2-10,118,[{transform:'translate(0,0) scale(.2)',opacity:0},{transform:`translate(${Math.sin(a)*r}px,${-20-i*13%36}px) rotate(${a*120}deg)`,opacity:1,offset:.3},{transform:`translate(${Math.sin(a)*r*1.5}px,${170+i*29%90}px) rotate(${a*400}deg)`,opacity:0}],{duration:1500,delay:260+i*18,easing:'ease-in-out'})}
  const n=put(`<b class="quest${boss?' boss':''}">${pink()?dancer(40):boss?`<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F0BE4A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3l12 12M20 3L8 15M13.500 17.500l4-4M6.500 13.500l4 4M16 16l4 4M8 16l-4 4"/></svg>`:coin(32)}<span>${boss?'Boss hit':'Quest complete'}</span></b>`,0,84,[{transform:'translateY(-60px) scale(.7)',opacity:0,easing:'cubic-bezier(.2,1.2,.4,1)'},{transform:'none',opacity:1,offset:.14},{transform:'none',opacity:1,offset:.82},{transform:'translateY(-24px)',opacity:0}],{duration:2400});n.style.width='100%';localise(n);
  if(pink())n.querySelector('.dancer').animate([{transform:'scaleX(1)'},{transform:'scaleX(-1)'},{transform:'scaleX(1)'}],{duration:480,iterations:4})}
 setTimeout(()=>b.remove(),3700)}
// Tips from the review, shown until their date
const tips=()=>Object.entries(R.learned||{}).filter(([,z])=>z.en&&z.till&&z.till>=R.today).map(([c,z])=>[c,S.lang==='lv'&&z.lv||z.en]);
// Days without any entry. A gap makes the forecast too low
const quiet=()=>{const n=S.all.filter(x=>x.d<=S.day).at(-1);return n?S.day-n.d:0};
const cardUsed=()=>R.card?R.card.used+S.all.reduce((t,x)=>t+(x.raw.w?x.a:/^credit card/i.test(x.c)?-x.a:0),0):0;
const LV={
"{m} {y}":"$1 $2",
"Coach":"Treneris",
"Massage":"Masāža",
"Psychotherapy":"Psihoterapija",
"Card fees":"Kartes maksa",
"Credit card repayment":"Kredītkartes atmaksa",
"Income":"Ienākumi",
"{n} has to last until {s} on {d}.":"$1 jāpietiek līdz $3d.",
"{s} comes on {d}.":"$1 būs $2l.",
"Main account, without the credit card.":"Galvenais konts, bez kredītkartes.",
"Used on the credit card":"Iztērēts no kredītkartes",
"The year has just started":"Gads tikko sācies",
"Planned everyday spending for the year, without bills.":"Gadā plānotie ikdienas tēriņi, bez rēķiniem.",
"Interest, estimate: {n} a month":"Procenti, aptuveni: $1 mēnesī",
"You could pay {n} off the card":"Kartei vari atmaksāt $1",
"This stayed unspent in {l} in {m}.":"Tas $2l palika neiztērēts šeit: $1.",
"It leaves enough for your plan until the next income.":"Plānam līdz nākamajam ienākumam pietiks.",
"Nothing entered for {n} days.":"Jau $1 [dienu|dienas] nekas nav ievadīts.",
"If something is missing, the forecast is too low.":"Ja kaut kā trūkst, prognoze ir par zemu.",
"Quest complete":"Uzdevums izpildīts",
"Boss hit":"Trāpījums bosam",
"Help":"Palīdzība",
"How to use the app and the sheet":"Kā lietot lietotni un tabulu",
"Entry log":"Ierakstu žurnāls",
"Everything you entered, newest first":"Viss, ko ievadīji, jaunākais augšā",
"Nothing entered this month.":"Šajā mēnesī nekas nav ievadīts.",
"Tap again to delete":"Pieskaries vēlreiz, lai dzēstu",
"A goal, not a limit":"Mērķis, nevis ierobežojums",
"Goal {n}, can be more or less":"Mērķis $1, var būt vairāk vai mazāk",
"Goal {n}":"Mērķis $1",
"this month":"šomēnes",
"Goals are not counted either.":"Arī mērķi nav iekļauti.",
"Automatic":"Automātiski",
"Did it go out?":"Vai noņemts?",
"Yes":"Jā",
"Vibration":"Vibrācija",
"On":"Ieslēgta",
"Off":"Izslēgta",
"Pay off the card":"Atmaksāt kartei",
"Open the {s} app":"Atvērt $1 lietotni",
"Connect this phone":"Savieno šo telefonu",
"Set up the fingerprint":"Iestatīt pirksta nospiedumu",
"This phone will open the budget only with your fingerprint or screen lock.":"Šis telefons atvērs budžetu tikai ar pirksta nospiedumu vai ekrāna bloķēšanu.",
"In the spreadsheet, open the menu Budget app, choose your name and scan the code with this phone.":"Tabulā atver izvēlni Budget app, izvēlies savu vārdu un noskenē kodu ar šo telefonu.",
"The fingerprint was not confirmed.":"Pirksta nospiedums netika apstiprināts.",
"Try again.":"Mēģini vēlreiz.",
"The sheet did not answer.":"Tabula neatbildēja.",
"Check your connection and try again.":"Pārbaudi savienojumu un mēģini vēlreiz.",
"This phone is no longer connected.":"Šis telefons vairs nav savienots.",
"Scan a new code from the sheet.":"Noskenē jaunu kodu no tabulas.",
"Reading your budget":"Lasu tavu budžetu",
"Saving":"Saglabā",
"Offline":"Bezsaistē",
"{n} waiting":"Gaida: $1",
"One change was not saved, because the sheet was changed meanwhile":"Viena izmaiņa netika saglabāta, jo tabula pa to laiku mainījās",
"Add income":"Pievienot ienākumu",
"Bonuses and anything irregular":"Prēmijas un viss neregulārais",
"Which income is it?":"Kas tas par ienākumu?",
"Other income":"Citi ienākumi",
"The year starts on 1 January.":"Gads sākas 1. janvārī.",
"What you enter before that is saved with the date 1 January.":"Viss, ko ievadi pirms tam, tiek saglabāts ar datumu 1. janvāris.",
"If possible":"Ja iespējams",
"Pay it in your bank, then mark it here.":"Samaksā to savā bankā un tad atzīmē šeit.",
"How you pay":"Kā maksāt",
"Disconnect this phone":"Atvienot šo telefonu",
"Disconnect this phone?":"Vai atvienot šo telefonu?",
"Your budget stays in the sheet. To use the app here again, scan a new code.":"Tavs budžets paliek tabulā. Lai atkal lietotu lietotni šeit, noskenē jaunu kodu.",
"Yes, disconnect":"Jā, atvienot",
"{n} changes are not saved yet and will be lost.":"$1 izmaiņas vēl nav saglabātas un pazudīs.",
"Date":"Datums",
"No spending yet.":"Vēl nav tēriņu.",
"Everything went as planned.":"Viss notika kā plānots.",
"Today":"Šodien",
"Month":"Mēnesis",
"Bills":"Rēķini",
"More":"Vairāk",
"Main":"Galvenā izvēlne",
"Add spending":"Pievienot tēriņu",
"Back":"Atpakaļ",
"Undo":"Atsaukt",
"Delete":"Dzēst",
"Decimal point":"Komats",
"Unlock with fingerprint":"Atbloķēt ar pirksta nospiedumu",
"Tap to unlock with your fingerprint":"Pieskaries, lai atbloķētu ar pirksta nospiedumu",
"Groceries":"Pārtika",
"{n}, {d}":"$1, $2",
"Amount":"Summa",
"Telecommunication":"Telefons",
"Animal care":"Dzīvnieki",
"Home":"Mājas",
"Smoking":"Cigaretes",
"Leisure":"Izklaide",
"Ballet & hobbies":"Balets un hobiji",
"Health & beauty":"Veselība un skaistums",
"Transportation":"Ceļš un auto",
"Optional":"Papildu",
"Subscriptions":"Abonementi",
"Business":"Bizness",
"Gaming & Education":"Spēles un izglītība",
"Salary":"Alga",
"Car payment":"Auto maksājums",
"Total":"Kopā",
"You can spend today":"Šodien vari tērēt",
"You can spend today, once your money is in":"Šodien vari tērēt, kad nauda būs ienākusi",
"Short before {d}":"Pietrūkst līdz $1d",
"Salary comes on {d}.":"Alga būs $1l.",
"Until then, move a payment or hold back.":"Līdz tam pārcel kādu maksājumu vai tērē mazāk.",
"Each day":"Katru dienu",
"Left over from earlier days":"Ietaupīts iepriekšējās dienās",
"Spent ahead on earlier days":"Iepriekš iztērēts par daudz",
"Spent today":"Šodien iztērēts",
"You are {n} over.":"Pārtērēts par $1.",
"Back in plus on {d}.":"Plusā atkal būsi $1l.",
"{n} has to last until Salary on {d}.":"$1 jāpietiek līdz algai $2l.",
"Unpaid bills are already taken off.":"Neapmaksātie rēķini jau ir atskaitīti.",
"This counts the {n} due today, so confirm it below.":"Šeit ieskaitīti $1, kam jāienāk šodien. Apstiprini to zemāk.",
"{n}% of your free money since {d} is used":"Kopš $2g iztērēti $1% brīvās naudas",
"{n}% of your free money since {d} is used.":"Kopš $2g iztērēti $1% brīvās naudas.",
"Slow down now":"Tagad tērē lēnāk",
"Did this arrive?":"Vai nauda ienāca?",
"Received":"Saņemts",
"Planned {n}, {d}":"Plānots $1, $2",
"{n} received":"Saņemts: $1",
"To pay":"Jāmaksā",
"Pay":"Maksāt",
"Paid":"Apmaksāts",
"Unpaid":"Neapmaksāts",
"Tomorrow":"Rīt",
"In {n} days":"Pēc $1 [dienas|dienām]",
"{n} days late":"Kavē $1 [dienu|dienas]",
"1 day late":"Kavē 1 dienu",
"Worth a look":"Ieskaties šeit",
"{n} of {n} spent, day {n} of {n}":"Iztērēti $1 no $2, $3. diena no $4",
"On the account":"Kontā",
"Credit card included.":"Kredītkarte ieskaitīta.",
"Tap to compare with your bank":"Pieskaries, lai salīdzinātu ar banku",
"Matches your bank, checked {d}":"Sakrīt ar banku, pārbaudīts $1l",
"Bank and app differ by {n}":"Banka un lietotne atšķiras par $1",
"Something was spent but not entered.":"Kāds tēriņš nav ievadīts.",
"The bank has more than expected.":"Bankā ir vairāk, nekā gaidīts.",
"Tap to sort it out.":"Pieskaries, lai to sakārtotu.",
"Heading for":"Mēneša prognoze",
"Heading for {n}":"Prognoze $1",
"{n} over":"$1 virs plāna",
"{n} under":"$1 zem plāna",
"over":"virs plāna",
"under":"zem plāna",
"{n} left":"atlikuši $1",
"left":"atlikuši",
"{n} so far":"līdz šim $1",
"Plan {n}":"Plāns $1",
"Forecast {n}":"Prognoze $1",
"the plan of {n}.":"(plāns ir $1).",
"{n} under the plan of {n}.":"$1 zem plāna, kas ir $2.",
"Spent so far: {n}.":"Līdz šim iztērēts: $1.",
"Bills are not counted here.":"Rēķini šeit nav ieskaitīti.",
"Sections":"Sadaļas",
"The dark mark is where today should be.":"Tumšā atzīme rāda, cik šodien vajadzētu būt.",
"of {n}":"no $1",
"On track":"Viss kārtībā",
"{n}% used":"Iztērēti $1%",
"{n} spent of {n}":"Iztērēti $1 no $2",
"Spent against plan":"Tēriņi pret plānu",
"Add to {s}":"Pievienot: $1",
"Entries":"Ieraksti",
"Nothing yet this month.":"Šomēnes vēl nekā nav.",
"{s}: {n} spent, plan {n}, heading for {n}":"$1: iztērēti $2, plāns $3, prognoze $4",
"Still to pay in {m}":"$1l vēl jāmaksā",
"All paid.":"Viss apmaksāts.",
"Nothing paid yet.":"Vēl nekas nav apmaksāts.",
"Can I afford this?":"Vai varu to atļauties?",
"Try a price before you buy":"Pārbaudi cenu pirms pirkšanas",
"Monthly report":"Mēneša pārskats",
"{m}, and every month before it":"$1 un visi iepriekšējie mēneši",
"The whole year":"Viss gads",
"Every month against the plan":"Katrs mēnesis pret plānu",
"Plan a bigger purchase":"Ieplānot lielāku pirkumu",
"Pick a month, see what it does to the year":"Izvēlies mēnesi un redzi, kā mainās gads",
"Change the plan":"Mainīt plānu",
"This month or any later one":"Šim vai kādam vēlākam mēnesim",
"Family":"Ģimene",
"Where you both spend the most and least":"Kam abi tērējat visvairāk un vismazāk",
"Weekly balance check":"Iknedēļas atlikuma pārbaude",
"Compare the app with your bank":"Salīdzini lietotni ar banku",
"Bills, income and warnings":"Rēķini, ienākumi un brīdinājumi",
"Connected sheet":"Pievienotā tabula",
"Language":"Valoda",
"Lock the app":"Bloķēt lietotni",
"Scan a receipt":"Skenēt čeku",
"What was it for?":"Kam tērēji?",
"What was the next part for?":"Kam bija nākamā daļa?",
"Which section is right?":"Kura sadaļa ir pareizā?",
"Used most":"Biežāk lietotās",
"Used less often":"Retāk lietotās",
"{n} of {n} in {s}":"$1 no $2, $3",
"Yesterday":"Vakar",
"Note":"Piezīme",
"Save":"Saglabāt",
"Split: add another amount":"Sadalīt: pievienot vēl vienu summu",
"Add to receipt":"Pievienot čekam",
"Change amount":"Mainīt summu",
"Change the amount":"Mainīt summu",
"Save change":"Saglabāt izmaiņas",
"Delete this entry":"Dzēst šo ierakstu",
"Remove from receipt":"Noņemt no čeka",
"No section chosen yet":"Sadaļa vēl nav izvēlēta",
"{n} added to {s}":"Pievienots: $2, $1",
"{s} paid, {n}":"Apmaksāts: $1, $2",
"Changed to {n}":"Mainīts uz $1",
"Change {s}":"Mainīt: $1",
"Entry deleted":"Ieraksts dzēsts",
"{n} amounts saved, {n}":"Saglabātas $1 summas, $2",
"1 amounts saved, {n}":"Saglabāta 1 summa, $1",
"Split receipt":"Sadalīt čeku",
"Check before saving":"Pārbaudi pirms saglabāšanas",
"Tap a section or an amount to change it.":"Pieskaries sadaļai vai summai, lai to mainītu.",
"Choose a section":"Izvēlies sadaļu",
"Matches the receipt total":"Sakrīt ar čeka kopsummu",
"The receipt says {n}":"Čekā ir $1",
"Add another amount":"Pievienot vēl vienu summu",
"Save {n} amounts":"Saglabāt $1 summas",
"Save 1 amount":"Saglabāt 1 summu",
"As planned":"Kā plānots",
"{n} more than planned":"Par $1 vairāk, nekā plānots",
"{n} less than planned":"Par $1 mazāk, nekā plānots",
"Planned {n}.":"Plānots $1.",
"Planned {n}":"Plānots $1",
"Type to change it.":"Raksti, lai mainītu.",
"No bill in your email":"E-pastā nav rēķina",
"Pay it in the bank app.":"Samaksā to bankas lietotnē.",
"Open the bank app":"Atvērt bankas lietotni",
"Bank app":"Bankas lietotne",
"Your bank app opens here.":"Šeit atvērsies tava bankas lietotne.",
"You make the transfer and confirm it yourself.":"Pārskaitījumu veic un apstiprini tu.",
"Did the payment go through?":"Vai maksājums izdevās?",
"The app cannot see your bank, so tell it here.":"Lietotne neredz tavu banku, tāpēc atzīmē šeit.",
"Yes, paid {n}":"Jā, samaksāti $1",
"Not yet":"Vēl nē",
"Already paid, mark it":"Jau samaksāts, atzīmēt",
"Type the price":"Ieraksti cenu",
"You see at once what it does to your days.":"Uzreiz redzēsi, kā mainās tavas dienas.",
"Yes, it fits":"Jā, vari atļauties",
"You keep {n} a day until {d}.":"Tev paliek $1 dienā līdz $2d.",
"Your plan needs about {n}.":"Plānam vajag ap $1.",
"Not now":"Tagad nē",
"Only if you cut back":"Tikai, ja tērēsi mazāk",
"You would be {n} short before {d}.":"Līdz $2d pietrūktu $1.",
"It leaves {n} a day until {d}.":"Paliek $1 dienā līdz $2d.",
"It fits from {d}.":"To varēsi atļauties no $1g.",
"It does not fit before the next salary either.":"To nevar atļauties arī līdz nākamajai algai.",
"No finished month yet":"Vēl nav neviena pabeigta mēneša",
"The January report comes on 1 February.":"Janvāra pārskats būs 1. februārī.",
"The first one comes on 1 February":"Pirmais būs 1. februārī",
"Earlier month":"Iepriekšējais mēnesis",
"Later month":"Nākamais mēnesis",
"{m} ended":"$1 noslēdzās",
"Spent {n}, planned {n}.":"Iztērēti $1, plānoti $2.",
"Under plan":"Zem plāna",
"Over plan":"Virs plāna",
"As planned: {l}":"Kā plānots: $1",
"Watch next":"Pievērs uzmanību",
"{s} went over the most.":"Visvairāk pārtērēts: $1.",
"Staying on plan there would have kept the whole month within plan.":"Ja tur ievērotu plānu, viss mēnesis iekļautos plānā.",
"Staying on plan there would have saved {n}.":"Ievērojot plānu tur, ietaupītu $1.",
"After {n} months":"Pēc $1 [mēneša|mēnešiem]",
"Everyday spending against the plan, without bills.":"Ikdienas tēriņi pret plānu, bez rēķiniem.",
"Left at the end of {m}":"Paliks $1g beigās",
"This month's forecast, then your plan.":"Šī mēneša prognoze, tālāk tavs plāns.",
"Bills and planned purchases are counted.":"Rēķini un plānotie pirkumi ir ieskaitīti.",
"Month by month":"Pa mēnešiem",
"The dark mark is the plan.":"Tumšā atzīme ir plāns.",
"Tap a finished month for its report, or a coming one to change it.":"Pieskaries pabeigtam mēnesim, lai redzētu pārskatu, vai nākamajam, lai to mainītu.",
"Tap an amount to change it.":"Pieskaries summai, lai to mainītu.",
"The plan you started the year with stays as it was, so you can always compare.":"Gada sākuma plāns paliek nemainīts, tāpēc vienmēr vari salīdzināt.",
"Bigger purchases":"Lielāki pirkumi",
"Bigger purchase":"Lielāks pirkums",
"{n}, under Optional":"$1, sadaļā Papildu",
"Remove":"Noņemt",
"{s} removed":"Noņemts: $1",
"Everyday spending":"Ikdienas tēriņi",
"What is it?":"Kas tas ir?",
"End of {m}":"$1g beigās",
"Every month still ends in plus":"Katrs mēnesis joprojām beidzas plusā",
"Type the price to see what it changes":"Ieraksti cenu, lai redzētu, kas mainās",
"{m} would end at {n}":"$1 beigtos ar $2",
"Plan it for {m}":"Ieplānot $1l",
"{s} planned for {m}":"Ieplānots $2l: $1",
"Now":"Tagad",
"New":"Jaunā summa",
"No change yet":"Vēl nekas nav mainīts",
"{n} less left by the end of the year":"Gada beigās paliks par $1 mazāk",
"{n} more left by the end of the year":"Gada beigās paliks par $1 vairāk",
"{n} less left at the end of {m}":"$2g beigās paliks par $1 mazāk",
"{n} more left at the end of {m}":"$2g beigās paliks par $1 vairāk",
"Only {m}":"Tikai $1l",
"only {m}":"tikai $1l",
"{m} to December":"No $1g līdz decembrim",
"Check and save":"Pārbaudīt un saglabāt",
"Check the change":"Pārbaudi izmaiņas",
"Change the plan?":"Vai mainīt plānu?",
"For":"Kad",
"Each month":"Katru mēnesi",
"This changes the sheet.":"Tas mainīs tabulu.",
"You can undo it right after.":"Uzreiz pēc tam to var atsaukt.",
"Yes, change it":"Jā, mainīt",
"No, go back":"Nē, atgriezties",
"Plan changed: {s} {n}":"Plāns mainīts: $1 $2",
"{m} so far":"$1 līdz šim",
"This year":"Šogad",
"You two spent":"Jūs abi iztērējāt",
"Most on":"Visvairāk",
"Least on":"Vismazāk",
"Together, by section":"Kopā pa sadaļām",
"Everyday spending without bills.":"Ikdienas tēriņi bez rēķiniem.",
"Money you give each other is not counted.":"Nauda, ko dodat viens otram, nav ieskaitīta.",
"Balance check":"Atlikuma pārbaude",
"The app expects":"Pēc lietotnes datiem jābūt",
"across your accounts.":"visos tavos kontos kopā.",
"Type what the bank shows, once a week.":"Reizi nedēļā ieraksti, ko rāda banka.",
"Main account":"Galvenais konts",
"Credit card":"Kredītkarte",
"The difference shows here.":"Šeit parādīsies starpība.",
"It matches.":"Sakrīt.",
"Nothing is missing.":"Nekā netrūkst.",
"Done":"Gatavs",
"{n} was spent but not entered.":"$1 iztērēti, bet nav ievadīti.",
"{n} more in the bank than expected.":"Bankā ir par $1 vairāk, nekā gaidīts.",
"Add the missing amount":"Pievienot trūkstošo summu",
"An income or a wrong entry is the usual reason.":"Parasti iemesls ir ienākums vai kļūdains ieraksts.",
"Remind me on Today":"Atgādināt sadaļā Šodien",
"The day before, and on the pay day until you tap Paid":"Dienu iepriekš un maksāšanas dienā, līdz atzīmē, ka samaksāts",
"On the day, until you tap Received":"Tajā dienā, līdz nospied Saņemts",
"A section reaches 80%":"Sadaļā iztērēti 80%",
"Once":"Vienreiz",
"A section is heading over":"Sadaļa tuvojas pārtēriņam",
"Once a day at most":"Ne biežāk kā reizi dienā",
"A section is over plan":"Sadaļa pārsniedz plānu",
"Free money is 80% used":"Iztērēti 80% brīvās naudas",
"Once between two incomes":"Vienreiz starp diviem ienākumiem",
"{s}, {n}":"$1, $2"
};
// Latvian: finished screens are translated sentence by sentence. {n} number, {d} date, {m} month, {s} section or name, {l} list; $1g, $1l and $1d pick the noun form
const MF=[['janvāris','janvāra','janvārī','janvārim'],['februāris','februāra','februārī','februārim'],['marts','marta','martā','martam'],['aprīlis','aprīļa','aprīlī','aprīlim'],['maijs','maija','maijā','maijam'],['jūnijs','jūnija','jūnijā','jūnijam'],['jūlijs','jūlija','jūlijā','jūlijam'],['augusts','augusta','augustā','augustam'],['septembris','septembra','septembrī','septembrim'],['oktobris','oktobra','oktobrī','oktobrim'],['novembris','novembra','novembrī','novembrim'],['decembris','decembra','decembrī','decembrim']];
const mon=(t,k='')=>t.replace(/(\d+ )?([A-Z][a-z]+)/,(_,d,n)=>{const i=MN.indexOf(n);if(i<0)return _;const w=MF[i]['gld'.indexOf(k||'?')+1];return d?d.trim()+'. '+w:w});
let RX;
function lvOne(t){if(R?.lv&&Object.hasOwn(R.lv,t))return R.lv[t];if(Object.hasOwn(LV,t))return LV[t];const mn=MN.join('|');
 if(new RegExp(`^(\\d+ )?(${mn})$`).test(t))return cap(mon(t));
 RX??=Object.keys(LV).filter(k=>k.includes('{')).map(k=>{const ty=[];return{ty,to:LV[k],re:new RegExp('^'+k.replace(/[.?+()]/g,'\\$&').replace(/\{(\w)\}/g,(_,c)=>{ty.push(c);return{n:'([+−-]?[\\d][\\d\\s,.]*(?: €)?)',d:`(\\d+ (?:${mn}))`,m:`(${mn})`,s:'(.+?)',l:'(.+)',y:'(\\d{4})'}[c]})+'$')}});
 for(const x of RX){const m=t.match(x.re);if(!m)continue;const g=(i,k)=>{const v=m[i],c=x.ty[i-1];return c==='d'||c==='m'?mon(v,k):c==='s'?lvOne(v):c==='l'?v.split(', ').map(lvOne).join(', '):v};
  return cap(x.to.replace(/\[(.+?)\|(.+?)\]/,(_,a,b)=>/(^|[^1])1$/.test(m[1])?a:b).replace(/\$(\d)([gld]?)(?![a-zā-ž])/g,(_,i,k)=>g(+i,k)),x.to)}
 return t}
const cap=(t,to='$')=>/^\$/.test(to)?t[0].toUpperCase()+t.slice(1):t;
const lvText=t=>{const w=t.replace(/[ \n\t]+/g,' ').trim(),one=lvOne(w);return one!==w?one:w.split(/(?<=[a-z€\d%][.?!]) (?=[A-Z])/).map(lvOne).join(' ')};
function localise(el=P){document.documentElement.lang=S.lang||'en';if(S.lang!=='lv')return;const w=document.createTreeWalker(el,4);while(w.nextNode()){const n=w.currentNode,t=n.nodeValue;if(t.trim()&&!n.parentElement.closest('[data-raw]'))n.nodeValue=t.match(/^\s*/)[0]+lvText(t)+t.match(/\s*$/)[0]}
 for(const x of el.querySelectorAll('[aria-label],[placeholder]'))for(const a of['aria-label','placeholder'])if(x.getAttribute(a))x.setAttribute(a,lvText(x.getAttribute(a)))}
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const f=n=>(Math.round(n*100)/100||0).toLocaleString(S.lang==='lv'?'lv-LV':'en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}).replace('-','−');
const e=n=>f(n)+' €',MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const M=()=>S.m;
const dt=d=>{const x=new Date((day0()+d-1)*864e5);return x.getUTCDate()+' '+MN[x.getUTCMonth()]};
const pink=()=>(invite()?.l||L?.l)==='ballet';
const bal=()=>R.start+S.all.reduce((t,x)=>t+(x.inc?x.a:x.raw.w?0:-x.a),0);
const isDone=id=>S.log.some(x=>x.b===id);
const spent=c=>S.log.filter(x=>x.c===c&&!x.inc).reduce((t,x)=>t+x.a,0);
// What still comes and goes: this month, then next month up to its first larger income
function flows(){const L=M().days,o=[];for(const x of M().dues)if(!isDone(x[0]))o.push({d:x[3],a:-x[2]});for(const c in M().plan)if(isGoal(c)&&M().plan[c][1]>spent(c))o.push({d:S.day,a:spent(c)-M().plan[c][1]});for(const x of inc)if(!isDone(x[0]))o.push({d:Math.max(x[3],S.day),a:x[2],i:x[1]});
 const mi=M().mi+1,nx=incomes(mi,lenOf(mi)),end=(nx.find(x=>x[2]>=nx.reduce((t,y)=>t+y[2],0)/4)||[0,0,0,31])[3];
 for(const x of dues(mi))if(x[3]<end)o.push({d:L+x[3],a:-x[2]});for(const x of nx)if(x[3]<=end)o.push({d:L+x[3],a:x[2],i:x[1]});return o}
// Money per day for the tightest stretch: the lowest of every wait until a coming income
function tight(less=0,from=null){const fl=flows(),st=from??S.day;let best=null;
 for(const k of fl.filter(x=>x.i&&x.d>st).sort((a,b)=>a.d-b.d)){const total=bal()-less+fl.filter(x=>x.d<k.d).reduce((t,x)=>t+x.a,0),n=k.d-st,v={per:total/n,total,d:k.d,what:k.i,n};if(!best||v.per<best.per)best=v}
 return best||{per:bal()-less,total:bal()-less,d:M().days+1,what:'next month',n:1}}
const need=()=>Object.values(M().plan).filter(x=>x[0]===DAILY).reduce((t,x)=>t+x[1],0)/M().days;
// Today's money: an equal share for each day since the last larger income, minus what was really spent, so unspent money adds up
const lastPay=()=>{const m=S.all.filter(x=>x.inc&&x.a>=bigInc()&&x.d<=S.day).map(x=>x.d);return Math.max(1-M().mi*31-31,m.length?Math.max(...m):Date.UTC(R.year,0,1)/864e5-day0()+1)};
// Card purchases count in their section, but the money is still on the account
const everyday=x=>!x.inc&&!x.b&&!x.raw.w&&M().plan[x.c]&&!isGoal(x.c);
function today(){const wait=inc.some(x=>!isDone(x[0])&&x[3]<=S.day),since=wait?S.day:lastPay(),t=tight();
 const u=(a,b)=>S.all.filter(x=>everyday(x)&&x.d>=a&&x.d<=b).reduce((n,x)=>n+x.a,0),all=u(since,S.day),before=u(since,S.day-1);
 const day=(t.total+all)/(t.d-since),carry=day*(S.day-since)-before,left=Math.min(day+carry-(all-before),t.total);
 return{day,carry,left,now:all-before,back:left<0&&day>0?S.day+Math.ceil(-left/day):null,t}}
function used(){const since=lastPay(),u=S.all.filter(x=>everyday(x)&&x.d>=since).reduce((t,x)=>t+x.a,0),left=Math.max(0,tight().total);return{p:u+left?u/(u+left):left?0:1,since}}
function cat(c,add=0){const [t,plan]=M().plan[c],L=M().days,s=spent(c)+add,Z=R.learned?.[c]||{},K=Z.k??R.steady,H=Z.h??plan,B=R.block[c];let fc=Math.max(s,plan),st='ok',tx='On track';
 if(t===DAILY)fc=s+(s+K*H/L)/(S.day+K)*(L-S.day);
 if(B&&plan){const last=add||S.log.filter(x=>x.c===c).at(-1)?.a||0;fc=(s-last/2+K*H/L)/(S.day+K)*L;const next=Math.ceil((s+B)/(plan/L));if(s<=plan)tx=next>L?'No room for another block this month':next<=S.day?'Room for a block now':'Next block fits on '+next+' '+M().name;fc=Math.max(fc,s);if(s<=plan&&s-last>plan/L*(S.day+1)){st='near';tx='Buying faster than planned'}}
 if(t===GOAL)tx='A goal, not a limit';else if(s>plan+.004){st='over';tx=e(s-plan)+' over'}else if(fc>plan*(1+R.warn)&&!B){st='near';tx='Heading for '+f(fc)}else if(plan&&s/plan>=.8&&t===DAILY){st='near';tx=Math.round(s/plan*100)+'% used'}
 return{t,plan,s,fc,st,tx}}
const bar=(v,cls='',mark)=>`<div class="bar"><i class="${cls==='ok'?'':cls}" style="width:${Math.min(100,Math.max(0,v*100))}%"></i>${mark!=null?`<u style="left:${mark*100}%"></u>`:''}</div>`;
const IC={today:'M4 11l8-7 8 7v9H4z',month:'M5 20V10M12 20V4M19 20v-7',bills:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',more:'M5 12h.01M12 12h.01M19 12h.01',plus:'M12 5v14M5 12h14',back:'M15 5l-7 7 7 7',bow:'M12 11C8 4 2 5 3 10s6 4 9 1c3 3 8 4 9-1s-5-6-9 1M12 11c-1 4-3 7-6 9M12 11c1 4 3 7 6 9',fwd:'M9 5l7 7-7 7',cam:'M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7',finger:'M6 11a6 6 0 0112 0v3M9 20c1-2 1-5 1-8a2 2 0 014 0c0 4 0 6-1 9M6 15v2M18 18l-.5 2M4 7a10 10 0 0116 0'};
const ic=(k,s=24,w=2)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='more'?4:w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
// Dancer on pointe, arms in fifth position
const dancer=h=>`<svg class="dancer" height="${h}" viewBox="0 0 120 200" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g stroke-width="4.500"><path d="M53 55C32 46 34 18 55 9M67 55C88 46 86 18 65 9"/><path d="M59 96L60 176"  stroke-width="6"/><path d="M62 96L88 124L62 141" stroke-width="5.500"/><path d="M60 176v16" stroke-width="4"/></g><g fill="currentColor" stroke="none"><circle cx="60" cy="35" r="8"/><circle cx="60" cy="24.500" r="4.500"/><path d="M58 40h4l1 11 5 2-4 28h-8l-4-28 5-2z"/><path d="M55 79C32 77 10 86 3 95c14 5 100 5 114 0-7-9-29-18-52-16z" opacity=".55"/><path d="M55 79C38 78 24 83 17 89c12 4 74 4 86 0-7-6-21-11-38-10z"/></g><path d="M54 168l12 6M66 168l-12 6" stroke-width="1.800"/></svg>`;
const V={
today(){const t=tight(),u=used();const w=Object.keys(M().plan).map(c=>[c,cat(c)]).filter(x=>x[1].st!=='ok');
 const wait=inc.filter(x=>!isDone(x[0])&&x[3]<=S.day),due=M().dues.filter(x=>!isDone(x[0])&&x[2]&&!x[5].poss&&x[3]<=S.day+(isAuto(x)?-1:3)).sort((a,b)=>a[3]-b[3]);
 const y=today(),due2=wait.reduce((n,x)=>n+x[2],0);
 return `${note()}${S.early?`<div class="card gap"><p class="b">The year starts on 1 January.</p><p class="m">What you enter before that is saved with the date 1 January.</p></div>`:''}${G.gap?`<button class="card gap" data-do="go:check"><span class="b">Bank and app differ by ${e(Math.abs(G.gap))}</span><br><span class="m">${G.gap>0?'Something was spent but not entered.':'The bank has more than expected.'} Tap to sort it out.</span></button>`:''}<div class="card hero">${pink()?dancer(84):''}<p class="b">${t.per<0?'Short before '+dt(t.d):wait.length?'You can spend today, once your money is in':'You can spend today'}</p><p class="num big ${t.per<0?'bad':''}" style="margin:8px 0">${e(t.per<0?t.total:Math.max(0,y.left))}</p>
 ${t.per<0?`<p class="m">${t.what} comes on ${dt(t.d)}. Until then, move a payment or hold back.</p>`:`<div class="sum"><p class="sp"><span>Each day</span><span>${e(y.day)}</span></p>${Math.abs(y.carry)>=.005?`<p class="sp"><span>${y.carry>0?'Left over from earlier days':'Spent ahead on earlier days'}</span><span class="b">${y.carry>0?'+':'−'}${e(Math.abs(y.carry))}</span></p>`:''}${y.now?`<p class="sp"><span>Spent today</span><span>−${e(y.now)}</span></p>`:''}</div>${y.left<0?`<p class="b" style="margin-top:8px">You are ${e(-y.left)} over. ${y.back?`Back in plus on ${dt(y.back)}.`:''}</p>`:''}<p class="m" style="margin-top:8px">${e(t.total)} has to last until ${t.what} on ${dt(t.d)}. Unpaid bills are already taken off.${wait.length?` This counts the ${f(due2)} due today, so confirm it below.`:''}</p>`}
 ${bar(u.p,u.p>=.999?'over':u.p>=.8?'near':'')}<p class="m" style="margin-top:6px">${Math.round(u.p*100)}% of your free money since ${dt(u.since)} is used${u.p>=.8&&u.p<.999?'. Slow down now':''}</p></div>
 ${cheer(t.per<0||y.left<=0||u.p>=.8)}
 ${wait.length?`<div class="card"><h3>Did this arrive?</h3>${wait.map(x=>`<div class="row"><div><p class="b">${x[1]}</p><p class="m">Planned ${e(x[2])}, ${dt(x[3])}</p></div><button class="btn s" data-do="income:${x[0]}">Received</button></div>`).join('')}</div>`:''}
 ${due.length?`<div class="card"><h3>To pay</h3>${due.map(dueRow).join('')}</div>`:''}
 ${w.length?`<div class="card"><h3>Worth a look</h3>${w.map(([c,x])=>`<button class="sec" data-do="sec:${c}"><span class="sp"><span class="b">${c}</span><span class="${x.st==='over'?'bad b':''}">${x.tx}</span></span><span class="m">${f(x.s)} of ${f(x.plan)} spent, day ${S.day} of ${M().days}</span></button>`).join('')}</div>`:''}
 ${tips().map(([c,t])=>`<div class="card"><h3>${c}</h3><p data-raw>${esc(t)}</p></div>`).join('')}${quiet()>=4?`<p class="m" style="padding:0 4px">Nothing entered for ${quiet()} days. If something is missing, the forecast is too low.</p>`:''}
 <button class="card" data-do="go:check"><span class="sp"><span>On the account</span><span class="b">${e(bal())}</span></span><span class="m">${G.checked?'Matches your bank, checked '+dt(rel(G.checked)):R.account+'. Tap to compare with your bank'}</span>${R.card?`<span class="sp" style="margin-top:10px"><span>Used on the credit card</span><span class="b">${e(cardUsed())}</span></span>${R.card.rate&&cardUsed()>0?`<span class="m">Interest, estimate: ${e(cardUsed()*R.card.rate/12)} a month</span>`:''}`:''}</button>${repay().a>=5?`<div class="card"><h3>You could pay ${e(repay().a)} off the card</h3><p class="m">This stayed unspent in ${R.card.spare.join(', ')} in ${MN[repay().mi]}. It leaves enough for your plan until the next income.</p><button class="btn" style="margin-top:12px" data-do="pay:Credit card repayment">Pay off the card</button></div>`:''}`},
month(){const r=Object.keys(M().plan).filter(c=>M().plan[c][1]||spent(c)),q=r.filter(c=>!isGoal(c)),tot=q.reduce((t,c)=>t+spent(c),0),pl=q.reduce((t,c)=>t+M().plan[c][1],0),fc=q.reduce((t,c)=>t+cat(c).fc,0);
 return `<div class="card"><p class="b">Heading for</p><p class="num big" style="font-size:44px;margin:6px 0">${e(fc)}</p><p class="m">${fc>pl?`<span class="bad b">${e(fc-pl)} over</span> the plan of ${e(pl)}`:`${e(pl-fc)} under the plan of ${e(pl)}`}. Spent so far: ${e(tot)}. Bills and loans are not counted here.${q.length<r.length?' Goals are not counted either.':''}</p></div>
 <div class="card"><h3>Sections</h3><p class="m">The dark mark is where today should be.</p>${r.map(c=>{const x=cat(c);return `<button class="sec" data-do="sec:${c}"><span class="sp"><span class="b">${c}</span><span>${f(x.s)} <span class="m">of ${f(x.plan)}</span></span></span>${x.t===GOAL?'':bar(x.plan?x.s/x.plan:1,x.st,x.t===DAILY?S.day/M().days:null)}<span class="m ${x.st==='over'?'bad':''}">${x.tx}</span></button>`}).join('')}</div>`},
sec(){const c=S.arg,x=cat(c),l=S.log.filter(y=>y.c===c).sort((a,b)=>b.d-a.d||b.id-a.id);
 return `<div class="card"><div class="sp"><p class="num" style="font-size:40px;font-weight:700">${e(x.t===GOAL?x.s:x.plan-x.s)}</p><span class="m">${x.t===GOAL?'this month':'left'}</span></div>${x.t===GOAL?'':bar(x.plan?x.s/x.plan:1,x.st,x.t===DAILY?S.day/M().days:null)}<p style="margin-top:10px" class="${x.st==='over'?'bad b':'b'}">${x.tx}</p><p class="m">${x.t===GOAL?`Goal ${f(x.plan)}, can be more or less`:`${f(x.s)} spent of ${f(x.plan)}`}</p>${R.block[c]?'<p class="m" style="margin-top:6px">Your latest buy is spread over the coming days, so one block does not count as overspending.</p>':''}</div>
 ${x.t===DAILY?`<div class="card"><h3>Spent against plan</h3>${line(c,x)}</div>`:''}
 <button class="btn" data-do="cat:${c}">Add to ${c}</button>
 <div class="card"><h3>Entries</h3>${l.length?l.map(y=>`<button class="row" data-do="edit:${y.id}"><div><p ${y.n?'data-raw':''}>${esc(y.n||c)}</p><p class="m">${dt(y.d)}</p></div><span class="b">${e(y.a)}</span></button>`).join(''):'<p class="m">Nothing yet this month.</p>'}</div>`},
bills(){const a=M().dues.slice().sort((x,y)=>x[3]-y[3]),o=a.filter(x=>!isDone(x[0])),p=a.filter(x=>isDone(x[0])),s=o.reduce((t,x)=>t+x[2],0);
 return `<div class="card"><p class="b">Still to pay in ${M().name}</p><p class="num big" style="font-size:44px;margin-top:6px">${e(s)}</p></div><div class="card"><h3>Unpaid</h3>${o.length?o.map(dueRow).join(''):'<p class="m">All paid.</p>'}</div>
 <div class="card"><h3>Paid</h3>${p.length?'':'<p class="m">Nothing paid yet.</p>'}${p.map(x=>{const y=S.log.findLast(z=>z.b===x[0]);return `<button class="row" data-do="edit:${y.id}"><div><p>${esc(x[1])}</p><p class="m">${dt(y.d)}</p></div><span class="m">${e(y.a)}</span></button>`}).join('')}</div>`},
log(){return logView()},
more(){const r=[['log','Entry log','Everything you entered, newest first'],['afford','Can I afford this?','Try a price before you buy'],...(R.debts?[['debt','Debt-free date','See what paying extra changes']]:[]),['report:'+(M().mi-1),'Monthly report',M().mi?MN[M().mi-1]+', and every month before it':'The first one comes on 1 February'],['year','The whole year','Every month against the plan'],['income','Add income','Bonuses and anything irregular'],['big','Plan a bigger purchase','Pick a month, see what it does to the year'],['plan:'+M().mi,'Change the plan','This month or any later one'],['family','Family','Where you both spend the most and least'],['check','Weekly balance check','Compare the app with your bank']];
 return `<div class="card">${r.map(x=>`<button class="row" data-do="go:${x[0]}"><div><p class="b">${x[1]}</p><p class="m">${x[2]}</p></div></button>`).join('')}</div><div class="card"><p class="m">Connected sheet</p><p class="b" data-raw>${esc(R.sheet)}</p></div>${pink()?`<div class="card"><h3>Language</h3><div class="chips" data-raw><button data-do="lang:en" aria-pressed="${S.lang!=='lv'}">English</button><button data-do="lang:lv" aria-pressed="${S.lang==='lv'}">Latviešu</button></div></div>`:''}${navigator.vibrate?`<div class="card"><h3>Vibration</h3><div class="chips">${[[1,'On'],[0,'Off']].map(([v,t])=>`<button data-do="buzz:${v}" aria-pressed="${(L.buzz!==0)===!!v}">${t}</button>`).join('')}</div></div>`:''}${help(1)}<button class="btn q" data-do="lock">Lock the app</button><button class="btn q" data-do="leave">Disconnect this phone</button>`},
leave(){return `<div class="card"><h3>Disconnect this phone?</h3><p>Your budget stays in the sheet. To use the app here again, scan a new code.</p>${Q.length?`<p class="bad b" style="margin-top:8px">${Q.length} changes are not saved yet and will be lost.</p>`:''}</div><button class="btn" data-do="forget">Yes, disconnect</button><button class="btn q" data-do="back">No, go back</button>`},
income(){return `<p class="b" style="padding:2px 4px">Which income is it?</p><div class="tiles">${R.cats.filter(c=>c.t==='Income').map(c=>`<button data-do="extra:${esc(c.n)}"><b>${esc(c.n)}</b></button>`).join('')}</div>`},
add(){return `<p class="b" style="padding:2px 4px">${S.pick!=null?'Which section is right?':S.split?'What was the next part for?':'What was it for?'}</p>${[[0,4,'Used most'],[4,99,'Used less often']].map(([a,z,t])=>`<p class="m" style="padding:0 4px">${t}</p><div class="tiles">${byUse().slice(a,z).map(c=>{const x=cat(c);return `<button data-do="cat:${c}"><b>${c}</b><span class="m ${x.st==='over'?'bad':''}">${x.t===GOAL?'Goal '+f(x.plan):x.plan-x.s<-.004?f(x.s-x.plan)+' over':f(x.plan-x.s)+' left'}</span>${x.t===GOAL?'':bar(x.plan?x.s/x.plan:x.s?1:0,x.st)}</button>`}).join('')}</div>`).join('')}`},
confirm(){const p=S.pad,v=+p.str;return `<div class="card"><h3>Change the plan?</h3><p class="sp"><span>${p.title}</span><span class="b">${e(p.plan)} → ${e(v)}</span></p><p class="sp"><span>For</span><span class="b">${p.all?MN[p.mi]+' to December':'only '+MN[p.mi]}</span></p>${p.all?`<p class="sp"><span>Each month</span><span class="b">${v>p.plan?'+':'−'}${e(Math.abs(v-p.plan))}</span></p>`:''}<p class="m" style="margin-top:8px">This changes the sheet. You can undo it right after.</p></div><button class="btn" data-do="saveplan">Yes, change it</button><button class="btn q" data-do="back">No, go back</button>`},
split(){const l=S.split.lines,t=l.reduce((n,x)=>n+x.a,0),ask=l.some(x=>!x.c);return `${S.split.total?`<div class="card"><p class="b">Check before saving</p><p class="m">Tap a section or an amount to change it.</p></div>`:''}
 <div class="card">${l.map((x,i)=>`<div class="row"><button style="flex:1" data-do="pick:${i}"><span class="b ${x.c?'':'bad'}">${x.c||'Choose a section'}</span>${x.n?`<br><span class="m" data-raw>${esc(x.n)}</span>`:''}</button><button class="b" style="padding:0 0 0 12px" data-do="line:${i}">${e(x.a)}</button></div>`).join('')}<div class="row"><div class="b">Total</div><span class="num" style="font-size:22px;font-weight:700">${e(t)}</span></div>${S.split.total?`<p class="m ${Math.abs(t-S.split.total)<.005?'':'bad'}">${Math.abs(t-S.split.total)<.005?'Matches the receipt total':`The receipt says ${e(S.split.total)}`}</p>`:''}</div>
 <button class="btn q" data-do="next">Add another amount</button><button class="btn" data-do="saveall" ${ask?'disabled':''}>Save ${l.length} ${l.length===1?'amount':'amounts'}</button>`},
pad(){const p=S.pad,v=+p.str||0;let hint='',ok=v>0;
 if(p.kind==='add'||p.kind==='edit'&&M().plan[p.c]&&!p.b){const was=p.kind==='edit'?S.log.find(x=>x.id===p.id)?.a||0:0,x=cat(p.c,v-was);hint=`<p class="${x.st==='over'?'bad b':'b'}">${x.tx}</p><p class="m">${f(x.s)} of ${f(x.plan)} in ${p.c}</p>`}
 if(p.kind==='line'&&S.split.lines[p.i].c){const c=S.split.lines[p.i].c,x=cat(c,v);hint=`<p class="b">${x.tx}</p><p class="m">${f(x.s)} of ${f(x.plan)} in ${c}</p>`}else if(p.kind==='line')hint='<p class="m">No section chosen yet</p>';
 if(p.kind==='income'&&p.plan==null)hint='<p class="m">Income</p>';else if(p.kind==='pay'||p.kind==='income'){const df=v-p.plan;hint=`<p class="b">${Math.abs(df)<.005?'As planned':e(Math.abs(df))+(df>0?' more':' less')+' than planned'}</p><p class="m">Planned ${e(p.plan)}. Type to change it.</p>`}
 if(p.kind==='afford')hint=afford(v);
 if(p.kind==='plan'){const df=v-p.plan;hint=`<p class="sp"><span>Now</span><span>${e(p.plan)}</span></p><p class="sp b"><span>New</span><span>${e(v)}</span></p><p class="m" style="margin-top:6px">${Math.abs(df)<.005?'No change yet':p.all?`${e(Math.abs(df)*(12-p.mi))} ${df>0?'less':'more'} left by the end of the year`:`${e(Math.abs(df))} ${df>0?'less':'more'} left at the end of ${MN[p.mi]}`}</p>`;ok=Math.abs(df)>.004}
 if(p.kind==='big'){const a=[];for(let i=p.mi;i<12;i++)a.push([i,endOf(i)-v]);const low=a.reduce((x,y)=>y[1]<x[1]?y:x);hint=`<p class="sp"><span>End of ${MN[p.mi]}</span><span class="b">${e(a[0][1])}</span></p>${p.mi<11?`<p class="sp"><span>End of December</span><span class="b">${e(a.at(-1)[1])}</span></p>`:''}<p class="m ${low[1]<0?'bad b':''}" style="margin-top:6px">${low[1]<0?`${MN[low[0]]} would end at ${e(low[1])}`:v?'Every month still ends in plus':'Type the price to see what it changes'}</p>`}
 const lab={add:S.split?'Add to receipt':'Save',line:'Change amount',edit:'Save change',pay:'Paid',income:'Received',plan:'Check and save',big:'Plan it for '+MN[p.mi]}[p.kind];
 if(p.kind==='pay'&&!p.edit)return `<p class="num amt">${f(v)} €</p><p class="m" style="text-align:center">${Math.abs(v-p.plan)<.005?'As planned':`Planned ${e(p.plan)}`}</p>${p.opened?`<div class="card"><h3>Did the payment go through?</h3><p class="m">The app cannot see your bank, so tell it here.</p></div><button class="btn" data-do="save">Yes, paid ${e(v)}</button><button class="btn q" data-do="back">Not yet</button><button class="btn q" data-do="change">Change the amount</button>`:`${payCard(p)}<button class="btn q" data-do="change">Change the amount</button><button class="btn q" data-do="save">Already paid, mark it</button>`}`;
 return `<p class="num amt">${S.lang==='lv'?(p.str||'0').replace('.',','):p.str||'0'} €</p><div class="card" style="text-align:center;padding:12px">${hint}</div>
 ${p.kind==='add'?`<div class="chips">${S.split?'':`<button data-do="when:0" aria-pressed="${p.d===S.day}">Today</button><button data-do="when:1" aria-pressed="${p.d===S.day-1}" ${M().mi+S.day<2?'disabled':''}>Yesterday</button><input class="field" type="date" id="date" style="flex:1;width:120px" aria-label="Date" min="${R.year}-01-01" max="${iso(S.day)}" value="${iso(p.d)}">`}<input class="field" id="note" maxlength="120" style="width:100%" placeholder="Note" aria-label="Note" value="${esc(p.n)}"></div>`:''}
 ${p.kind==='plan'&&p.mi<11?`<div class="chips"><button data-do="scope:0" aria-pressed="${!p.all}">Only ${MN[p.mi]}</button><button data-do="scope:1" aria-pressed="${!!p.all}">${MN[p.mi]} to December</button></div>`:''}${p.kind==='big'?`<input class="field" id="note" maxlength="60" placeholder="What is it?" aria-label="What is it?" value="${esc(p.n)}"><div class="step"><button data-do="bigm:-1" ${p.mi<=M().mi?'disabled':''} aria-label="Earlier month">${ic('back')}</button><span class="b">${MN[p.mi]} ${R.year}</span><button data-do="bigm:1" ${p.mi>10?'disabled':''} aria-label="Later month">${ic('fwd')}</button></div>`:''}
 <div class="pad">${['1','2','3','4','5','6','7','8','9','.','0','del'].map(k=>`<button data-do="key:${k}" aria-label="${k==='del'?'Delete':k==='.'?'Decimal point':k}">${k==='del'?'⌫':k==='.'&&S.lang==='lv'?',':k}</button>`).join('')}</div>
 ${lab&&R.card&&(p.kind==='add'&&!S.split||p.kind==='pay'&&!/^credit card/i.test(p.c))?`<div class="chips"><button data-do="card:0" aria-pressed="${!p.w}">Main account</button><button data-do="card:1" aria-pressed="${!!p.w}">Credit card</button></div>`:''}${lab?`<button class="btn" data-do="save" ${ok?'':'disabled'}>${lab}</button>`:''}${p.kind==='add'&&!S.split?`<button class="btn q" data-do="more" ${ok?'':'disabled'}>Split: add another amount</button>`:''}${p.kind==='line'?'<button class="btn q" data-do="unline">Remove from receipt</button>':''}${p.kind==='edit'?`<button class="btn ${p.sure?'':'q'}" data-do="drop">${p.sure?'Tap again to delete':'Delete this entry'}</button>`:''}`},
debt(){const a=debt(0),b=debt(S.extra),q=[['Credit line',R.debts.line],...R.debts.loans],mx=Math.max(...q.map(x=>x[1].left),1);return `<div class="card"><p class="b">Bank debt gone in</p><p class="num big" style="font-size:44px;margin:6px 0" id="dOut">${b.end}</p><p class="m" id="dTx">${debtTx(a,b)}</p></div><div class="card"><label class="b" for="extra">Extra every month: <span id="xv">${S.extra} €</span></label><input type="range" id="extra" min="0" max="500" step="10" value="${S.extra}"><p class="m">Order: credit line${R.debts.loans.map(x=>', then '+x[0]).join('')}. Each finished loan's payment moves to the next. Assumes the credit line is renewed.</p></div>${bosses()||`<div class="card"><h3>Left now</h3>${q.map(x=>`<div class="sec"><div class="sp"><span>${x[0]}</span><span class="b">${e(x[1].left)}</span></div>${bar(x[1].left/mx)}</div>`).join('')}</div>`}`},
report(){const mi=+S.arg;if(mi<0)return '<div class="card"><p class="b">No finished month yet</p><p class="m">The January report comes on 1 February.</p></div>';
 const {pl,ac}=monthOf(mi),r=Object.keys(pl).map(c=>[c,ac[c]-pl[c]]).filter(x=>Math.abs(x[1])>.004).sort((a,b)=>b[1]-a[1]),d=sum(ac)-sum(pl),mx=Math.max(1,...r.map(x=>Math.abs(x[1])))*1.05,same=Object.keys(pl).filter(c=>pl[c]&&Math.abs(ac[c]-pl[c])<.005),top=r[0];
 return `<div class="step"><button data-do="rep:${mi-1}" ${mi<1?'disabled':''} aria-label="Earlier month">${ic('back')}</button><button class="b" data-do="go:year">${MN[mi]} ${R.year}</button><button data-do="rep:${mi+1}" ${mi+1>=M().mi?'disabled':''} aria-label="Later month">${ic('fwd')}</button></div>
 <div class="card"><p class="b">${MN[mi]} ended</p><p class="num big ${d>0?'bad':''}" style="font-size:44px;margin:6px 0">${e(Math.abs(d))} ${d>0?'over':'under'}</p><p class="m">Spent ${e(sum(ac))}, planned ${e(sum(pl))}. Bills and loans are not counted here.</p></div>
 ${pink()?'':`<div class="card boss-row">${skull(40)}<p>${d>0?`<b>Wipe.</b> ${MN[mi]} won this one. Run back from the graveyard and try again.`:`<b>Victory.</b> ${MN[mi]} is defeated.${d<-.004?` Loot: ${e(-d)}.`:''}`}</p></div>`}<div class="card"><div class="sp"><h3>Under plan</h3><h3>Over plan</h3></div>${r.map(([c,y])=>`<div class="sec"><div class="sp"><span class="b">${c}</span><span class="${y>0?'bad b':'m'}">${f(Math.abs(y))} ${y>0?'over':'under'}</span></div><div class="dv"><i class="${y>0?'r':'l'}" style="width:${Math.abs(y)/mx*100}%"></i></div></div>`).join('')}${r.length?'':'<p class="b">Everything went as planned.</p>'}${same.length?`<p class="m" style="margin-top:10px">As planned: ${same.join(', ')}</p>`:''}</div>
 ${top&&top[1]>0?`<div class="card"><h3>Watch next</h3><p>${top[0]} went over the most. Staying on plan there would have ${top[1]>=d&&d>0?'kept the whole month within plan':'saved '+e(top[1])}.</p></div>`:''}`},
year(){const A=MN.map((n,i)=>({n,i,...monthOf(i)})),mx=Math.max(...A.map(x=>Math.max(sum(x.pl),x.ac?sum(x.ac):0))),done=A.filter(x=>x.i<M().mi),d=done.reduce((t,x)=>t+sum(x.ac)-sum(x.pl),0);
 return `<div class="card"><p class="b">${done.length?`After ${done.length} ${done.length===1?'month':'months'}`:'The year has just started'}</p><p class="num big ${d>0?'bad':''}" style="font-size:44px;margin:6px 0">${done.length?e(Math.abs(d))+(d>0?' over':' under'):e(A.reduce((t,x)=>t+sum(x.pl),0))}</p><p class="m">${done.length?'Everyday spending against the plan, without bills and loans.':'Planned everyday spending for the year, without bills and loans.'}</p></div>
 <div class="card"><p class="b">Left at the end of December</p><p class="num ${endOf(11)<0?'bad':''}" style="font-size:30px;font-weight:700;margin:6px 0">${e(endOf(11))}</p><p class="m">This month's forecast, then your plan. Bills, loans and planned purchases are counted.</p></div><button class="btn q" data-do="go:big">Plan a bigger purchase</button>
 <div class="card"><h3>Month by month</h3><p class="m">The dark mark is the plan. Tap a finished month for its report, or a coming one to change it.</p>${A.map(x=>{const a=x.ac?sum(x.ac):0,q=sum(x.pl),now=x.i===M().mi,past=x.i<M().mi;return `<button class="sec" data-do="${past?'go:report:'+x.i:now?'go:month':'go:plan:'+x.i}"><span class="sp"><span class="b">${x.n}</span><span class="${past&&a>q?'bad b':past?'':'m'}">${past?f(Math.abs(a-q))+(a>q?' over':' under'):now?f(a)+' so far':'Plan '+f(q)}</span></span>${bar(a/mx,past&&a>q?'over':'',q/mx)}${big(x.i).map(y=>`<span class="m" data-raw style="display:block;margin-top:6px">${esc(y.n)}, ${e(y.a)}</span>`).join('')}</button>`}).join('')}</div>`},
plan(){const mi=+S.arg,row=(c,v,k)=>`<button class="row" data-do="setplan:${k}"><div><p class="b">${c}</p></div><span>${e(v)}</span></button>`,pl=planOf(mi),bg=big(mi);
 return `<div class="step"><button data-do="mon:${mi-1}" ${mi<=M().mi?'disabled':''} aria-label="Earlier month">${ic('back')}</button><button class="b" data-do="go:year">${MN[mi]} ${R.year}</button><button data-do="mon:${mi+1}" ${mi>10?'disabled':''} aria-label="Later month">${ic('fwd')}</button></div>
 <div class="card"><p class="sp"><span>Left at the end of ${MN[mi]}</span><span class="b ${endOf(mi)<0?'bad':''}">${e(endOf(mi))}</span></p><p class="m" style="margin-top:6px">Tap an amount to change it. The plan you started the year with stays as it was, so you can always compare.</p></div>
 ${bg.length?`<div class="card"><h3>Bigger purchases</h3>${bg.map(x=>`<div class="row"><div><p class="b" data-raw>${esc(x.n)}</p><p class="m">${e(x.a)}, under Optional</p></div><button class="btn s q" data-do="unbig:${R.extras.indexOf(x)}">Remove</button></div>`).join('')}</div>`:''}<button class="btn q" data-do="go:big">Plan a bigger purchase</button>
 <div class="card"><h3>Everyday spending</h3>${Object.keys(pl).map(c=>row(c,pl[c],c)).join('')}<div class="row"><div class="b">Total</div><span class="b">${e(sum(pl))}</span></div></div><div class="card"><h3>Bills</h3>${billsOf(mi).filter(x=>x[5].type!=='Loan'||!R.loansFixed).map(x=>row(x[1],x[2],'='+x[0])).join('')}${R.loansFixed?'<p class="m" style="margin-top:8px">Loan payments follow their contracts, so they are not changed here.</p>':''}</div>`},
family(){const yr=S.arg!=='month',{r,who}=family(yr),all=who.reduce((t,w)=>t+w.a,0),lo=r.at(-1),chips=`<div class="chips"><button data-do="fam:month" aria-pressed="${!yr}">${M().name} so far</button><button data-do="fam:year" aria-pressed="${yr}">This year</button></div>`;
 if(!r.length)return chips+'<div class="card"><p class="b">No spending yet.</p></div>';const mx=r[0][1];
 return `${chips}<div class="card"><p class="b">You two spent</p><p class="num big" style="font-size:44px;margin:6px 0">${e(all)}</p><div class="duo">${who.map(w=>`<i class="${w.look}" style="flex:${w.a||.0001}"></i>`).join('')}</div><p class="sp" style="margin-top:8px">${who.map(w=>`<span><i class="dot ${w.look}"></i>${esc(w.name)} ${e(w.a)}</span>`).join('')}</p></div>
 <div class="card"><p class="sp"><span>Most on</span><span class="b">${r[0][0]}, ${e(mx)}</span></p><p class="sp" style="margin-top:6px"><span>Least on</span><span class="b">${lo[0]}, ${e(lo[1])}</span></p></div>
 <div class="card"><h3>Together, by section</h3>${r.map(([c,a])=>`<div class="sec"><div class="sp"><span class="b">${c}</span><span>${f(a)} <span class="m">${Math.round(a/all*100)}%</span></span></div>${bar(a/mx)}</div>`).join('')}<p class="m" style="margin-top:10px">Everyday spending without bills and loans. Money you give each other is not counted.</p></div>`},
check(){return `<div class="card"><p>The app expects <b>${e(bal())}</b> across your accounts.</p><p class="m" style="margin-top:4px">Type what the bank shows, once a week.</p></div><div class="card">${R.accounts.map((n,i)=>`<label class="b" for="acc${i}">${n}</label><input class="field" style="margin:6px 0 14px" id="acc${i}" inputmode="decimal" placeholder="0.00" value="${esc(S.acc[i])}">`).join('')}<div id="diff">${diff()}</div></div>`}
};
const near=x=>{const n=x[3]-S.day;return n<0?['late',-n===1?'1 day late':-n+' days late']:n===0?['now','Today']:n<=3?['soon',n===1?'Tomorrow':'In '+n+' days']:['far','In '+n+' days']};
const dueRow=x=>{if(isAuto(x)){const late=x[3]<S.day;return `<div class="due ${late?'now':'far'}"><div><p class="b">${esc(x[1])}</p><p>${e(x[2])}, ${dt(x[3])}</p></div><div class="end"><span class="pill">${late?'Did it go out?':'Automatic'}</span>${late?`<button class="btn s" data-do="auto:${esc(x[0])}">Yes</button>`:''}</div></div>`}const [k,w]=x[5].poss?['far','If possible']:near(x);return `<div class="due ${k}"><div><p class="b" ${x[5].big?'data-raw':''}>${esc(x[1])}</p><p>${x[2]?e(x[2])+', ':''}${dt(x[3])}</p></div><div class="end"><span class="pill">${w}</span><button class="btn s ${k==='far'?'q':''}" data-do="pay:${esc(x[0])}">Pay</button></div></div>`};
function payCard(p){const b=billOf(p.id);
 if(b&&oddBill(b,p.plan))return `<div class="card gap"><h3>This bill is much higher</h3><p>${esc(b.n)} asks for ${e(b.a)}, the plan says ${e(p.plan)}. Open the bill in your email and check it before you pay.</p></div>`;
 if(b)return `<div class="card"><h3>Newest bill from ${esc(b.n)}</h3><p>${e(b.a)}, due ${dt(rel(b.due))}</p><p class="m" data-raw>${esc(b.from)}</p></div><a class="btn" data-do="opened" href="${esc(b.u)}" target="_blank" rel="noopener noreferrer">Open the payment page</a>`;
 if(R.bills&&R.emailed?.includes(p.id))return `<div class="card"><h3>No bill for ${M().name} yet</h3><p class="m">The payment link shows here once the bill is in your email.</p></div>`;
 return R.bank?`<a class="btn" data-do="opened" href="intent://${R.bankLink||''}#Intent;scheme=https;package=${R.bank};S.browser_fallback_url=${encodeURIComponent('https://play.google.com/store/apps/details?id='+R.bank)};end">Open the ${esc(R.bankName)} app</a>`:'<div class="card"><h3>How you pay</h3><p class="m">Pay it in your bank, then mark it here.</p></div>'}
function diff(){const v=S.acc.map(x=>parseFloat(x.replace(',','.'))||0);if(!S.acc.some(Boolean))return '<p class="m">The difference shows here.</p>';const d=bal()-v[0]-v[1];return Math.abs(d)<.01?'<p class="b">It matches. Nothing is missing.</p><button class="btn" style="margin-top:12px" data-do="keep:0">Done</button>':`<p class="b">${d>0?`${e(d)} was spent but not entered.`:`${e(-d)} more in the bank than expected.`}</p>${d>0?`<button class="btn" style="margin-top:12px" data-do="miss:${d.toFixed(2)}">Add the missing amount</button>`:'<p class="m">An income or a wrong entry is the usual reason.</p>'}<button class="btn q" style="margin-top:10px" data-do="keep:${d.toFixed(2)}">Remind me on Today</button>`}
function afford(v){if(!v)return '<p class="b">Type the price</p><p class="m">You see at once what it does to your days.</p>';const t=tight(v),n=need();if(t.per>=n)return `<p class="b">Yes, it fits</p><p class="m">You keep ${e(t.per)} a day until ${dt(t.d)}. Your plan needs about ${f(n)}.</p>`;
 let when=null;for(const k of flows().filter(x=>x.i).map(x=>x.d).sort((a,b)=>a-b)){const z=tight(v,k);if(z&&z.per>=n){when=[k,z];break}}
 return `<p class="b ${t.per<0?'bad':''}">${t.per<0?'Not now':'Only if you cut back'}</p><p class="m">${t.per<0?`You would be ${e(-t.total)} short before ${dt(t.d)}.`:`It leaves ${e(t.per)} a day until ${dt(t.d)}. Your plan needs about ${f(n)}.`} ${when?`It fits from ${dt(when[0])}.`:'It does not fit before the next salary either.'}</p>`}
function debt(x){const D=[R.debts.line,...R.debts.loans.map(y=>y[1])].map((y,i)=>({l:y.left,r:i?y.rate:0,p:y.pay})),st=M().mi;let int=0,i=0;for(;i<240&&D.some(y=>y.l>.01);i++){let pool=x+R.debts.spare;for(const y of R.debts.later)if(y.pay&&y!==R.debts.later[0]&&i>=Math.ceil(y.left/y.pay))pool+=y.pay;for(const y of D){const k=y.l*y.r/12;int+=k;y.l+=k;const q=Math.min(y.l,y.p);y.l-=q;pool+=y.p-q}for(const y of D){const q=Math.min(y.l,pool);y.l-=q;pool-=q}}
 return{end:i>=240?'over 20 years':MN[(st+Math.max(i,1)-1)%12]+' '+(R.year+Math.floor((st+Math.max(i,1)-1)/12)),i,int}}
const debtTx=(a,b)=>S.extra?`${a.i-b.i} ${a.i-b.i===1?'month':'months'} sooner than ${a.end}, and about ${Math.round(a.int-b.int)} € less interest.`:'With your plan and no extra payments. Slide to see what more would do.';
function line(c,x){const W=320,H=150,L=M().days,mx=Math.max(x.plan,x.fc)*1.12,X=d=>d/L*W,Y=v=>H-v/mx*H;let s=0,p='M0 '+H;for(let d=1;d<=S.day;d++){const a=S.log.filter(y=>y.c===c&&y.d===d).reduce((t,y)=>t+y.a,0);p+=`H${X(d-1).toFixed(1)}`;s+=a;p+=`V${Y(s).toFixed(1)}`}p+=`H${X(S.day)}`;
 return `<svg viewBox="0 -14 ${W} ${H+36}" width="100%" role="img" aria-label="${c}: ${f(x.s)} spent, plan ${f(x.plan)}, heading for ${f(x.fc)}"><path d="M0 ${H}H${W}" stroke="var(--line)"/><path d="M0 ${H}L${W} ${Y(x.plan)}" stroke="var(--mute)" fill="none"/><path d="${p}" fill="none" stroke="var(--brand)" stroke-width="3"/><path d="M${X(S.day)} ${Y(s)}L${W} ${Y(x.fc)}" fill="none" stroke="${x.st==='ok'?'var(--brand)':'var(--near)'}" stroke-width="3" stroke-dasharray="5 6"/><g font-size="13" fill="var(--ink)" stroke="var(--panel)" stroke-width="5" stroke-linejoin="round" paint-order="stroke"><text x="${W}" y="${Y(x.plan)+(x.fc>x.plan?18:-7)}" text-anchor="end">Plan ${f(x.plan)}</text>${Math.abs(x.fc-x.plan)/mx>.06?`<text x="${W}" y="${Y(x.fc)+(x.fc>x.plan?-7:20)}" text-anchor="end">Forecast ${f(x.fc)}</text>`:''}<text x="0" y="${H+17}" fill="var(--mute)">1</text><text x="${X(S.day)}" y="${H+17}" text-anchor="middle" fill="var(--mute)">Today</text><text x="${W}" y="${H+17}" text-anchor="end" fill="var(--mute)">${L}</text></g></svg>`}
const T={today:()=>dt(S.day),month:()=>M().name,bills:()=>R.debts?'Bills and loans':'Bills',more:()=>'More',sec:()=>S.arg,add:()=>S.split?'Split receipt':'Add spending',split:()=>'Split receipt',log:()=>'Entry log',debt:()=>'Debt-free date',report:()=>'Monthly report',year:()=>''+R.year,plan:()=>'Change the plan',family:()=>'Family',confirm:()=>'Check the change',check:()=>'Balance check',income:()=>'Add income',leave:()=>'Disconnect this phone',pad:()=>S.pad.title};
const root=['today','month','bills','more'];
const help=row=>{const u=pink()?S.lang==='lv'?'help-lv.pdf':'help-ballet.pdf':'help.pdf';return row?`<a class="card help" href="${u}" target="_blank" rel="noopener"><span class="b">Help</span><br><span class="m">How to use the app and the sheet</span></a>`:`<a class="help" href="${u}" target="_blank" rel="noopener">Help</a>`};
const lockView=()=>{const j=invite(),n=j?.n||L?.n,msg=S.msg?`<p class="b" role="alert">${S.msg}</p>`:'';if(S.wait)return `<div class="lock">${pink()?dancer(190):''}<h2>Budget</h2><p>Reading your budget</p></div>`;
 if(j)return `<div class="lock">${pink()?dancer(190):''}<h2 data-raw>${esc(n)}</h2><p>This phone will open the budget only with your fingerprint or screen lock.</p><button class="btn" data-do="connect">Set up the fingerprint</button>${msg}</div>`;
 if(!L)return `<div class="lock"><h2>Connect this phone</h2><p>In the spreadsheet, open the menu Budget app, choose your name and scan the code with this phone.</p>${msg}${help()}</div>`;
 return `<div class="lock">${pink()?dancer(190):''}<h2>Budget</h2><button class="fp" data-do="unlock" aria-label="Unlock with fingerprint">${ic('finger',72,1.4)}</button><p>Tap to unlock with your fingerprint</p>${msg}${help()}</div>`};
function draw(top){document.documentElement.classList.toggle('pink',pink());S.lang=L?.lang;let h;if(S.locked||S.wait||!R)h=lockView();
 else{const sc=P.querySelector('main')?.scrollTop||0;const at={log:'more',sec:'month',debt:'more',report:'more',year:'more',plan:'more',family:'more',check:'more',income:'more',leave:'more'}[S.tab]||S.tab;
 h=`<header>${root.includes(S.tab)?'':`<button data-do="back" aria-label="Back">${ic('back')}</button>`}<h2>${esc(T[S.tab]())}</h2><span id="net" role="status">${net}</span>${pink()?ic('bow',30,1.6):''}</header><main>${V[S.tab]()}</main><nav aria-label="Main">${['today','month','add','bills','more'].map(k=>k==='add'?`<button class="add" data-do="go:add" aria-label="Add spending">${ic('plus',30,2.4)}</button>`:`<button data-do="go:${k}" ${at===k?'aria-current="page"':''}>${ic(k)}${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</nav><div id="toast" role="status" hidden></div>`;
 if(!R.debts)h=h.replace(/ills(,| and) loans( and planned| are|\.|)/g,(m,a,b)=>'ills'+b);
 P.innerHTML=h;if(!top)P.querySelector('main').scrollTop=sc}
 if(S.locked||S.wait||!R)P.innerHTML=h;
 localise();if(!S.locked&&R){if(top)moveIn();pop(1)}trail()}
let TO=null;
function toast(t,plain){TO={t,plain,end:Date.now()+6000};pop()}
function pop(again){const x=P.querySelector('#toast');clearTimeout(timer);if(!x||!TO||Date.now()>TO.end)return;x.innerHTML=`<span></span>${TO.plain?'':'<button data-do="undo">Undo</button>'}`;x.firstChild.textContent=TO.t;localise(x);x.firstChild.textContent=x.firstChild.textContent.replace(/ €/g,'\u00a0€');if(again)x.style.animation='none';x.hidden=false;timer=setTimeout(()=>{x.hidden=true;TO=null},TO.end-Date.now())}
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
let depth=0,shown=0;
// Motion: screens slide in the direction you move, the main number counts, pressed buttons give a little
function moveIn(){if(calm())return;const m=P.querySelector('main');if(!m)return;const d=hist.length-depth;depth=hist.length;
 m.animate([{opacity:0,transform:d>0?'translateX(36px)':d<0?'translateX(-36px)':'translateY(10px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});
 m.querySelectorAll('.bar i,.dv i').forEach((x,i)=>x.animate([{width:0},{width:x.style.width}],{duration:520,delay:Math.min(i*35,300),fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'}));
 const b=S.tab==='today'&&m.querySelector('.big');if(b){const to=parseFloat(S.lang==='lv'?b.textContent.replace(/\s/g,'').replace(',','.'):b.textContent.replace(/,/g,'')),from=shown,t0=performance.now();shown=to;const step=t=>{const k=Math.min(1,(t-t0)/600);if(!b.isConnected)return;b.textContent=e(from+(to-from)*(1-(1-k)**3));if(k<1)requestAnimationFrame(step)};if(from!==to)requestAnimationFrame(step)}}
const press=s=>{if(calm())return;const b=[...P.querySelectorAll('[data-do]')].find(x=>x.dataset.do===s);b?.animate([{transform:'scale(.92)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'});if(s.startsWith('key:'))P.querySelector('.amt')?.animate([{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:160})};
const hist=[];const go=(t,a=null)=>{TO=null;hist.push([S.tab,S.arg,S.pad]);S.tab=t;S.arg=a;draw(1)};
const openPad=p=>{S.pad={str:'',fresh:1,n:'',d:S.day,...p};go('pad')};
const toSplit=()=>{hist.length=0;S.tab='split';S.pad=null;draw(1)};
// ---- Lock and storage. The key to the sheet is kept encrypted; the fingerprint gives what opens it
const box=JSON.parse(localStorage.getItem('budget')||'null'),keep=()=>localStorage.setItem('budget',JSON.stringify(L));
let L=box,K=null,AES=null,Q=[],busy=0,net='',hid=0;
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),un64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt());
const seal=async o=>{const iv=crypto.getRandomValues(new Uint8Array(12)),d=await crypto.subtle.encrypt({name:'AES-GCM',iv},AES,new TextEncoder().encode(JSON.stringify(o)));return b64(iv)+'.'+b64(d)};
const open=async t=>{const [i,d]=t.split('.');return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(i)},AES,un64(d))))};
const db=(k,v)=>new Promise((ok,no)=>{const r=indexedDB.open('budget',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>no(r.error);r.onsuccess=()=>{const s=r.result.transaction('k',v===undefined?'readonly':'readwrite').objectStore('k'),q=v===undefined?s.get(k):s.put(v,k);q.onsuccess=()=>{ok(q.result);r.result.close()};q.onerror=()=>no(q.error)}});
async function touch(cred,salt,signal){return navigator.credentials.get({signal,publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:un64(cred),transports:['internal']}],userVerification:'required',extensions:{prf:{eval:{first:un64(salt)}}}}})}
const fromPrf=async g=>{const s=g.getClientExtensionResults().prf?.results?.first;if(!s)return null;const h=await crypto.subtle.importKey('raw',s,'HKDF',false,['deriveKey']);return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:new TextEncoder().encode('budget app')},h,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
function invite(){try{const j=JSON.parse(new TextDecoder().decode(un64(location.hash.slice(1).replace(/-/g,'+').replace(/_/g,'/'))));return /^https:\/\/script\.google\.com\//.test(j.u)&&j.k?j:null}catch{return null}}
async function connect(){const j=invite();if(!j)return;S.msg='';try{
 const salt=b64(crypto.getRandomValues(new Uint8Array(32))),c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Budget'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'Budget '+j.n,displayName:'Budget '+j.n},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},extensions:{prf:{}}}});
 const cred=b64(c.rawId),g=await touch(cred,salt);AES=await fromPrf(g);const strong=!!AES;
 if(!AES){AES=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await db('aes',AES)}
 K={u:j.u,k:j.k};L={n:j.n,l:j.l,cred,salt,strong,lang:'en',key:await seal(K)};keep();history.replaceState(null,'',location.pathname);await enter()}
 catch(x){S.msg=x.name==='NotAllowedError'?'The fingerprint was not confirmed. Try again.':'This phone could not set up the fingerprint lock. Open the page in Chrome and check that a screen lock is on.';draw(1)}}
let ask=null,asked=0,waits=0;
// quiet: the app asked by itself, so a cancelled or blocked prompt leaves the button and no error
async function unlock(quiet){if(K)return;ask?.abort();const c=ask=new AbortController();S.msg='';try{const g=await touch(L.cred,L.salt,c.signal);if(ask!==c)return;ask=null;AES=L.strong?await fromPrf(g):await db('aes');K=await open(L.key);const b=P.querySelector('.fp');if(b&&!calm()){b.classList.add('ok');await new Promise(r=>setTimeout(r,400))}await enter()}
 catch(x){if(ask&&ask!==c||c.signal.aborted)return;ask=null;S.msg=x.name==='NotAllowedError'?'The fingerprint was not confirmed. Try again.':'The app could not be opened. Connect this phone again from the sheet.';if(quiet===true&&x.name==='NotAllowedError')S.msg='';draw(1)}}
// Ask for the fingerprint without a tap when the app opens or comes back. The phone allows it only once the page has focus
function auto(){if(!L||K||ask||!S.locked||document.hidden||invite())return;if(document.hasFocus())unlock(true);else if(!waits){waits=1;addEventListener('focus',()=>{waits=0;auto()},{once:true})}}
async function enter(){Q=L.q?await open(L.q):[];if(L.c){if(L.g)G=await open(L.g);R=await open(L.c);replay();build();S.locked=0}else S.wait=1;draw(1);await sync()}
function lock(){K=AES=R=null;S.locked=1;S.pad=S.split=null;S.tab='today';hist.length=0;draw(1)}
const store=async()=>{if(!AES)return;L.c=await seal({...R,log:R.base,extras:R.baseX,plan:R.baseP,base:undefined,baseX:undefined,baseP:undefined});L.q=Q.length?await seal(Q):null;keep()};
// ---- Changes are shown at once and sent in the background. Without a connection they wait
const uid=()=>b64(crypto.getRandomValues(new Uint8Array(6))).replace(/[+/=]/g,'x');
function applyOp(o){if(o.op==='add')R.log.push(...o.rows.map(x=>({...x})));
 if(o.op==='edit'||o.op==='del'){const i=R.log.findIndex(x=>o.was.k?x.k===o.was.k:x.r===o.was.r);if(i>=0){if(o.op==='del')R.log.splice(i,1);else R.log[i].a=o.a}}
 if(o.op==='plan')for(const x of o.rows){R.extras.push({...x});if(R.plan[x.c])R.plan[x.c][x.m-1]+=x.a}
 if(o.op==='unplan')for(const x of o.rows){const i=R.extras.findLastIndex(y=>y.m===x.m&&y.c===x.c&&Math.abs(y.a-x.a)<.005&&y.n===x.n);if(i>=0)R.extras.splice(i,1);if(R.plan[x.c])R.plan[x.c][x.m-1]-=x.a}}
function replay(){R.base??=R.log;R.baseX??=R.extras;R.baseP??=R.plan;R.log=structuredClone(R.base);R.extras=structuredClone(R.baseX);R.plan=structuredClone(R.baseP);Q.forEach(applyOp)}
function change(o,back){o.id=uid();Q.push(o);undo=back||null;applyOp(o);build();store();sync()}
const show=()=>{const x=P.querySelector('#net');if(x){x.textContent=net;localise(x)}};
let again=0;
async function sync(){if(!K||busy){again=1;return}busy=1;again=0;const sent=Q.slice(),mine=K;net=sent.length?'Saving':'';show();
 try{const r=await fetch(K.u,{method:'POST',body:JSON.stringify({k:K.k,ops:sent}),redirect:'follow',signal:AbortSignal.timeout(45000)}),j=await r.json();if(K!==mine)return;
  if(j.error==='key'){S.msg='This phone is no longer connected. Scan a new code from the sheet.';lock();return}if(j.error)throw Error(j.message);
  Q=Q.filter(o=>!sent.includes(o));R=j;replay();build();await store();const first=S.wait||S.locked;S.wait=0;S.locked=0;net=Q.length?'Saving':'';S.net='';if(!S.pad&&!['pad','check'].includes(S.tab)||first)draw(first);show();
  if(j.failed?.length)toast('One change was not saved, because the sheet was changed meanwhile',1)}
 catch(x){if(K===mine){net=Q.length?Q.length+' waiting':'Offline';if(S.wait){S.msg='The sheet did not answer. Check your connection and try again.';S.wait=0;lock()}show()}}
 finally{busy=0;if(again&&K)sync()}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){hid=Date.now();asked=!!ask}else if(K){if(Date.now()-hid>12e4){lock();auto()}else sync()}
 // The prompt itself can hide the page for a moment. Asking again then would never end
 else if(!asked||Date.now()-hid>3e4)auto()});
addEventListener('online',()=>sync());
addEventListener('hashchange',()=>{if(invite()){ask?.abort();ask=K=AES=R=null;S.locked=1;draw(1)}});
const saved=()=>{store()};
const A={
rep(i){S.arg=+i;draw(1)},mlog(i){S.arg=+i;draw(1)},mon(i){S.arg=+i;draw(1)},fam(k){S.arg=k;draw()},scope(n){S.pad.all=+n;draw()},bigm(n){S.pad.mi+=+n;draw()},
connect,unlock,lock,lang(k){L.lang=S.lang=k;keep();draw()},buzz(v){L.buzz=+v;keep();tick();draw()},cheer(){L.cheer.off=1;keep();draw()},note(){L.note.off=1;keep();draw()},reload(){sync()},
leave(){go('leave')},forget(){localStorage.removeItem('budget');L=null;lock()},
setplan(k){const mi=+S.arg,due=k[0]==='='?billsOf(mi).find(x=>x[0]===k.slice(1)):null,v=due?due[2]:planOf(mi)[k],c=due?due[1]:k;openPad({kind:'plan',key:c,mi,plan:v,str:v.toFixed(2),title:c})},
saveplan(){const p=S.pad,v=+p.str,df=Math.round((v-p.plan)*100)/100,rows=[];for(let i=p.mi;i<=(p.all?11:p.mi);i++)rows.push({m:i+1,c:p.key,a:df,n:'Changed in the app'});change({op:'plan',rows},{op:'unplan',rows});hist.length=0;S.tab='plan';S.arg=p.mi;S.pad=null;draw(1);toast('Plan changed: '+p.title+' '+e(v))},
unbig(i){const x=R.extras[i],rows=[{m:x.m,c:x.c,a:x.a,n:x.n}];change({op:'unplan',rows},{op:'plan',rows});draw();toast((x.n||'Bigger purchase')+' removed')},
go(t){S.split=S.pick=null;if(t!=='check')S.missing=null;if(t==='big')return openPad({kind:'big',mi:S.tab==='plan'?+S.arg:M().mi,title:'Plan a bigger purchase'});if(t==='afford')return openPad({kind:'afford',title:'Can I afford this?'});const [k,a]=t.split(':');if(root.includes(k)){hist.length=0;if(k==='today'||k===S.tab&&!S.pad){TO=null;S.tab=k;S.arg=S.pad=null;return draw(1)}}go(k,a??null)},
back(){const h=hist.pop()||['today',null,null];[S.tab,S.arg,S.pad]=h;draw(1)},
keep(v){G={gap:+v,checked:+v?'':iso(S.day)};saveG();hist.length=0;S.tab='today';draw(1)},
more(){const p=S.pad;S.split={d:p.d,w:p.w,lines:[{c:p.c,a:+p.str,n:p.n}]};go('add')},next(){S.pick=null;go('add')},
pick(i){S.pick=+i;go('add')},line(i){openPad({kind:'line',i:+i,str:S.split.lines[i].a.toFixed(2),title:S.split.lines[i].c||'Amount'})},
unline(){S.split.lines.splice(S.pad.i,1);if(!S.split.lines.length){S.split=null;A.go('add')}else toSplit()},
auto(id){const x=M().dues.find(y=>y[0]===id);put([{k:uid(),d:iso(x[3]),c:x[4]||x[1],a:x[2],n:'',w:0}]);draw();toast(`${x[1]} paid, ${e(x[2])}`);paidFx(x[4]||x[1])},
saveall(){const l=S.split.lines,rows=l.map(x=>({k:uid(),d:iso(S.split.d),c:x.c,a:x.a,n:x.n,w:S.split.w||0})),t=l.reduce((n,x)=>n+x.a,0);S.split=null;put(rows);hist.length=0;S.tab='today';draw(1);toast(`${l.length} amounts saved, ${e(t)}`)},
sec(c){go('sec',c)},cat(c){if(S.pick!=null){S.split.lines[S.pick].c=c;S.pick=null;return toSplit()}openPad({kind:'add',c,title:c})},miss(v){S.missing=v;hist.length=0;go('add')},
pay(id){let x=M().dues.find(y=>y[0]===id);if(/^credit card/i.test(id)&&!x[2])x=[x[0],x[1],repay().a,...x.slice(3)];const b=billOf(id),v=b&&!oddBill(b,x[2])?b.a:x[2];openPad({kind:'pay',id,c:x[4]||x[1],n:x[4]?x[1]:'',plan:x[2],str:v?v.toFixed(2):'',title:x[1],...(x[5].big||!x[2]?{edit:1}:{})})},
opened(){const p=S.pad;setTimeout(()=>{p.opened=1;if(S.pad===p)draw(1)},400)},change(){S.pad.edit=1;S.pad.fresh=1;draw(1)},
income(id){const x=inc.find(y=>y[0]===id);openPad({kind:'income',id,c:x[4],plan:x[2],str:x[2].toFixed(2),title:x[1]})},
extra(c){openPad({kind:'income',c,plan:null,title:c})},
edit(id){const x=S.all.find(y=>y.id===id);openPad({kind:'edit',id,b:x.b,c:x.c,str:x.a.toFixed(2),n:x.n,title:'Change '+(x.n||x.c)})},
card(n){S.pad.w=+n;draw()},when(n){S.pad.d=S.day-n;draw()},
key(k){const p=S.pad;if(k==='del')p.str=p.str.slice(0,-1);else{if(p.fresh)p.str='';if(k==='.'){if(!p.str.includes('.'))p.str=(p.str||'0')+'.'}else if(!/\.\d\d$/.test(p.str)&&p.str.length<8)p.str=p.str==='0'?k:p.str+k}p.fresh=0;draw()},
save(){const p=S.pad,a=Math.round(+p.str*100)/100;let t;if(p.kind==='plan')return go('confirm');
 if(p.kind==='line'){S.split.lines[p.i].a=a;return toSplit()}
 if(p.kind==='add'&&S.split){S.split.lines.push({c:p.c,a,n:p.n});return toSplit()}
 if(p.kind==='big'){const n=p.n.replace(/\s+/g,' ').trim()||'Bigger purchase',rows=[{m:p.mi+1,c:'Optional',a,n}];change({op:'plan',rows},{op:'unplan',rows});hist.length=0;S.tab='plan';S.arg=p.mi;S.pad=null;draw(1);return toast(n+' planned for '+MN[p.mi])}
 if(p.kind==='edit'){const x=S.all.find(y=>y.id===p.id),was={...x.raw};change({op:'edit',was,a},{op:'edit',was:{...was,a},a:was.a});t='Changed to '+e(a)}
 else{put([{k:uid(),d:iso(p.d),c:p.c,a,n:p.n.replace(/\s+/g,' ').trim(),w:p.w?1:0}]);t=p.kind==='income'?`${e(a)} received`:p.kind==='pay'?`${p.title} paid, ${e(a)}`:`${e(a)} added to ${p.c}`}
 G={gap:S.missing?0:G.gap,checked:''};saveG();S.missing=null;S.acc=['',''];const pay=p.kind==='pay'&&hist.at(-1)?.[0]==='bills',lg=hist.at(-1)?.[0]==='log'?hist.at(-1):null;hist.length=0;S.tab=pay?'bills':lg?'log':'today';S.arg=lg?lg[1]:null;S.pad=null;draw(1);toast(t);if(p.kind==='pay')paidFx(p.c)},
drop(){if(!S.pad.sure){S.pad.sure=1;return draw()}const lg=hist.at(-1)?.[0]==='log'?hist.at(-1):null,x=S.all.find(y=>y.id===S.pad.id),w={...x.raw};change({op:'del',was:w},{op:'add',rows:[{k:uid(),d:w.d,c:w.c,a:w.a,n:w.n,w:w.w||0}]});hist.length=0;S.tab=lg?'log':'today';S.arg=lg?lg[1]:null;S.pad=null;draw(1);toast('Entry deleted')},
undo(){if(undo){const o=undo;undo=null;TO=null;if(o.op==='many')for(const w of o.list)change({op:'del',was:w});else change(o);draw()}}};
// Two entries of the same kind on one day stay apart through their own key
const put=rows=>change({op:'add',rows},null)||(undo=rows.length===1?{op:'del',was:rows[0]}:{op:'many',list:rows});
let G={gap:0,checked:''};const saveG=async()=>{if(AES){L.g=await seal(G);keep()}};
// A light tick under the finger on every button, unless switched off on this phone
const tick=()=>{if(L?.buzz!==0)navigator.vibrate?.(15)};
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-do]');if(!b||b.disabled)return;const s=b.dataset.do,i=s.indexOf(':');const k=i<0?s:s.slice(0,i),v=i<0?undefined:s.slice(i+1);const m=S.missing;tick();A[k](v);if(k==='cat'&&m){S.pad.str=m;draw()}press(s)});
document.addEventListener('input',ev=>{const t=ev.target;if(t.id==='note')S.pad.n=t.value;if(t.id==='date'&&t.value){S.pad.d=rel(t.value);draw()}if(t.id==='extra'){S.extra=+t.value;const a=debt(0),b=debt(S.extra);document.getElementById('xv').textContent=S.extra+' €';document.getElementById('dOut').textContent=b.end;document.getElementById('dTx').textContent=debtTx(a,b)}if(t.id.startsWith('acc')){S.acc[+t.id[3]]=t.value;const q=document.getElementById('diff');q.innerHTML=diff();localise(q)}});
document.addEventListener('keydown',ev=>{if(S.tab!=='pad'||S.locked||S.pad.kind==='pay'&&!S.pad.edit||ev.target.matches('input'))return;if(/^[0-9.,]$/.test(ev.key))A.key(ev.key===','?'.':ev.key);else if(ev.key==='Backspace')A.key('del')});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
// The phone's own back button. The browser keeps one step for every step inside the app, so back closes the open screen
// and leaves only from the first one. Steps are added on taps only, because Chrome skips the ones a page adds by itself
let at=history.state?.i||0,going=0;
const steps=()=>S.locked||S.wait||!R?0:hist.length+((hist.length?hist[0][0]!=='today'||hist[0][2]:S.tab!=='today'||S.pad)?1:0);
function trail(){if(going)return;const n=steps();if(n<at){going=1;history.go(n-at);setTimeout(()=>{if(going){going=0;at=n}},1000)}else while(at<n)history.pushState({i:++at},'')}
addEventListener('popstate',ev=>{const own=going;going=1;at=ev.state?.i||0;if(!own)while(steps()>at)A.back();going=0;trail()});
S.lang=L?.lang;draw(1);auto();

}
