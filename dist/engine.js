(function(root){
const pensionEngine=typeof module!=='undefined'?require('./pension.js'):root.PlannerPension;
const taxEngine=typeof module!=='undefined'?require('./tax.js'):root.PlannerTax;
const rmdEngine=typeof module!=='undefined'?require('./rmd.js'):root.PlannerRMD;
const types=['Pretax 403(b)','Roth 403(b)','Governmental pretax 457(b)','Roth 457(b)','Traditional IRA','Roth IRA','Individual brokerage'];
const month=s=>{if(!/^\d{4}-\d{2}$/.test(s))throw Error('Enter valid dates.');const[y,m]=s.split('-').map(Number);if(m<1||m>12||y<1900||y>2300)throw Error('Invalid month');return y*12+m-1;};
// Excluded inputs are retained in saved scenarios, but never enter validation or projection.
function selections(p){
 const f=p.features;
 if(f===undefined)return {pension:true,ss:true,investments:true,spending:true,accounts:Array(7).fill(true)};
 if(!f||['pension','ss','investments','spending'].some(k=>typeof f[k]!=='boolean')||!Array.isArray(f.accounts)||f.accounts.length!==7||f.accounts.some(v=>typeof v!=='boolean'))throw Error('Invalid feature selections.');
 if(f.taxes!==undefined&&typeof f.taxes!=='boolean')throw Error('Invalid tax selection');return f;
}
function effective(p){
 const f=selections(p),q={...p};
 if(!f.pension){q.pension=0;q.pensionSetup={mode:'manual'};q.pensionNote='Pension excluded';}
 if(!f.ss){q.ss=0;q.ssStart=p.start;q.ssCola=0;}
 if(!f.spending)q.spending=0;
 if(!Array.isArray(p.accounts)||p.accounts.length!==7)throw Error('Seven account slots required.');
 q.accounts=p.accounts.map((a,i)=>f.investments&&f.accounts[i]?{...a}:{balance:0,basis:0,contribution:0,return:0,withdrawal:0,from:18,to:110,index:false});
 if(!f.spending&&!q.accounts.some(a=>a.index))q.inflation=Number.isFinite(p.inflation)?p.inflation:0;
 if(!f.taxes){q.filing='single';q.spouse=0;}else if(q.filing==='single')q.spouse=0;
 return q;
}
function autoEnabled(p){return p.features?.investments===true&&p.features?.spending===true&&p.funding?.mode==='auto';}
function validate(p){const features=selections(p);p=effective(p);const e=[];if(features.investments&&!features.accounts.some(Boolean))e.push('Choose at least one investment account, or turn off investment accounts.');try{pensionEngine.estimate(p);}catch(err){e.push(err.message);}const ck=(v,min,max,n)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)e.push(n+': enter a number between '+min+' and '+max+'.');};
try{month(p.start);month(p.retire);month(p.ssStart);month(p.dob.slice(0,7));if(month(p.retire)<month(p.start))e.push('Retirement must not precede the projection start.');if(isNaN(Date.parse(p.dob))||new Date(p.dob).toISOString().slice(0,10)!==p.dob)e.push('Enter a valid birth date.');const age=(month(p.start)-month(p.dob.slice(0,7)))/12;if(month(p.retire)>month(p.dob.slice(0,7))+(p.endAge+1)*12-1)e.push('Retirement must fall within the projection.');if(age<18||age>100||age>=p.endAge)e.push('Check birth date and ending age.');}catch{e.push('Complete all dates.');}
ck(p.endAge,50,110,'Ending age');if(!Number.isInteger(p.endAge))e.push('Ending age must be a whole number.');ck(p.pension,0,1e6,'Pension');ck(p.ss,0,20000,'Social Security');ck(p.ssCola,0,10,'Social Security COLA');ck(p.spending,0,1e6,'Monthly spending');ck(p.inflation,0,15,'Inflation');ck(p.spouse,0,1e7,'Spouse income');if(!['single','joint'].includes(p.filing))e.push('Unsupported filing status.');
if(features.taxes){const q=p.tax;if(!q)e.push('Complete the federal tax assumptions.');else {ck(q.growth,0,10,'Tax bracket growth');ck(q.spouseGrowth,0,10,'Spouse income growth');ck(q.pensionTaxable,0,100,'Pension taxable percentage');if(Number(p.start.slice(0,4))<2026)e.push('Federal tax estimates require a projection starting in 2026 or later.');if(p.filing==='joint'&&q.spouseDob&&(isNaN(Date.parse(q.spouseDob))||new Date(q.spouseDob).toISOString().slice(0,10)!==q.spouseDob))e.push('Enter a valid spouse birth date or leave it blank.');if(p.accounts.some((a,i)=>[1,3,5].includes(i)&&a.withdrawal>0)&&q.rothQualified!==true)e.push('Confirm that all planned Roth withdrawals qualify as tax-free, or turn off federal taxes.');}}
if(!Array.isArray(p.accounts)||p.accounts.length!==7)e.push('Seven accounts required.');else p.accounts.forEach((a,i)=>{for(const [key,label] of [['depositStart','first contribution month'],['depositEnd','last contribution month']]){
 if(a[key]){try{month(a[key]);}catch{e.push(types[i]+' '+label+': enter a valid month.');}}
}
if(a.depositStart&&a.depositEnd&&a.depositEnd<a.depositStart)e.push(types[i]+' last contribution month: choose a month on or after the first contribution.');
if(a.contribution>0 && a.depositStart && a.depositStart>=p.retire)e.push(types[i]+' first contribution month: choose a month before retirement or enter zero contributions.');
ck(a.balance,0,1e9,types[i]+' balance');ck(a.basis,0,1e9,types[i]+' Basis');ck(a.contribution,0,1e6,types[i]+' Contribution');ck(a.return,-90,30,types[i]+' Return');ck(a.withdrawal,0,1e7,types[i]+' Withdrawal');ck(a.from,18,110,types[i]+' Start age');ck(a.to,a.from,110,types[i]+' End age');if(typeof a.index!=='boolean')e.push('Invalid adjustment');if(i===6&&a.basis>a.balance)e.push('Brokerage basis above value is not supported in this prototype.');});if(p.funding&& !['manual','auto'].includes(p.funding.mode))e.push('Invalid withdrawal mode.');
if(autoEnabled(p)){const q=p.funding;if(!Array.isArray(q.ages)||q.ages.length!==7)e.push('Set each automatic withdrawal starting age.');else q.ages.forEach((v,i)=>{if(features.accounts[i])ck(v,18,110,types[i]+' automatic start age');});if(!Array.isArray(q.order)||q.order.length!==7||new Set(q.order).size!==7||q.order.some(i=>!Number.isInteger(i)||i<0||i>6))e.push('Use a unique withdrawal priority for every account.');if(p.rmd?.enabled&&p.rmd?.compare)e.push('Use manual mode for the earlier-withdrawal RMD comparison. Turn that comparison off to cover spending automatically.');if(features.taxes&&p.accounts.some((a,i)=>[1,3,5].includes(i)&&features.accounts[i]&&(a.balance>0||a.contribution>0))&&p.tax?.rothQualified!==true)e.push('Confirm qualified Roth withdrawals before automatic spending with federal taxes.');}
if(p.transition!==undefined&&(!p.transition||typeof p.transition.enabled!=='boolean'))e.push('Invalid retirement-year selection.');
if(p.transition?.enabled){const t=p.transition;for(const k of ['taxableWages','cashWages'])ck(t[k],0,1e7,'Retirement-year '+k);if(features.spending)ck(t.preSpending,0,1e7,'Pre-retirement living costs');if(p.retire.slice(5)==='01')e.push('The transition-year option is for retirement after January.');if(p.start>p.retire.slice(0,4)+'-01')e.push('To model the transition year, start the projection by January of the retirement year and use balances as of that start.');if(month(p.dob.slice(0,7))+(p.endAge+1)*12-1<Number(p.retire.slice(0,4))*12+11)e.push('Extend the projection through December of the retirement year to include the transition.');if(p.features?.ss&&p.ss>0&&p.ssStart.slice(0,4)<=p.retire.slice(0,4)&&t.ssConfirmed!==true)e.push('Confirm Social Security reflects any earnings-test withholding in the retirement year.');}
try{rmdEngine.validate(p);}catch(err){e.push(err.message);}if(e.length)throw Error(e.join('\n'));return p;}
function project(p,strategy=null){validate(p);const features=selections(p);p=effective(p);p={...p,pension:pensionEngine.estimate(p).annual};const start=month(p.start),ret=month(p.retire),ss=month(p.ssStart),born=month(p.dob.slice(0,7)),end=born+(p.endAge+1)*12-1;let ac=p.accounts.map(a=>({...a,value:a.balance,cost:a.basis,paid:0,firstDeposit:a.depositStart?month(a.depositStart):start,lastDeposit:a.depositEnd?month(a.depositEnd):ret-1}));const completed=[];let priorYearBalances=ac.map(a=>a.value),cash=0;const auto=autoEnabled(p);
const cola=pensionEngine.colaSchedule(p,end);
for(let ys=start;ys<=end;ys=Math.floor(ys/12)*12+12){
 const ye=Math.min(Math.floor(ys/12)*12+11,end),opening=ac.map(a=>({...a}));
 const checkTiming=features.spending && ys>=ret && ye-ys===11;
 function run(rates){ac=opening.map(a=>({...a}));const rows=new Map();
 const real={cola:0,pension:0,ss:0,spending:0,withdrawals:Array(7).fill(0),discountSum:0};
for(let m=ys;m<=ye;m++){const y=Math.floor(m/12);if(!rows.has(y))rows.set(y,{rmdRequired:rmdEngine.annual(p,y,priorYearBalances),rmdTopups:Array(7).fill(0),strategyWithdrawals:Array(7).fill(0),rmdDue:0,rmdAdded:0,rmdShortfall:0,strategyExtra:0,year:y,age:Math.floor((y*12+11-born)/12),months:0,retiredMonths:0,ssBeforeRetirement:0,pension:0,ss:0,spending:0,gain:0,requested:0,unmet:0,withdrawals:Array(7).fill(0),balances:Array(7).fill(0),contributions:0});const r=rows.get(y);r.lastMonth=m;if(m===ret)r.atRetire=ac.map(a=>({value:a.value,paid:a.paid}));r.age=Math.floor((m-born)/12);r.months++;const retired=m>=ret;
 const factor=Math.pow(1+p.inflation/100,(m-start)/12);
 const extra=cola.get(m)??0;
 const pension=retired?p.pension/12+extra:0;
 r.pensionCola=(r.pensionCola??0)+extra;real.cola+=extra/factor;
 const spending=retired?p.spending*factor:0;
 const benefit=m>=ss?p.ss*Math.pow(1+p.ssCola/100,Math.floor((m-ss)/12)):0;
 if(retired)r.retiredMonths++;else r.ssBeforeRetirement+=benefit;
 r.pension+=pension;r.spending+=spending;r.ss+=benefit;
 real.pension+=pension/factor;real.spending+=spending/factor;real.ss+=benefit/factor;
 real.discountSum+=1/factor;

ac.forEach((a,i)=>{const c=!retired && m>=a.firstDeposit && m<=a.lastDeposit ? a.contribution/12 : 0;a.value=Math.max(0,a.value*Math.pow(1+(retired?a.later??a.return:a.return)/100,1/12)+c);if(i===6)a.cost+=c;a.paid+=c;r.contributions+=c;const first=born+Math.round(a.from*12),last=born+Math.round((a.to+1)*12)-1;const scheduled=!auto&&retired&&m>=first&&m<=last?a.withdrawal/12*(a.index?Math.pow(1+p.inflation/100,(m-Math.max(ret,first))/12):1):0;const extra=strategy&&i===strategy.account&&y>=strategy.startYear&&y<=strategy.endYear?strategy.annual/12:0;const automatic=auto&&retired&&m>=born+Math.round(p.funding.ages[i]*12)?rates[i]:0;const requested=scheduled+extra+automatic;const w=Math.min(a.value,requested);const actualExtra=Math.max(0,w-Math.min(a.value,scheduled));r.strategyWithdrawals[i]+=actualExtra;r.strategyExtra+=actualExtra;if(i===6&&a.value>0){const b=w*a.cost/a.value;r.gain+=w-b;a.cost=Math.max(0,a.cost-b);}a.value=Math.max(0,a.value-w);r.requested+=requested;r.unmet+=auto?0:requested-w;r.withdrawals[i]+=w;real.withdrawals[i]+=w/factor;r.balances[i]=a.value;});
if(m%12===11){ac.forEach((a,i)=>{const need=Math.max(0,r.rmdRequired[i]-r.withdrawals[i]),topup=Math.min(a.value,need);a.value-=topup;r.withdrawals[i]+=topup;real.withdrawals[i]+=topup/factor;r.rmdTopups[i]=topup;r.rmdAdded+=topup;r.rmdShortfall+=need-topup;r.balances[i]=a.value;});}
if(checkTiming){
 // These running totals include only cash received through the current month.
 const available=cash+r.pension+r.ss+r.withdrawals.reduce((sum,value)=>sum+value,0);
 const deficit=r.spending-available;
 if(deficit>=0.01){
  r.timingGap??={firstMonth:m,peakMonth:m,peakAmount:0};
  if(deficit>r.timingGap.peakAmount+0.000001){
   r.timingGap.peakMonth=m;
   r.timingGap.peakAmount=deficit;
  }
 }
}
r.rmdDue=r.rmdRequired.reduce((a,b)=>a+b,0);
}
const r=[...rows.values()][0];r.transition=p.transition?.enabled===true&&r.year===Number(p.retire.slice(0,4))&&r.months===12;
r.wageCash=r.transition?p.transition.cashWages:0;r.taxableWages=r.transition?p.transition.taxableWages:0;r.preSpending=r.transition&&features.spending?p.transition.preSpending:0;r.spending+=r.preSpending;
r.income=r.wageCash+r.pension+r.ss+r.withdrawals.reduce((a,b)=>a+b,0);
 // With part-year accounting, benefits paid before retirement belong to the working months.
 if(p.partialYears===true&&!r.transition)r.income-=r.ssBeforeRetirement;
r.gap=features.spending?r.income-r.spending:null;r.assets=r.balances.reduce((a,b)=>a+b,0);r.realAssets=r.assets/Math.pow(1+p.inflation/100,(r.lastMonth-start)/12);
 // Include earlier realized losses when determining whether this year's tax is supported.
 const taxed=taxEngine.apply([...completed.map(x=>({...x})),r],p).at(-1);
 taxed.realFlows=real;
 return {row:taxed,accounts:ac.map(a=>({...a}))};
 }
 const counted=r=>p.partialYears===true?r.retiredMonths>0:r.months===12&&(r.retiredMonths===12||r.transition);
 const rates=Array(7).fill(0);let result=run(rates);let status=auto?'Not estimated: partial year or before retirement':'Manual schedule';
 if(auto&&counted(result.row)){
  if(result.row.gap===null)status='Not estimated: federal tax needs review';
  else {
   status='Spending covered';let unsupported=false;
   for(const i of p.funding.order){if(result.row.gap+cash>=-.005)break;if(!features.accounts[i])continue;
    // A level monthly rate, paid only in eligible months. Higher priorities are used first.
    rates[i]=1e12;const maximum=run(rates);
    if(maximum.row.gap===null){rates[i]=0;unsupported=true;break;}
    if(maximum.row.gap+cash<0){result=maximum;continue;}
    let lo=0,hi=1e12;
    for(let k=0;k<64;k++){const mid=(lo+hi)/2;rates[i]=mid;const candidate=run(rates);if(candidate.row.gap===null){unsupported=true;break;}if(candidate.row.gap+cash<0)lo=mid;else hi=mid;}
    if(unsupported)break;rates[i]=hi;result=run(rates);
   }
   if(unsupported){rates.fill(0);result=run(rates);status='Not estimated: potential brokerage loss needs review';}
   else if(result.row.gap+cash<-.01)status='Shortfall: eligible accounts insufficient';
  }
 }
 // Keep adding to the brokerage account in retirement, only from money left over that year and only up to the amount entered.
 const keep=p.accounts[6],extra=keep.keep===true&&counted(result.row)&&result.row.gap>0?Math.min(result.row.gap,keep.contribution*result.row.retiredMonths/12):0;
 result.row.reinvested=extra;
 if(extra>0){const r=result.row,a=result.accounts[6];a.value+=extra;a.cost+=extra;r.balances[6]+=extra;r.assets+=extra;r.realAssets=r.assets/Math.pow(1+p.inflation/100,(r.lastMonth-start)/12);}
 result.row.fundingStatus=status;completed.push(result.row);ac=result.accounts;priorYearBalances=ac.map(a=>a.value);
 if(counted(result.row)&&result.row.gap!==null)cash=Math.max(0,cash+result.row.gap-extra);
}
return rmdEngine.cashLedger(completed,p);}
const api={types,month,validate,project,selections,effective,autoEnabled};if(typeof module!=='undefined')module.exports=api;else root.Planner=api;
})(globalThis);
