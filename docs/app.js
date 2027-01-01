'use strict';
{
const M=PlannerModel,$=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Math.abs(n)<.5?0:n);
const mon=['January','February','March','April','May','June','July','August','September','October','November','December'];
const names=['403(b)','Roth 403(b)','457(b)','Roth 457(b)','Traditional IRA','Roth IRA','Brokerage account'];
const inForce=['403(b)','Roth 403(b)','457(b)','Roth 457(b)','traditional IRA','Roth IRA','brokerage account'];
let S=M.example(),R=null,vars=[],ways=[],finding=0,buying=false;
const text=['name','dob','filing','tier','draw','spouseDob','fasKind'],checks=['cola','taxes','senior','rmd'];
const nums=['spouseIncome','service','serviceAtRetire','salary','growth','fas','pension','ss','spending','inflation','endAge','growthLater','ssCola','taxGrowth','pensionTaxable','spouseGrowth','serviceRate'];
const needed={growth:3,inflation:2.5,endAge:95,pensionTaxable:100,spouseGrowth:0,serviceRate:1};
const show=v=>v===null||v===undefined?'':Number(v.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4});
const parse=t=>{const x=String(t).replace(/[$,%\s]/g,'');if(x==='')return null;const n=Number(x);return Number.isFinite(n)&&n>=0?n:NaN;};
$('retireMonth').innerHTML=mon.map((m,i)=>`<option value="${i}">${m}</option>`).join('');

