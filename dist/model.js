/* Turns the short form into a plan for the calculation engine, and its rows into plain answers. */
(function(root){
const node=typeof module!=='undefined';
const E=node?require('./engine.js'):root.Planner,P=node?require('./pension.js'):root.PlannerPension;
const pad=n=>String(n).padStart(2,'0');
const toMonth=i=>Math.floor(i/12)+'-'+pad(i%12+1);
const idx=s=>E.month(s);
const orderDefault=[2,0,6,4,1,3,5],agesDefault=[55,59.5,55,59.5,59.5,59.5,18];

function blank(now=new Date()){
 const y=now.getFullYear(),m=now.getMonth();
 return {v:13,name:'',example:false,start:y+'-'+pad(m+1),dob:'',retire:'',filing:'single',spouseIncome:null,
  tier:'',service:null,serviceYear:m>=6?y:y-1,serviceRate:1,serviceAtRetire:null,fasMode:'salary',salary:null,growth:3,fas:null,fasKind:'today',fasFor:'',pension:null,cola:true,pensionTaxable:100,
  ss:null,ssAge:67,ssBasis:'today',ssCola:null,spending:null,inflation:2.5,endAge:95,growthLater:null,
  taxes:true,taxGrowth:null,senior:true,spouseDob:'',spouseGrowth:0,rmd:true,
  draw:'auto',order:[...orderDefault],ages:[...agesDefault],
  accounts:Array.from({length:7},()=>({on:false,balance:0,contribution:0,return:5,basis:null,withdrawal:0,from:60,to:95,index:false,keep:false,depositStart:'',depositEnd:''})),
  transition:{enabled:false,taxableWages:null,cashWages:null,preSpending:null}};
}
function example(now=new Date()){
 const s=blank(now),y=now.getFullYear();
 Object.assign(s,{name:'Example teacher',example:true,dob:(y-46)+'-03-15',retire:(y+11)+'-07',tier:'tier4',service:19,salary:118000,ss:2600,spending:6200});
 Object.assign(s.accounts[0],{on:true,balance:140000,contribution:9000});
 Object.assign(s.accounts[5],{on:true,balance:35000,contribution:3000});
 return s;
}
// Credit from June 30 of the profile year to retirement. A school year is earned September through June.
function futureCredit(juneYear,retire){
 const m=idx(retire)-(juneYear*12+6);if(m<=0)return 0;
 return Math.floor(m/12)+Math.min(10,Math.max(0,m%12-2))/10;
}
function serviceAt(s,retire){
 if(s.serviceAtRetire!==null)return s.serviceAtRetire+(futureCredit(s.serviceYear,retire)-futureCredit(s.serviceYear,s.retire))*s.serviceRate;
 return s.service+futureCredit(s.serviceYear,retire)*s.serviceRate;
}
const isTier=s=>/^tier[456]$/.test(s.tier);
function ageAt(dob,month){const m=idx(month)-idx(dob.slice(0,7))-(Number(dob.slice(8))>1?1:0);return {years:Math.floor(m/12),months:m%12,total:m};}
const good=v=>typeof v==='number'&&Number.isFinite(v);
function missing(s){
 const out=[];
 if(!s.dob)out.push(['dob','your birth date']);
 if(!s.retire)out.push(['retireYear','when you plan to retire']);
 if(!s.tier)out.push(['tier','your NYSTRS tier']);
 else if(isTier(s)){
  if(s.serviceAtRetire===null&&!good(s.service))out.push(['service','your years of service credit']);
  if(s.fasMode==='salary'&&!good(s.salary))out.push(['salary','your current salary']);
  if(s.fasMode==='entered'&&!good(s.fas))out.push(['fas','your final average salary']);
 }else if(s.tier==='manual'&&!good(s.pension))out.push(['pension','your pension estimate']);
 if(!good(s.spending))out.push(['spending','what you expect to spend each month']);
 return out;
}
// Final average salary at a retirement date. An entered figure is either today's average or a projection
// for one date (fasFor). Either way, raises carry it to the date being modeled, inside the 10% limit.
function fasAt(s,retire){
 const level=(from,to)=>P.cappedFas(P.forecastSalaries(idx(from),idx(to),1,s.growth)).fas;
 if(s.fasKind==='projected'){const on=s.fasFor||s.retire;return on===retire?s.fas:s.fas*level(s.start,retire)/level(s.start,on);}
 const g=1+s.growth/100;return s.fas*level(s.start,retire)/P.cappedFas([-4,-3,-2,-1,0].map(k=>Math.pow(g,k))).fas;
}
function toPlan(s,retire=s.retire){
 const infl=s.inflation,ssCola=s.ssCola??infl,on=s.accounts.map(a=>a.on),any=on.some(Boolean),born=idx(s.dob.slice(0,7));
 const claim=born+Math.round(s.ssAge*12),ss=s.ss||0,years=Math.max(0,claim-idx(s.start))/12;
 const setup=isTier(s)?{mode:s.tier,cola:s.cola,standardConfirmed:true,tier6Confirmed:true,serviceNow:0,serviceRate:s.serviceRate,serviceOverride:Math.round(serviceAt(s,retire)*1e6)/1e6,
   fasMode:s.fasMode==='salary'?'forecast':'entered',fas:s.fasMode==='entered'?fasAt(s,retire):null,salary:s.salary,salaryGrowth:s.growth}:{mode:'manual',cola:s.cola&&s.tier==='manual'};
 const accounts=s.accounts.map((a,i)=>({balance:a.balance||0,basis:i===6?Math.min(a.basis??a.balance??0,a.balance||0):0,contribution:a.contribution||0,return:a.return??0,withdrawal:a.withdrawal||0,from:a.from,to:a.to,index:a.index,keep:i===6&&a.keep===true,later:s.growthLater,
   depositStart:a.depositStart&&a.depositStart<retire?a.depositStart:'',depositEnd:a.depositEnd||''}));
 accounts.forEach(a=>{if(a.depositStart&&a.depositEnd&&a.depositEnd<a.depositStart)a.contribution=0,a.depositStart=a.depositEnd='';});
 const birthYear=Number(s.dob.slice(0,4)),rmdYear=birthYear+(birthYear>=1960?75:73);
 let start=s.start;
 const rmdOk=birthYear>=1951&&Number(retire.slice(0,4))<rmdYear;
 if(s.rmd&&rmdOk&&Number(start.slice(0,4))>=rmdYear)start=start.slice(0,4)+'-01';
 return {alias:s.name,pensionNote:'',dob:s.dob,start,retire,endAge:s.endAge,filing:s.filing,spouse:s.spouseIncome||0,pension:s.pension||0,pensionSetup:setup,
  ss:s.ssBasis==='today'?ss*Math.pow(1+infl/100,years):ss,ssStart:toMonth(claim),ssCola,spending:s.spending||0,inflation:infl,partialYears:true,
  features:{pension:s.tier!=='none',ss:ss>0,investments:any,spending:true,taxes:s.taxes,accounts:on},
  tax:{growth:s.taxGrowth??infl,pensionTaxable:s.pensionTaxable,spouseDob:s.filing==='joint'?s.spouseDob:'',spouseGrowth:s.spouseGrowth,seniorEligible:s.senior,rothQualified:true,baseYear:2027},
  rmd:{enabled:s.rmd&&any&&rmdOk,uniformConfirmed:true,compare:false,account:null,startYear:null,target:0},
  funding:{mode:any?s.draw:'manual',order:[...s.order],ages:[...s.ages]},
  transition:s.transition.enabled&&retire===s.retire?{enabled:true,taxableWages:s.transition.taxableWages??0,cashWages:s.transition.cashWages??0,preSpending:s.transition.preSpending??0,ssConfirmed:true}:{enabled:false},accounts};
}
const sum=a=>a.reduce((x,y)=>x+y,0);
function run(s){
 const plan=toPlan(s),rows=E.project(plan),estimate=plan.features.pension?P.estimate(plan):null;
 const base=idx(plan.start),deflate=r=>Math.pow(1+plan.inflation/100,(r.lastMonth-base)/12);
 const years=rows.filter(r=>r.retiredMonths>0).map(r=>{
  const n=r.retiredMonths,short=r.unfundedSpending;
  return {year:r.year,age:r.age,n,k:deflate(r),avg:r.realFlows.spending>0?(r.spending-(r.preSpending||0))/r.realFlows.spending:Math.pow(1+plan.inflation/100,((r.year*12+6)-base)/12),
   pension:r.pension,ss:r.ss-(r.transition?0:r.ssBeforeRetirement),wages:r.wageCash||0,draw:sum(r.withdrawals),reserve:r.cashUsed||0,tax:r.federalTax,spending:r.spending,short,assets:r.assets,cash:r.cashReserve,left:r.assets+(r.cashReserve||0),status:r.fundingStatus,rmd:r.rmdDue,added:r.reinvested||0,transition:r.transition};
 });
 const known=years.filter(y=>good(y.short)),first=known.find(y=>y.short/y.n>=1)||null;
 const shortYears=known.filter(y=>y.short/y.n>=1);
 const opening=rows.find(r=>r.atRetire)?.atRetire||[];
 const atRetire=plan.accounts.flatMap((a,i)=>plan.features.investments&&plan.features.accounts[i]&&opening[i]?[{i,now:a.balance,paid:opening[i].paid,growth:opening[i].value-a.balance-opening[i].paid,value:opening[i].value}]:[]);
 // What happens to each account after that day. Growth is whatever the withdrawals and added money don't explain.
 const after=atRetire.map(a=>{const out=sum(rows.map(r=>r.retiredMonths?r.withdrawals[a.i]:0)),added=a.i===6?sum(years.map(y=>y.added)):0,end=rows.at(-1).balances[a.i];return {i:a.i,start:a.value,out,added,end,growth:end-a.value+out-added};});
 return {plan,rows,years,atRetire,after,estimate,unknown:years.length-known.length,first,shortYears,full:years.find(y=>y.n===12&&!y.transition)||years[0],last:years.at(-1),
  notices:root.PlannerRMD||node?(node?require('./rmd.js'):root.PlannerRMD).warnings(plan,rows):[]};
}
// Pension if retiring each July 1, in today's dollars, using the same salary and service assumptions.
function byAge(s,to=66){
 if(!isTier(s)||missing(s).length)return [];
 const born=idx(s.dob.slice(0,7)),out=[];
 const chosen=idx(s.retire),year0=Math.floor(chosen/12),m=chosen%12;
 for(let y=Math.floor(idx(s.start)/12);y<Math.floor(born/12)+to+2;y++){
  const retire=y+'-'+pad(m+1);if(idx(retire)<=idx(s.start))continue;
  const age=ageAt(s.dob,retire);if(age.years<55||age.years>to)continue;
  try{const r=P.estimate(toPlan(s,retire));out.push({retire,age:age.years,annual:r.annual,real:r.annual/Math.pow(1+s.inflation/100,(idx(retire)-idx(s.start))/12),factor:r.factor,ageFactor:r.ageFactor,service:r.service,chosen:y===year0});}catch{}
 }
 return out;
}
function variants(s){
 const list=[];const add=(label,change)=>{const t=structuredClone(s);try{change(t);list.push({label,result:run(t)});}catch{list.push({label,result:null});}};
 if(s.accounts.some(a=>a.on))add('Savings grow 2% less each year',t=>{t.accounts.forEach(a=>a.return=(a.return??0)-2);if(t.growthLater!==null)t.growthLater-=2;});
 add(`Inflation is ${Number((s.inflation+1).toFixed(2))}% a year, not ${s.inflation}%`,t=>{t.inflation+=1;});
 if(s.endAge<=105)add('You live 5 years longer',t=>{t.endAge+=5;});
 add('You spend $500 more a month',t=>{t.spending+=500;});
 // A pension typed in for one date says nothing about the next year's.
 if(s.tier!=='manual')add('You retire a year later',t=>{t.retire=(Number(t.retire.slice(0,4))+1)+t.retire.slice(4);if(t.serviceAtRetire!==null)t.serviceAtRetire=serviceAt(s,t.retire);t.transition.enabled=false;});
 return list;
}
// Why a plan misses its spending goal. 'chosen' means the member set withdrawals too low while the money was there.
// 'out' means savings (or income, with no savings) could not cover it.
function shortfall(r){
 const ys=r.shortYears;if(!ys.length)return null;
 const at=ys.map(y=>r.years.indexOf(y)),first=ys[0],last=ys.at(-1),f=r.plan.features;
 return {kind:f.investments&&r.plan.funding.mode==='manual'&&ys.every(y=>y.left>1000&&y.left>y.short*1.5)?'chosen':'out',
  first,last,count:ys.length,unbroken:at.at(-1)-at[0]+1===ys.length,toEnd:at.at(-1)===r.years.length-1,
  worst:ys.reduce((a,y)=>y.short/y.n>a.short/a.n?y:a)};
}
// Single changes that would each cover the goal in every year, tried by running the whole plan again.
function fixes(s){
 const out=[],works=change=>{const t=structuredClone(s);change(t);try{const r=run(t);return !r.unknown&&!r.first;}catch{return false;}};
 const taken=t=>t.accounts.filter(a=>a.on&&a.withdrawal>0);
 const raise=pct=>t=>taken(t).forEach(a=>{a.withdrawal=Math.ceil(a.withdrawal*(1+pct/100));});
 if(taken(s).length){
  let ok=0,no=0;for(const c of [10,25,50,100]){if(works(raise(c))){ok=c;break;}no=c;}
  if(ok){while(ok-no>1){const mid=(ok+no)>>1;if(works(raise(mid)))ok=mid;else no=mid;}out.push({id:'raise',pct:ok,apply:raise(ok)});}
  const index=t=>taken(t).forEach(a=>{a.index=true;});
  if(taken(s).some(a=>!a.index)&&works(index))out.push({id:'index',apply:index});
 }
 const auto=t=>{t.draw='auto';};if(works(auto))out.push({id:'auto',apply:auto});
 const goal=v=>t=>{t.spending=v;};let lo=0,hi=Math.ceil(s.spending/10);
 if(works(goal(0))){while(hi-lo>1){const mid=(lo+hi)>>1;if(works(goal(mid*10)))lo=mid;else hi=mid;}if(lo)out.push({id:'spend',spending:lo*10,apply:goal(lo*10)});}
 return out;
}
// Files saved by the earlier app (formats 1 to 12) hold an engine plan.
function fromOld(p){
 const s=blank();const q=p.pensionSetup||{mode:'manual'},f=E.selections(p),tax=p.tax||{};
 Object.assign(s,{name:p.alias||'',example:!!p.demo,start:p.start,dob:p.dob,retire:p.retire,filing:p.filing,spouseIncome:p.spouse,endAge:p.endAge,inflation:p.inflation,spending:p.spending,
  tier:!f.pension?'none':/^tier[456]$/.test(q.mode)?q.mode:'manual',pension:p.pension,cola:q.cola===true,pensionTaxable:tax.pensionTaxable??100,
  ss:f.ss?p.ss:0,ssAge:(idx(p.ssStart)-idx(p.dob.slice(0,7)))/12,ssBasis:'claim',ssCola:p.ssCola,
  taxes:f.taxes===true,taxGrowth:tax.growth??2.5,senior:tax.seniorEligible===true,spouseDob:tax.spouseDob||'',spouseGrowth:tax.spouseGrowth??0,rmd:p.rmd?.enabled===true,
  draw:p.funding?.mode??'manual'});
 if(isTier(s)){
  s.serviceYear=Number(p.start.slice(5))>=7?Number(p.start.slice(0,4)):Number(p.start.slice(0,4))-1;
  s.service=q.serviceNow;s.serviceRate=q.serviceRate??1;s.serviceAtRetire=q.serviceOverride??q.serviceNow+(idx(p.retire)-idx(p.start))/12*s.serviceRate;
  s.fasMode=q.fasMode==='forecast'?'salary':'entered';s.fas=q.fas;s.fasKind='projected';s.fasFor=p.retire;s.salary=q.salary;s.growth=q.salaryGrowth??3;
 }
 if(p.funding){s.order=[...p.funding.order];s.ages=[...p.funding.ages];}
 s.accounts=p.accounts.map((a,i)=>({on:f.investments&&f.accounts[i],balance:a.balance,contribution:a.contribution,return:a.return,basis:i===6?a.basis:null,withdrawal:a.withdrawal,from:a.from,to:a.to,index:a.index,keep:false,depositStart:a.depositStart||'',depositEnd:a.depositEnd||''}));
 if(p.transition)s.transition={enabled:p.transition.enabled===true,taxableWages:p.transition.taxableWages??null,cashWages:p.transition.cashWages??null,preSpending:p.transition.preSpending??null};
 return s;
}
function open(text){
 if(text.length>100000)throw Error('That file is too large to be a saved plan.');
 let d;try{d=JSON.parse(text);}catch{throw Error('That file is not a saved plan.');}
 if(!d||!['teacher-planner','ata-planner'].includes(d.format))throw Error('That file is not a saved plan.');
 const v=d.version;let s;
 if(v===13){
  const b=blank(),x=d.plan;if(!x||typeof x!=='object')throw Error('That saved plan is damaged.');s=b;
  for(const k of Object.keys(b))if(k in x&&(b[k]===null?x[k]===null||typeof x[k]==='number':typeof x[k]===typeof b[k]&&x[k]!==null))s[k]=x[k];
  if(!Array.isArray(s.accounts)||s.accounts.length!==7||!Array.isArray(s.order)||[...s.order].sort().join()!=='0,1,2,3,4,5,6'||!Array.isArray(s.ages)||s.ages.length!==7||s.ages.some(a=>!good(a)))throw Error('That saved plan is damaged.');
  s.accounts=s.accounts.map(a=>{const c=blank().accounts[0];for(const k of Object.keys(c))if(a&&k in a&&(c[k]===null?a[k]===null||typeof a[k]==='number':typeof a[k]===typeof c[k]))c[k]=a[k];return c;});
 if(!('fasKind' in x)){s.fasKind='projected';s.fasFor=s.retire;}
  if(!['today','projected'].includes(s.fasKind)||!['salary','entered'].includes(s.fasMode))throw Error('That saved plan is damaged.');
 }else if(Number.isInteger(v)&&v>=1&&v<=12&&d.scenario){s=fromOld(d.scenario);}
 else throw Error('That file was saved by a version this planner cannot open.');
 if(typeof s.name!=='string'||s.name.length>200)throw Error('That saved plan is damaged.');
 for(const k of ['dob','start','retire','fasFor'])if(s[k]&&!/^\d{4}-\d{2}(-\d{2})?$/.test(s[k]))throw Error('That saved plan is damaged.');
 if(!['','tier4','tier5','tier6','manual','none'].includes(s.tier))throw Error('That saved plan is damaged.');
 if(!missing(s).length)toPlan(s);
 return s;
}
const save=s=>JSON.stringify({format:'teacher-planner',version:13,plan:s},null,1);
const api={blank,fasAt,example,futureCredit,serviceAt,ageAt,missing,toPlan,run,byAge,variants,shortfall,fixes,open,save,fromOld,isTier};
if(node)module.exports=api;else root.PlannerModel=api;
})(globalThis);