function fill(){
 for(const k of text)$(k).value=S[k];for(const k of checks)$(k).checked=S[k];for(const k of nums)$(k).value=show(S[k]);
 $('retireMonth').value=S.retire?Number(S.retire.slice(5))-1:6;$('retireYear').value=S.retire.slice(0,4);
 const ages=[62,63,64,65,66,67,68,69,70];if(!ages.includes(S.ssAge))ages.unshift(S.ssAge);
 $('ssAge').innerHTML=ages.map(a=>`<option value="${a}">${Number(a.toFixed(1))}</option>`).join('');$('ssAge').value=S.ssAge;
 $('t_enabled').checked=S.transition.enabled;for(const k of ['taxableWages','cashWages','preSpending'])$('t_'+k).value=show(S.transition[k]);
 document.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));
 accounts();order();sync();calc();
}
function accounts(){
 const manual=S.draw==='manual',f=(i,k,l,money)=>`<label>${l}${money?'<span class="money">':''}<input data-n data-a="${i},${k}" id="a${i}_${k}" inputmode="decimal" value="${show(S.accounts[i][k])}">${money?'</span>':''}</label>`;
 $('accts').innerHTML=S.order.slice().sort((a,b)=>a-b).filter(i=>S.accounts[i].on).map(i=>`<div class="acct"><div><span>${names[i]}</span><button type="button" class="link" data-del="${i}" aria-label="Remove ${names[i]}">Remove</button></div>${f(i,'balance','Balance now',1)}<div class="two">${f(i,'contribution','You add each year',1)}${f(i,'return','Yearly growth (%)')}</div>${i===6?`<label class="check"><input type="checkbox" id="a6_keep" data-a="6,keep" ${S.accounts[6].keep?'checked':''}><span>Keep adding this much each year after I retire</span></label><small>It comes only from income left over after your spending and taxes, so some years may be less.</small>`+f(i,'basis','What you paid for it',1)+'<small>Only the gain is taxed. Leave blank to treat it all as money you paid in.</small>':''}${manual?f(i,'withdrawal','Take out each year, before tax',1)+`<div class="two">${f(i,'from','From age')}${f(i,'to','Through age')}</div><label class="check"><input type="checkbox" id="a${i}_index" data-a="${i},index" ${S.accounts[i].index?'checked':''}><span>Take out more each year to keep up with inflation</span></label>`:''}</div>`).join('');
 const off=names.map((n,i)=>i).filter(i=>!S.accounts[i].on);
 $('add').innerHTML=off.map(i=>`<button type="button" data-add="${i}">+ ${names[i]}</button>`).join('');$('addNote').hidden=!off.length;
}
function order(){
 const on=S.order.filter(i=>S.accounts[i].on);
 $('ordered').innerHTML=on.map((i,k)=>`<div><span>${k+1}. ${names[i]}</span><input data-n id="g${i}" data-g="${i}" inputmode="decimal" value="${show(S.ages[i])}" aria-label="Start age for ${names[i]}"><button type="button" data-up="${i}" ${k?'':'disabled'} aria-label="Use ${names[i]} earlier">↑</button></div>`).join('');
}
const monthName=m=>mon[Number(m.slice(5))-1]+' '+m.slice(0,4);
function sync(){
 const tier=M.isTier(S),any=S.accounts.some(a=>a.on),over=S.serviceAtRetire!==null;
 const moved=tier&&S.fasMode==='entered'&&S.fasKind==='projected'&&!!S.fasFor&&!!S.retire&&S.fasFor!==S.retire&&S.fas!==null;
 const on={fasMoved:moved,joint:S.filing==='joint',tier,service:tier&&!over,override:tier&&over,fromSalary:tier&&S.fasMode==='salary',fromFas:tier&&S.fasMode==='entered',manual:S.tier==='manual',taxes:S.taxes,jointTax:S.taxes&&S.filing==='joint',accounts:any,auto:S.draw==='auto',setAmounts:S.draw==='manual',transition:S.transition.enabled};
 document.querySelectorAll('[data-if]').forEach(e=>e.hidden=!on[e.dataset.if]);
 $('spendLabel').textContent=any&&S.draw==='manual'?'Monthly spending goal':'Monthly spending';$('spendHow').textContent=any&&S.draw==='manual'?'The planner checks whether your pension, Social Security and set withdrawals reach this goal. Changing it doesn’t change your withdrawals.':'';$('drawNote').textContent=S.draw==='manual'?'Enter the amounts under each account above. The planner takes out only those amounts, plus any the IRS requires, even if you fall short of your spending goal. Money left over one year is saved for later.':'The planner takes out only what your pension and Social Security don’t cover.';
 const later=S.spending&&S.retire>S.start&&S.inflation>0?S.spending*Math.pow(1+S.inflation/100,(Planner.month(S.retire)-Planner.month(S.start))/12):0;$('spendLater').textContent=later?`${usd(S.spending)} today is about ${usd(later)} a month when you retire in ${S.retire.slice(0,4)}. The planner keeps raising it ${S.inflation}% a year, so you can afford the same things.`:'';
 $('eg').hidden=!S.example;
 const b=S.accounts[6];$('stopNote').textContent=`The planner stops adding to ${b.on&&b.keep?'your other accounts':'your accounts'} when you retire${S.retire?' in '+monthName(S.retire):''}.`;
 $('serviceNote').textContent=`Your total as of June 30, ${S.serviceYear}, from your Benefit Profile. Half a year is 0.5. The planner adds the years until you retire.`;
 const when=monthName;
 $('fasNote').textContent='The average of your three highest-paid years in a row. NYSTRS uses it to set your pension. '+(S.fas===null||!S.retire?'':moved?`Your estimate was for ${when(S.fasFor)}. You now retire in ${when(S.retire)}, so the planner uses ${usd(M.fasAt(S,S.retire))}.`:S.fasKind==='today'&&S.retire>S.start?`With your raises, it becomes ${usd(M.fasAt(S,S.retire))} by ${when(S.retire)}.`:S.fasKind==='projected'?'The planner uses your number as it is, without adding raises.':'');
 if(moved)$('fasHere').textContent=`Use ${usd(S.fas)} for ${when(S.retire)} instead`;
 $('fasSwap').textContent=S.fasMode==='salary'?'I know my final average salary':'Estimate it from my salary';
 $('ssNote').textContent=(S.ssBasis==='today'?`The amount for age ${Number(S.ssAge.toFixed(1))} from your ssa.gov account. Enter it as shown there. The planner adds future increases.`:'In this saved plan, this is the actual amount at the age you start.')+' If you’ll stop working years earlier, ask ssa.gov for an estimate with no later earnings. Leave blank if you won’t get any.';
 if(S.dob&&S.retire){const a=M.ageAt(S.dob,S.retire);$('ageNote').textContent=a.total>0?`You’d be ${a.years}${a.months?` and ${a.months} month${a.months>1?'s':''}`:''}.`:'Check your birth date and retirement year.';}else $('ageNote').textContent='Most teachers retire July 1.';
 const late=S.transition.enabled&&S.retire&&S.start>S.retire.slice(0,4)+'-01';
 $('tNote').hidden=!late;$('tNote').textContent='This can’t be used once the year you retire has started, so it’s left out.';
}
const plain=msg=>/age 55 or later/.test(msg)?'NYSTRS pensions start at age 55. Choose a retirement date after your 55th birthday.':/five years/.test(msg)?'You need at least 5 years of service credit for this pension.':/precede the projection start/.test(msg)?'Choose a retirement date later than this month. If you have already retired, this planner can’t model it yet.':/within the projection|Check birth date/.test(msg)?'Check your birth date, retirement year and the age your plan runs through.':/service credit|Service/.test(msg)?'Check your years of service credit.':/first eligibility/.test(msg)?'This pension’s cost-of-living dates are too early to estimate.':msg.split('\n')[0];
function calc(){
 const miss=M.missing(S);let problem='';R=null;ways=[];clearTimeout(finding);
 const bad=document.querySelector('#form [aria-invalid=true]');
 if(bad)problem='One of your entries isn’t a number the planner can use. It’s outlined in red.';
 else if(!miss.length)try{
  const T=structuredClone(S);if(T.transition.enabled&&T.start>T.retire.slice(0,4)+'-01')T.transition.enabled=false;
  if(T.transition.enabled&&T.retire.slice(5)==='01')T.transition.enabled=false;
  R=M.run(T);vars=M.variants(T);
  // The fixes rerun the plan many times, so the answer is shown first.
  if(M.shortfall(R)?.kind==='chosen')finding=setTimeout(()=>{ways=M.fixes(T);remedy();},60);
 }catch(e){problem=plain(e.message);}
 $('results').hidden=!R;$('need').hidden=!!R;
 if(!R){$('need').innerHTML=problem?`<h2>Something needs a fix</h2><p>${esc(problem)}</p>`:`<h2>Your results will show up here</h2><p>Still needed:</p><ul>${miss.map(([id,l])=>`<li><button type="button" class="link" data-go="${id}">${l}</button></li>`).join('')}</ul>`;$('bar').className='';$('barText').textContent=problem?'Something needs a fix':`${miss.length} more to fill in`;return;}
 render();
}
// Results are in actual dollars: what each check or balance would be in that year. worth() says what a balance would buy today.
const per=(y,v)=>v/y.n;
const left=y=>y.left;
const worth=y=>S.inflation>0&&y.left>1000?`worth about ${usd(y.left/y.k)} today`:'';
const goal=y=>usd(y.spending/y.n);
const basis=()=>'in the actual dollars of each year';
const rises=()=>S.inflation>0?`Your goal of ${usd(S.spending)} a month is at today’s prices, and it rises ${S.inflation}% a year.`:'';
function verdict(r=R){
 if(r.unknown)return {short:true,head:'Some years couldn’t be worked out.',sub:`Your brokerage account loses money in this plan, so tax could not be estimated for ${r.unknown} years. Try a growth rate of 0% or more.`,bar:'Some years not worked out'};
 if(!r.first)return {short:false,head:`Yes. Your plan covers your spending through age ${S.endAge}.`,sub:`You want ${usd(S.spending)} a month at today’s prices. ${S.inflation>0?`With prices rising ${S.inflation}% a year, that’s ${goal(r.full)} a month at age ${r.full.age} and ${goal(r.last)} by age ${r.last.age}. `:''}Your plan covers it every year${r.plan.features.taxes?', after federal income tax':', before income tax'}.`,bar:`Covered through age ${S.endAge}`};
 const w=M.shortfall(r),f=w.first,z=w.worst,amt=usd(per(z,z.short)),chosen=w.kind==='chosen';
 const when=w.count===1?`at age ${f.age}`:w.unbroken?(w.toEnd?`from age ${f.age} on`:`from age ${f.age} to ${w.last.age}`):`for a total of ${w.count} years between ages ${f.age} and ${w.last.age}`;
 const gap=w.count===1?`You’d be about ${amt} a month under your goal`:`The gap is widest in ${z.year}, at about ${amt} a month`;
 if(chosen)return {short:true,chosen,head:`Your withdrawals are below your spending goal ${when}.`,sub:`You aren’t running out of money. You’d still have ${usd(left(f))} in savings at age ${f.age}, but you set how much to take out, and it isn’t enough to reach your goal in those years. ${gap}. ${rises()}`,bar:w.count===1?`Below goal at age ${f.age}`:w.unbroken&&!w.toEnd?`Below goal, age ${f.age} to ${w.last.age}`:`Below goal from age ${f.age}`};
 return {short:true,head:`Your plan runs short ${when}.`,sub:`${gap}. `+(!r.plan.features.investments?'Your income alone doesn’t reach your spending goal, and no savings are entered.':f.left>1000?(S.draw==='manual'?`The amounts you chose to take out don’t cover your goal at first, and later your savings run too low to cover it.`:`You’d still have ${usd(left(f))} in savings at age ${f.age}, but those accounts aren’t open to you yet at the ages you set.`):f.pension+f.ss>0?'Your regular income continues, but your savings are used up.':'Your savings are used up.')+' '+rises(),bar:`Short ${w.count===1||w.unbroken&&!w.toEnd?when:`from age ${f.age}`}`};
}
function render(){
 sync();const v=verdict(),f=R.full,e=R.estimate,first=R.years[0];
 $('answer').className=$('bar').className=v.chosen?'below':v.short?'short':'';$('head').textContent=v.head;$('sub').textContent=v.sub;$('barText').textContent=v.bar;
 const net=f.pension+f.ss+f.draw+f.reserve-(f.tax||0),figs=[];
 if(R.plan.features.pension)figs.push([usd(atStart().check),`monthly pension check when you retire in ${first.year}, before tax`]);
 figs.push([usd(per(f,net)),`a month to spend at age ${f.age}${R.plan.features.investments?', including savings':''}${R.plan.features.taxes?', after federal tax':''}. Your goal that year is ${goal(f)}`]);
 figs.push([usd(left(R.last)),`left at age ${S.endAge}${worth(R.last)?', '+worth(R.last):''}${hasCash()&&R.last.cash>1000?`. That’s ${usd(R.last.assets)} still invested and ${usd(R.last.cash)} in cash you didn’t spend`:''}`]);
 $('figs').innerHTML=figs.map(([a,b])=>`<div><strong>${a}</strong><span>${b}</span></div>`).join('');
 remedy();income();power();savings();ages();maths();
 $('ifs').tBodies[0].innerHTML=[{label:'Nothing changes',result:R},...vars].map(({label,result:r})=>{const end=r&&r.plan.endAge;return `<tr><td>${label}</td><td>${!r?'Couldn’t be worked out':r.unknown?'Some years unknown':r.first?(M.shortfall(r).kind==='chosen'?`Below goal at age ${r.first.age}`:`<span class="bad">Short at age ${r.first.age}</span>`):`Yes, through ${end}`}</td><td>${r?usd(r.last.left)+(worth(r.last)?`<small>${worth(r.last)}</small>`:''):''}</td></tr>`;}).join('');
 $('checks').innerHTML=notes().map(t=>`<li>${esc(t)}</li>`).join('');
 table();$('basis').innerHTML=assumptions().map(t=>`<p>${t}</p>`).join('');
}
const parts=()=>{const f=R.plan.features;return [[f.pension,'Pension','--c-pension',y=>y.pension],[f.ss,'Social Security','--c-ss',y=>y.ss],[f.investments||R.years.some(y=>y.reserve>1),'Savings','--c-draw',y=>y.draw+y.reserve],[R.shortYears.length>0,'Short of your goal','--c-short',y=>y.short||0]].filter(p=>p[0]);};
const nice=m=>{const b=10**Math.floor(Math.log10(Math.max(m,1)/4)),s=[1,2,2.5,5,10].find(n=>n*b>=m/4)*b;return {s,top:Math.max(s,Math.ceil(m/s)*s)};};
const short=v=>v>=1e6?'$'+Number((v/1e6).toFixed(2))+'M':v>=1000?'$'+Number((v/1000).toFixed(1))+'k':'$'+v;
function frame(host,H,max,ys){
 const W=Math.max(280,host.clientWidth),L=52,B=30,T=10,n=nice(max),y=v=>T+(H-T-B)*(1-v/n.top),w=(W-L)/ys.length,x=i=>L+w*(i+.5);
 let g='';for(let v=0;v<=n.top+1;v+=n.s)g+=`<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${short(v)}</text>`;
 const gap=Math.max(1,Math.ceil(ys.length/(W/62)));
 ys.forEach((r,i)=>{if((i%gap===0&&ys.length-1-i>=gap*.7)||i===ys.length-1)g+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle">${r.age}</text>`;});
 return {W,H,y,w,x,g};
}
function hover(host,ys,F,label,body){
 const svg=host.querySelector('svg'),tip=document.createElement('div');tip.className='tip';tip.hidden=true;host.append(tip);
 const band=document.createElementNS('http://www.w3.org/2000/svg','rect');band.setAttribute('fill','var(--ink)');band.setAttribute('opacity','.08');band.setAttribute('height',F.H-30);band.setAttribute('width',F.w);band.setAttribute('visibility','hidden');svg.append(band);
 let at=0;const go=i=>{at=Math.max(0,Math.min(ys.length-1,i));tip.innerHTML=body(ys[at]);tip.hidden=false;band.setAttribute('x',F.x(at)-F.w/2);band.setAttribute('visibility','visible');const X=F.x(at);tip.style.left=Math.max(0,X>F.W/2?X-F.w/2-246:Math.min(X+F.w/2+10,F.W-236))+'px';};
 const off=()=>{tip.hidden=true;band.setAttribute('visibility','hidden');};
 svg.setAttribute('tabindex','0');svg.setAttribute('aria-label',label+' Use the left and right arrow keys to read each year.');
 const point=e=>{const b=svg.getBoundingClientRect();go(Math.floor((e.clientX-b.left-52)/F.w));};
 svg.onpointermove=svg.onpointerdown=point;svg.onpointerleave=e=>{if(e.pointerType==='mouse')off();};svg.onblur=off;svg.onfocus=()=>{if(svg.matches(':focus-visible'))go(at);};
 svg.onkeydown=e=>{if(e.key==='ArrowRight')go(at+1);else if(e.key==='ArrowLeft')go(at-1);else if(e.key==='Escape')off();else return;e.preventDefault();};
}
const row=(l,v)=>`<div><span>${l}</span><span>${v}</span></div>`;
function income(){
 const ys=R.years.filter(y=>y.n===12),P=parts(),host=$('income');
 $('incomeKey').innerHTML=P.map(p=>`<span><i style="background:var(${p[2]})"></i>${p[1]}</span>`).join('');
 const s=R.years.find(y=>y.ss>0&&y.n===12),f=R.full;
 $('incomeText').textContent=`Each bar is one year of your life, in the actual dollars you’d get that year. `+(R.plan.features.ss&&s&&s!==f?`Until Social Security starts at ${Number(S.ssAge.toFixed(1))}, you’d live on your pension${R.plan.features.investments?' and savings':''}.`:'')+(R.plan.features.taxes?' Part of each bar goes to federal income tax.':'');
 $('growText').textContent=(S.inflation>0?`Your spending goal grows with prices, from ${goal(f)} a month at age ${f.age} to ${goal(R.last)} at age ${R.last.age}.${R.plan.features.pension?` Your pension check ${R.last.pension/R.last.n>f.pension/f.n+1?`grows much less, from ${usd(f.pension/f.n)} to ${usd(R.last.pension/R.last.n)}`:`stays at ${usd(f.pension/f.n)}`}.`:''}`:'');
 if(!ys.length){host.innerHTML='';return;}
 const tot=ys.map(y=>P.reduce((a,p)=>a+per(y,p[3](y)),0)),F=frame(host,300,Math.max(...tot),ys);
 let b='';ys.forEach((y,i)=>{let at=0;const w=Math.max(2,F.w-Math.min(4,F.w*.25));P.forEach(p=>{const v=per(y,p[3](y));if(v<1)return;const top=F.y(at+v),h=F.y(at)-top;b+=`<rect x="${F.x(i)-w/2}" y="${top}" width="${w}" height="${Math.max(.5,h-(at?1.5:0))}" fill="var(${p[2]})"/>`;at+=v;});});
 host.innerHTML=`<svg viewBox="0 0 ${F.W} 300" height="300" role="img">${F.g}${b}</svg>`;
 hover(host,ys,F,'Monthly income by source at each age.',y=>`<b>Age ${y.age} (${y.year}), each month</b>`+P.map(p=>row(p[1],usd(per(y,p[3](y))))).join('')+(R.plan.features.taxes?row('Federal tax',usd(per(y,y.tax||0))):'')+row('Spending goal',usd(per(y,y.spending))));
}
const atStart=()=>{const f=R.years[0],check=f.pension/f.n;return {age:M.ageAt(S.dob,S.retire).years,year:f.year,check,buys:check/Math.pow(1+S.inflation/100,(Planner.month(S.retire)-Planner.month(R.plan.start))/12)};};
const powerRows=()=>{const ys=R.years,at=a=>ys.find(y=>y.age>=a&&y.n===12),pick=[ys[0],...[65,75,85].filter(a=>a>ys[0].age+3&&a<S.endAge-3).map(at),ys.filter(y=>y.n===12).at(-1)];return [...new Set(pick)].filter(Boolean).map((y,i)=>i?({age:y.age,year:y.year,check:y.pension/y.n,buys:y.pension/y.n/y.avg}):atStart());};
function power(){
 const on=buying&&R.plan.features.pension&&S.inflation>0,cola=R.plan.pensionSetup.cola,a=powerRows(),l=a.at(-1);$('powerSec').hidden=!on;if(!on)return;
 $('powerText').textContent=`The check starts at ${usd(a[0].check)} a month in ${a[0].year}${l.check>a[0].check+1?` and grows to ${usd(l.check)} by age ${l.age}`:' and stays the same'}. But with prices rising ${S.inflation}% a year, each dollar buys less. ${cola?'NYSTRS increases start a few years after you retire, and they apply only to the first $18,000 of your yearly pension, so they don’t keep up.':'This plan has no cost-of-living increases for your pension.'}`;
 $('power').tBodies[0].innerHTML=a.map(r=>`<tr><td>${r.age} (${r.year})</td><td>${usd(r.check)}</td><td>${usd(r.buys)}</td></tr>`).join('');
}
// Balances on the retirement date, so members can check them against any compound interest calculator.
const dayParts=a=>`${usd(a.now)} now${a.paid>.5?` + ${usd(a.paid)} you add`:''} ${a.growth<0?'-':'+'} ${usd(Math.abs(a.growth))} ${a.growth<0?'lost':'growth'}`;
const dayTotal=()=>R.atRetire.reduce((n,a)=>n+a.value,0);
function span(){const m=Planner.month(S.retire)-Planner.month(R.plan.start),y=Math.floor(m/12),k=m%12;return [y?`${y} year${y>1?'s':''}`:'',k?`${k} month${k>1?'s':''}`:''].filter(Boolean).join(' and ');}
const dayNote=()=>`This is before you take anything out. To compare with another calculator, use the same growth rate and yearly amount for ${span()}. Small differences are normal, because calculators add money at different times of the year.`;
const keepNote=()=>{if(!R.plan.accounts[6].keep||!R.plan.features.accounts[6]||!(S.accounts[6].contribution>0))return '';const n=R.years.reduce((a,y)=>a+y.added,0);return n>1?` After you retire, you’d add ${usd(n)} in total to your brokerage account from income you don’t spend.`:' You wouldn’t have income left over to keep adding to your brokerage account.';};
function dayOne(){
 const a=R.atRetire;$('dayOne').hidden=!a.length||!span();if($('dayOne').hidden)return;
 $('dayHead').textContent=`On the day you retire, in ${monthName(S.retire)}`;$('dayText').textContent=dayNote();
 $('dayTable').tBodies[0].innerHTML=a.map(x=>`<tr><td>${names[x.i]}<small>${dayParts(x)}</small></td><td>${usd(x.value)}</td></tr>`).join('')+(a.length>1?`<tr><td><b>Total</b></td><td><b>${usd(dayTotal())}</b></td></tr>`:'');
}
// Money taken out or received but not spent. It stays in the total, so it is always shown apart from what is invested.
const hasCash=()=>R.plan.features.investments&&R.years.some(y=>y.cash>1000);
const outTotal=()=>R.after.reduce((n,a)=>n+a.out,0);
const cashNote=()=>{if(!hasCash())return '';const out=outTotal(),over=R.years.filter(y=>y.draw>1&&y.pension+y.ss+y.wages+y.draw-(y.tax||0)-y.spending>1).length;
 return `${out>1?`You’d take ${usd(out)} out of your accounts in all. `:''}${S.draw==='manual'&&over>R.years.length/2?'Added to your other income, that’s more than you need for spending and taxes in most years. ':'In some years you’d have more coming in than you spend. '}The extra is set aside as cash that earns nothing, and it’s still counted in your total. It reaches ${usd(Math.max(...R.years.map(y=>y.cash)))}.`+(S.draw==='manual'&&over>R.years.length/2?' If you’d really spend that money, raise your monthly spending goal. If not, you could take out less.':'');};
const eachParts=a=>`${usd(a.start)} when you retire ${a.growth<0?'-':'+'} ${usd(Math.abs(a.growth))} ${a.growth<0?'lost':'growth'}${a.added>.5?` + ${usd(a.added)} you add`:''} – ${usd(a.out)} taken out`;
function each(){
 $('each').hidden=!R.after.length;$('eachHead').textContent=`At age ${R.last.age}`;const last=R.last;
 $('eachTable').tBodies[0].innerHTML=R.after.map(a=>`<tr><td>${names[a.i]}<small>${eachParts(a)}</small></td><td>${usd(a.end)}</td></tr>`).join('')+(last.cash>1?`<tr><td>Cash you didn’t spend</td><td>${usd(last.cash)}</td></tr>`:'')+(R.after.length>1||last.cash>1?`<tr><td><b>Total</b></td><td><b>${usd(last.left)}</b></td></tr>`:'');
}
function savings(){
 const ys=R.years,host=$('savings'),peak=Math.max(...ys.map(y=>left(y)));$('saveSec').hidden=peak<1000;if(peak<1000)return;dayOne();
 const gone=ys.find(y=>y.left<1),top=ys.reduce((a,y)=>left(y)>left(a)?y:a),any=R.plan.features.investments;
 $('saveText').textContent=`${any?'Your accounts':'Income you don’t spend'}, in the actual dollars of each year. ${gone?`The money runs out at age ${gone.age}.`:`The highest point is ${usd(left(top))} at age ${top.age}${worth(top)?', '+worth(top):''}.`}${keepNote()}`;$('cashText').textContent=cashNote();each();
 const split=hasCash();$('saveKey').innerHTML=split?'<span><i style="background:var(--c-draw)"></i>Still invested</span><span><i style="background:var(--c-pension)"></i>Cash you didn’t spend</span>':'';
 const F=frame(host,240,peak,ys),pts=ys.map((y,i)=>`${F.x(i)},${F.y(left(y))}`);
 host.innerHTML=`<svg viewBox="0 0 ${F.W} 240" height="240" role="img">${F.g}<path d="M${F.x(0)},${F.y(0)}L${pts.join('L')}L${F.x(ys.length-1)},${F.y(0)}Z" fill="var(--c-draw)" opacity=".2"/>${split?`<path d="M${pts.join('L')}L${ys.map((y,i)=>`${F.x(i)},${F.y(y.assets)}`).reverse().join('L')}Z" fill="var(--c-pension)" opacity=".65"/>`:''}<path d="M${pts.join('L')}" fill="none" stroke="var(--c-draw)" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
 hover(host,ys,F,'Savings left at each age.',y=>`<b>Age ${y.age}, end of ${y.year}</b>`+row('Still invested',usd(y.assets))+(y.cash>1?row('Cash you didn’t spend',usd(y.cash)):'')+row('Taken out this year',usd(y.draw)));
}
function ages(){
 const a=M.byAge(S);$('ageSec').hidden=a.length<2;if(a.length<2)return;const max=Math.max(...a.map(x=>x.annual));
 $('ages').innerHTML=a.map(x=>`<button type="button" data-retire="${x.retire}" aria-pressed="${x.chosen}"><span>Age ${x.age}</span><i style="width:${100*x.annual/max}%"></i><span>${usd(x.annual/12)}<small>starting in ${x.retire.slice(0,4)}</small></span></button>`).join('');
 let best=null;a.forEach((x,i)=>{if(i&&(!best||x.annual-a[i-1].annual>best.d))best={d:x.annual-a[i-1].annual,x,p:a[i-1]};});
 const why=best.x.ageFactor===1&&best.p.ageFactor<1?', because the early-retirement reduction goes away':best.x.service>=(S.tier==='tier5'?25:20)&&best.p.service<(S.tier==='tier5'?25:20)?`, because you reach ${S.tier==='tier5'?25:20} years of service`:'';
 $('ageText').textContent=best.d>0?`The biggest single jump is from age ${best.p.age} to ${best.x.age}: ${usd(best.d/12)} more a month for life${why}.`:'';
 if(S.inflation>0)$('ageText').textContent+=' Prices will also be higher in those later years, so part of each increase only keeps up with them.';
 if(a.some((x,i)=>i&&x.real<a[i-1].real-1))$('ageText').textContent='Your check grows every year you work. It can still buy slightly less, because the raises you entered are lower than inflation.';
}
function maths(){
 const e=R.estimate;$('mathSec').hidden=!e||e.mode==='manual';if($('mathSec').hidden)return;
 const pc=v=>Number((v*100).toFixed(2))+'%';
 $('math').innerHTML=`<span><b>${usd(e.fas)}</b><small>final average salary</small></span>×<span><b>${pc(e.factor)}</b><small>for ${Number(e.service.toFixed(2))} years of service</small></span>${e.ageFactor<1?`×<span><b>${pc(e.ageFactor)}</b><small>after the early-retirement reduction</small></span>`:''}=<span><b>${usd(e.annual)} a year</b><small>${usd(e.monthly)} a month before tax</small></span>`;
 const free=S.tier==='tier4'?'at 62, or at 55 with 30 years of service':S.tier==='tier5'?'at 62, or at 57 with 30 years of service':'at 63, or at 58 with 30 years of service';
 $('mathText').textContent=`This is your actual pension in ${S.retire.slice(0,4)}. `+(e.ageFactor<1?`Retiring early lowers this pension by ${pc(1-e.ageFactor)} for life. Tier ${e.tier} members get the full amount ${free}.`:`There is no early-retirement reduction. Tier ${e.tier} members get the full amount ${free}.`)+(S.fasMode==='salary'?' Final average salary is estimated from your salary and raises.':R.estimate.fas-S.fas>1?` The final average salary includes ${S.growth}% raises on the ${usd(S.fas)} you entered.`:'');
}
// Changes that would each close the gap, when the savings are there but the chosen withdrawals are too low.
const wayText=w=>({raise:`Take ${w.pct}% more from each account`,index:'Raise my withdrawals each year with inflation',auto:'Let the planner take what I need',spend:`Lower my goal to ${usd(w.spending)} a month at today’s prices`})[w.id];
function remedy(){
 $('fix').hidden=!ways.length;
 $('ways').innerHTML=ways.map((w,i)=>`<button type="button" data-way="${i}">${wayText(w)}</button>`).join('');
}
function notes(){
 const o=[],e=R.estimate,f=R.plan.features,a=M.ageAt(S.dob,S.retire);
 if(e&&e.mode!=='manual')o.push('This pension is the largest payment option, and it stops when you die. Choosing one that keeps paying your spouse or someone else lowers your check. Ask NYSTRS for those amounts.');
 if(e?.service>=29&&e.service<30&&e.ageFactor<1||e?.service<20&&e?.service>=19)o.push(`You’d have ${Number(e.service.toFixed(2))} years of service, just under ${e.service<20?20:30}, where the pension rises sharply. Confirm your exact credit with NYSTRS before choosing a date.`);
 if(e?.fas>250000)o.push('Your final average salary is above $250,000. NYSTRS may limit how much counts.');
 if(S.salary&&S.fasMode==='salary'&&S.growth>6&&M.isTier(S))o.push('Raises this large can run into the NYSTRS 10% limit, which is applied here.');
 if(f.ss&&S.ssAge>a.total/12+3)o.push(`You’d stop working well before Social Security starts. Your ssa.gov figure assumes you keep earning until then, so the real benefit may be lower.`);
 if(f.ss&&S.ssAge*12<a.total)o.push('You’d start Social Security while still working. Before full retirement age, earnings can reduce it, and that is not included.');
 if(R.plan.features.investments&&R.years.some(y=>y.draw>1&&y.age<60))o.push('You’d use savings before 59½. Some accounts charge a 10% federal penalty then, and it is not included. 457(b) money you contributed is usually exempt, and 403(b) money can be if you leave your job in or after the year you turn 55.');
 if(R.notices.some(n=>/could not be funded/.test(n)))o.push('In some years an account can’t meet its required IRS withdrawal.');
 if(S.rmd&&f.investments&&!R.plan.rmd.enabled)o.push('Required IRS withdrawals are left out, because you’d still be working when they start.');
 if(S.filing==='joint')o.push('This covers one person. Your spouse’s pay and savings aren’t counted as money you can spend.');
 if(!f.taxes)o.push('Income tax is turned off, so you’d have less to spend than shown.');else o.push('Only federal income tax is included. New York does not tax NYSTRS pensions or Social Security, but it can tax some withdrawals from savings. Other states differ.');
 o.push('Investments grow at a steady rate here. Real markets go up and down, and a bad stretch early in retirement does the most harm.');
 return o;
}
const cols=()=>{const f=R.plan.features,own=buying&&S.inflation>0;return [['Age',y=>y.age+(y.n<12&&!y.transition?` (${y.n} mo.)`:'')],['Year',y=>y.year],...(f.pension?[['Pension',y=>y.pension],...(own?[['Pension, worth today',y=>y.pension/y.avg]]:[])]:[]),...(f.ss?[['Social Security',y=>y.ss]]:[]),...(R.years.some(y=>y.wages)?[['Pay',y=>y.wages]]:[]),...(parts().some(p=>p[1]==='Savings')?[['From savings',y=>y.draw+y.reserve]]:[]),...(f.taxes?[['Federal tax',y=>y.tax]]:[]),['Spending goal',y=>y.spending],['Short of goal',y=>y.short],...(hasCash()?[['Still invested',y=>y.assets],['Unspent cash',y=>y.cash]]:[['Savings left',y=>left(y)]]),...(own?[[hasCash()?'Total left, worth today':'Savings left, worth today',y=>y.left/y.k]]:[])];};
const cell=(v,i)=>typeof v!=='number'?v??'Unknown':i<2?v:usd(v);
function table(){const c=cols();$('table').innerHTML=`<table><thead><tr>${c.map(x=>`<th scope="col">${x[0]}</th>`).join('')}</tr></thead><tbody>${R.years.map(y=>`<tr>${c.map((x,i)=>`<td>${esc(cell(x[1](y),i))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;}
function assumptions(){
 const p=R.plan,f=p.features,l=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`,o=[];
 o.push(`Prices rise ${S.inflation}% a year. ${f.ss?`Social Security rises ${p.ssCola}% a year.`:''} The plan runs through age ${S.endAge}.`);
 if(M.isTier(S))o.push(`Pension rules: New York ${l('https://www.nysenate.gov/legislation/laws/RSS/603','Retirement and Social Security Law 603')} (ages and reductions), ${l('https://www.nysenate.gov/legislation/laws/RSS/604','604')} (benefit formulas) and ${l('https://www.nysenate.gov/legislation/laws/RSS/608','608')} (final average salary, with its 10% yearly limit). The pension starts on the first of the month. You are assumed to retire directly from teaching, with no pension loan.`);
 if(p.pensionSetup.cola)o.push(`Pension cost-of-living increases start at 62 after 5 years retired, or at 55 after 10. Each is half of inflation, between 1% and 3%, on the first $18,000 only. ${l('https://www.nysenate.gov/legislation/laws/EDN/532-A','Education Law 532-a')}.`);
 if(f.taxes)o.push(`Federal tax uses the ${l('https://www.irs.gov/pub/irs-drop/rp-26-35.pdf','IRS figures for 2027')}, growing ${p.tax.growth}% a year after that, and the standard deduction. ${S.filing==='joint'?'Your share is the tax on both incomes minus the tax on your spouse’s income alone. ':''}It leaves out tax credits, Medicare premiums, state tax and early-withdrawal penalties. In the year you retire, the tax on your pay is left out unless you add that pay.`);
 if(f.investments)o.push(`Withdrawals from 403(b), 457(b) and traditional IRA accounts are fully taxed. Roth withdrawals are assumed to qualify as tax-free. ${p.rmd.enabled?`Required IRS withdrawals start in ${PlannerRMD.firstYear(p)}, using the standard IRS table. That table doesn’t fit if your only beneficiary is a spouse more than 10 years younger.`:''}`);
 if(f.investments)o.push('You add to your accounts each month until you retire, then stop.'+(p.accounts[6].keep?' The brokerage account is the exception. Each year, income left over goes into it, up to the yearly amount you entered.':''));
 o.push('Income you don’t spend is kept as cash that earns nothing, and it is used before savings.');
 return o;
}
// Downloads
let store=null;if(window.claude?.use)window.claude.use('downloads').then(d=>{store=d;}).catch(()=>{});
async function put(name,data,type){
 $('dl').textContent='';$('note').hidden=true;
 try{
  const f=navigator.standalone===true&&typeof File==='function'?new File([data],name,{type}):null;
  if(f&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});}catch(e){if(e.name!=='AbortError')throw e;}}
  else if(store)await store.save({filename:name,data:new Blob([data],{type})});
  else if(window.claude?.use)throw Error('blocked');
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
 }catch{$('dl').textContent=$('note').textContent='The file wasn’t saved. Try again, or open this page while signed in.';$('note').hidden=false;}
}
const lib=()=>window.PDFLib?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/pdf-lib.min.js';s.onload=ok;s.onerror=no;document.body.append(s);});
async function pdf(){
 await lib();const {PDFDocument,StandardFonts,rgb}=PDFLib,d=await PDFDocument.create(),A=await d.embedFont(StandardFonts.Helvetica),B=await d.embedFont(StandardFonts.HelveticaBold);
 const ink=rgb(.09,.16,.18),mute=rgb(.35,.42,.45),hue={'--c-pension':rgb(0,.5,.61),'--c-ss':rgb(.66,.55,.91),'--c-draw':rgb(.81,.54,.1),'--c-short':rgb(.7,.14,.24)};
 let p,y;const clean=t=>String(t).replace(/[^\x20-\x7e\u00a0-\u00ff\u2018\u2019\u201c\u201d\u2013\u2014\u2022]/g,c=>c==='→'?'to':'?');
 const page=()=>{p=d.addPage([612,792]);y=744;};
 const wrap=(t,size,f,w)=>{const o=[];let l='';for(const x of clean(t).split(/\s+/)){const n=l?l+' '+x:x;if(l&&f.widthOfTextAtSize(n,size)>w){o.push(l);l=x;}else l=n;}o.push(l);return o;};
 const say=(t,size=10.5,f=A,c=ink,gap=5)=>{for(const l of wrap(t,size,f,512)){if(y<56)page();p.drawText(l,{x:50,y,size,font:f,color:c});y-=size*1.36;}y-=gap;};
 const title=t=>{if(y<130)page();y-=10;say(t,14,B,ink,4);};
 page();
 // Sun over the water across the top of the first page.
 const band=(y0,h,c)=>p.drawRectangle({x:0,y:y0,width:612,height:h,color:c}),wave=(y0,c)=>p.drawSvgPath('M0 0C90 -14 160 10 260 -2S430 -14 612 2V40H0Z',{x:0,y:y0,color:c});
 band(728,64,rgb(1,.86,.68));p.drawCircle({x:470,y:738,size:58,color:rgb(1,.91,.74)});p.drawCircle({x:470,y:738,size:34,color:rgb(1,.96,.79)});band(716,24,rgb(.36,.71,.74));wave(730,rgb(.12,.5,.57));band(690,14,rgb(1,1,1));wave(714,rgb(.96,.85,.66));band(660,38,rgb(1,1,1));y=676;
 const v=verdict();say('NYS Teacher Retirement Planner. Unofficial estimate, not from NYSTRS.',10,B,mute,2);say('Retirement plan'+(S.name?': '+S.name:''),12,B,mute,10);say(v.head,21,B,v.chosen?rgb(.52,.33,.04):v.short?hue['--c-short']:rgb(.09,.24,.28),4);say(v.sub,11,A,ink,10);if(ways.length)say('Any one of these would close the gap: '+ways.map(w=>wayText(w).replace('my ','your ').replace('I need','you need')).join('; ')+'.',11,A,ink,10);
 for(const el of $('figs').children)say(el.querySelector('strong').textContent+'  '+el.querySelector('span').textContent,11,B,ink,1);
 title('Monthly income by age, '+basis());
 const ys=R.years.filter(r=>r.n===12),P=parts();
 if(ys.length){const tot=ys.map(r=>P.reduce((a,q)=>a+per(r,q[3](r)),0)),n=nice(Math.max(...tot)),h=150,w=470/ys.length,x0=92,y0=y-h-4;
  for(let g=0;g<=n.top+1;g+=n.s){const gy=y0+h*g/n.top;p.drawLine({start:{x:x0,y:gy},end:{x:562,y:gy},thickness:.5,color:rgb(.85,.88,.88)});p.drawText(short(g),{x:52,y:gy-3,size:8,font:A,color:mute});}
  ys.forEach((r,i)=>{let at=0;for(const q of P){const z=per(r,q[3](r));if(z<1)continue;p.drawRectangle({x:x0+i*w+w*.1,y:y0+h*at/n.top,width:w*.8,height:h*z/n.top,color:hue[q[2]]});at+=z;}if(i%5===0||i===ys.length-1&&i%5>2)p.drawText(String(r.age),{x:x0+i*w,y:y0-12,size:8,font:A,color:mute});});
  let kx=x0;for(const q of P){p.drawRectangle({x:kx,y:y0-28,width:8,height:8,color:hue[q[2]]});p.drawText(q[1],{x:kx+12,y:y0-27,size:9,font:A,color:ink});kx+=30+A.widthOfTextAtSize(q[1],9);}y=y0-46;}
 if(!$('mathSec').hidden){const e=R.estimate;title('Your pension');say(`${usd(e.fas)} final average salary x ${Number((e.factor*100).toFixed(2))}% for ${Number(e.service.toFixed(2))} years${e.ageFactor<1?` x ${Number((e.ageFactor*100).toFixed(2))}% after the early-retirement reduction`:''} = ${usd(e.annual)} a year. ${$('mathText').textContent}`);}
 if(!$('powerSec').hidden){title($('powerSec').querySelector('h3').textContent);say($('powerText').textContent);for(const r of powerRows())say(`Age ${r.age} (${r.year}): ${usd(r.check)} a month, which buys what ${usd(r.buys)} buys today.`,10.5,A,ink,1);}
 if(!$('saveSec').hidden&&!$('dayOne').hidden){title(`Your savings on the day you retire, in ${monthName(S.retire)}`);for(const a of R.atRetire)say(`${names[a.i]}: ${usd(a.value)} (${dayParts(a)})`,10.5,A,ink,1);if(R.atRetire.length>1)say(`Total: ${usd(dayTotal())}`,10.5,B,ink,4);say(dayNote());}
 if(R.after.length&&!$('saveSec').hidden){title(`What happens to your savings by age ${R.last.age}`);for(const a of R.after)say(`${names[a.i]}: ${usd(a.end)} (${eachParts(a)})`,10.5,A,ink,1);if(R.last.cash>1)say(`Cash you didn’t spend: ${usd(R.last.cash)}`,10.5,A,ink,1);say(`Total: ${usd(R.last.left)}`,10.5,B,ink,4);if(cashNote()+keepNote())say((cashNote()+keepNote()).trim());}
 title('What you entered');
 const got=[`Retire ${mon[Number(S.retire.slice(5))-1]} ${S.retire.slice(0,4)}`,S.filing==='joint'?'married, filing jointly':'single',...(S.fasMode==='salary'&&M.isTier(S)?[`salary ${usd(S.salary)} with ${S.growth}% raises`]:M.isTier(S)?[`final average salary ${usd(S.fas)} ${S.fasKind==='today'?'today':'projected for retirement'}, with ${S.growth}% raises`]:[]),...(S.ss?[`Social Security ${usd(S.ss)} a month from age ${Number(S.ssAge.toFixed(1))}`]:[]),`spending ${usd(S.spending)} a month at today’s prices`,...(S.growthLater!==null&&R.plan.features.investments?[`savings growing ${S.growthLater}% a year after you retire`]:[]),...S.accounts.flatMap((a,i)=>a.on?[`${inForce[i]} ${usd(a.balance)}, adding ${usd(a.contribution||0)} a year, growing ${a.return}%${i===6&&a.keep?', still adding after you retire when income is left over':''}`]:[])];
 say(got.join('; ')+'.');
 title('What if things don’t go as planned?');for(const r of $('ifs').tBodies[0].rows)say(`${r.cells[0].textContent}: ${r.cells[1].textContent}. ${r.cells[2].firstChild.textContent} left${r.cells[2].children[0]?', '+r.cells[2].children[0].textContent:''}.`,10.5,A,ink,1);
 title('Things to check');notes().forEach(t=>say('•  '+t,10.5,A,ink,3));
 page();say('Year by year, '+basis(),14,B);
 if(buying&&S.inflation>0)say('The “worth today” columns show what that money would buy at today’s prices. All other columns are actual dollars.',10.5);
 const c=cols(),cw=512/c.length,line=(cells,f)=>{if(y<50)page();cells.forEach((t,i)=>{const s=clean(t),z=c.length>11?6.4:c.length>9?7.2:8.2;p.drawText(s,{x:i?50+cw*(i+1)-f.widthOfTextAtSize(s,z)-4:50,y,size:z,font:f,color:ink});});y-=13.5;};
 y-=4;const hs=c.map(x=>wrap(x[0],8.2,B,cw-5)),hn=Math.max(...hs.map(h=>h.length));for(let k=0;k<hn;k++){line(hs.map(h=>h[k-hn+h.length]??''),B);y+=3;}y-=3;R.years.forEach(r=>line(c.map((x,i)=>String(cell(x[1](r),i))),A));
 title('What this estimate assumes');const tmp=document.createElement('div');assumptions().forEach(t=>{tmp.innerHTML=t;say(tmp.textContent,9.5,A,ink,3);});
 say('Educational estimate, not an official NYSTRS figure or financial advice. Ask NYSTRS for an official estimate: 800-348-7298.',9.5,B);
 return d.save();
}
// Events
let timer;const later=()=>{clearTimeout(timer);timer=setTimeout(calc,180);};
const limits={endAge:v=>v>=60&&v<=110&&Number.isInteger(v),inflation:v=>v<=14,growthLater:v=>v<=30,growth:v=>v<=9,ssCola:v=>v<=10,taxGrowth:v=>v<=10,pensionTaxable:v=>v<=100,spouseGrowth:v=>v<=10,serviceRate:v=>v<=1,service:v=>v<=60,serviceAtRetire:v=>v<=65,salary:v=>v<=1e6,fas:v=>v<=1e6,pension:v=>v<=1e6,ss:v=>v<=9000,spending:v=>v<=1e6,return:v=>v<=30,balance:v=>v<=1e9,basis:v=>v<=1e9,contribution:v=>v<=1e6,withdrawal:v=>v<=1e7,from:v=>v>=18&&v<=110,to:v=>v>=18&&v<=110,age:v=>v>=18&&v<=110,spouseIncome:v=>v<=1e7,taxableWages:v=>v<=1e7,cashWages:v=>v<=1e7,preSpending:v=>v<=1e7};
$('form').addEventListener('input',e=>{
 const t=e.target,id=t.id;$('done').textContent='';if(S.example&&id!=='name')$('eg').hidden=false;
 const num=(key,set)=>{const v=parse(t.value),ok=v===null||Number.isFinite(v)&&(!limits[key]||limits[key](v));if(ok){t.removeAttribute('aria-invalid');set(v);}else t.setAttribute('aria-invalid','true');};
 if(t.dataset.a){const [i,k]=t.dataset.a.split(',');if(k==='index'||k==='keep'){S.accounts[i][k]=t.checked;}else num(k,v=>{S.accounts[i][k]=v??(k==='basis'?null:k==='from'?60:k==='to'?95:0);});}
 else if(t.dataset.g)num('age',v=>{S.ages[t.dataset.g]=v??60;});
 else if(id==='retireYear'||id==='retireMonth'){const y=$('retireYear').value.trim();S.retire=/^(19|20|21)\d\d$/.test(y)?y+'-'+String(Number($('retireMonth').value)+1).padStart(2,'0'):'';}
 else if(id==='ssAge')S.ssAge=Number(t.value);
 else if(id==='t_enabled')S.transition.enabled=t.checked;
 else if(id.startsWith('t_'))num(id.slice(2),v=>{S.transition[id.slice(2)]=v;});
 else if(id==='dob')S.dob=/^(19|20)\d\d-\d\d-\d\d$/.test(t.value)?t.value:'';
 else if(checks.includes(id))S[id]=t.checked;
 else if(text.includes(id)){S[id]=t.value;if(id==='fasKind')S.fasFor=S.retire;if(id==='draw'){accounts();order();}if(id==='tier'&&t.value==='manual'&&S.pension===null){S.cola=true;$('cola').checked=true;}}
 else if(nums.includes(id))num(id,v=>{S[id]=v??needed[id]??null;if(id==='fas')S.fasFor=S.retire;});
 sync();later();
});
$('form').addEventListener('change',e=>{const t=e.target;if('n' in t.dataset&&!t.hasAttribute('aria-invalid')){const v=parse(t.value);if(v!==null)t.value=show(v);else if(needed[t.id]!==undefined)t.value=show(needed[t.id]);}});
$('form').addEventListener('submit',e=>e.preventDefault());
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.add){S.accounts[d.add].on=true;accounts();order();sync();calc();$(`a${d.add}_balance`).focus();$(`a${d.add}_balance`).select();}
 else if(d.del){S.accounts[d.del].on=false;accounts();order();sync();calc();document.querySelector(`[data-add="${d.del}"]`).focus();}
 else if(d.up){const on=S.order.filter(i=>S.accounts[i].on),k=on.indexOf(+d.up),a=S.order.indexOf(+d.up),z=S.order.indexOf(on[k-1]);[S.order[a],S.order[z]]=[S.order[z],S.order[a]];order();calc();}
 else if(d.retire){if(S.serviceAtRetire!==null)S.serviceAtRetire=M.serviceAt(S,d.retire);S.retire=d.retire;fill();document.querySelector('#ages [aria-pressed=true]')?.focus();}
 else if(d.way){const w=ways[d.way],had=structuredClone(S);w.apply(S);fill();$('done').innerHTML='Done. Your form is updated. <button type="button" class="link" id="undo2">Undo</button>';$('undo2').onclick=()=>{S=had;$('done').textContent='';fill();};$('undo2').focus({preventScroll:true});}
 else if(d.go)$(d.go).focus();
});
$('dropOverride').onclick=()=>{S.serviceAtRetire=null;S.service=null;fill();$('service').focus();};
$('fasHere').onclick=()=>{S.fasFor=S.retire;sync();calc();$('fas').focus();};
$('fasSwap').onclick=()=>{S.fasMode=S.fasMode==='salary'?'entered':'salary';sync();calc();$(S.fasMode==='salary'?'salary':'fas').focus();};
const fresh=()=>{const had=structuredClone(S);S=M.blank();fill();$('note').innerHTML='Your form is empty. <button type="button" class="link" id="undo">Bring back what was there</button>';$('note').hidden=false;$('undo').onclick=()=>{S=had;$('note').hidden=true;fill();};$('dob').focus();};
$('fresh').onclick=$('mine').onclick=fresh;
$('save').onclick=()=>put('retirement-plan.json',M.save(S),'application/json');
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{S=M.open(await f.text());$('note').textContent='Opened your saved plan.';fill();}catch(x){$('note').textContent=/damaged|saved|large|version/.test(x.message)?x.message:'That saved plan couldn’t be opened.';}$('note').hidden=false;e.target.value='';};
$('buying').onchange=e=>{buying=e.target.checked;if(buying)$('yearly').open=true;if(R)render();};
$('csv').onclick=()=>{if(!R)return;const c=cols(),q=v=>'"'+String(v??'Unknown').replace(/"/g,'""')+'"';put('retirement-years.csv',[[`Yearly amounts ${basis()}`],c.map(x=>x[0]),...R.years.map(y=>c.map(x=>{const v=x[1](y);return typeof v==='number'?Math.round(v):v;}))].map(r=>r.map(q).join(',')).join('\r\n'),'text/csv');};
$('pdf').onclick=async()=>{if(!R)return;$('pdf').disabled=true;try{await put('retirement-report.pdf',await pdf(),'application/pdf');}catch{$('dl').textContent='The report couldn’t be made. Try again.';}$('pdf').disabled=false;};
// Installing. Only the hosted copy carries a manifest, so the preview never offers it.
if(document.querySelector('link[rel=manifest]')){
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 const inApp=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
 const apple=/iPhone|iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;let ask=null;
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('install').hidden=false;});
 addEventListener('appinstalled',()=>{$('install').hidden=true;});
 if(apple&&!inApp)$('install').hidden=false;
 $('install').onclick=async()=>{if(ask){ask.prompt();await ask.userChoice;ask=null;$('install').hidden=true;}else{$('note').textContent='To install, tap the Share button in your browser, then “Add to Home Screen”.';$('note').hidden=false;$('note').scrollIntoView({block:'center'});}};
}
let wide=0;const watch=new ResizeObserver(()=>{const w=$('right').clientWidth;if(R&&w!==wide){wide=w;income();savings();}});
const start=d=>{if(d?.S)try{S=M.open(M.save(d.S));}catch{}fill();watch.observe($('right'));};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({S}));
if(hot?.ready)hot.ready(start);else start(hot?.data);
window.PlannerReport=pdf;
}
