/* NYSTRS standard maximum benefits. Tier 4 monthly reductions follow RSS 603(i). */
(function(root){
function validNumber(n,min,max,label){if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error(label+' must be between '+min+' and '+max+'.');return n;}
function month(s){if(typeof s!=='string'||!/^\d{4}-\d{2}$/.test(s))throw Error('Complete the birth, projection, and retirement dates.');const[y,m]=s.split('-').map(Number);if(m<1||m>12||y<1900||y>2300)throw Error('Invalid date.');return y*12+m-1;}
// School years run July through June. Salary in each 12 months before retirement is built from
// school-year salaries, so a July retirement counts only raises actually worked.
function forecastSalaries(start,retire,salary,growth){
 const july=m=>Math.floor((m-6)/12);
 const raises=july(retire)-july(start),part=(((retire-6)%12)+12)%12/12;
 const at=k=>salary*Math.pow(1+growth/100,k);
 return [4,3,2,1,0].map(back=>part*at(raises-back)+(1-part)*at(raises-1-back));
}
// Each candidate salary is limited against the two preceding raw salaries.
// The five inputs represent two lookback years plus the candidate three-year window.
function cappedFas(salaries){
 if(!Array.isArray(salaries)||salaries.length!==5)throw Error('Five consecutive salary estimates are required.');
 salaries.forEach(v=>validNumber(v,0,1e9,'Salary'));
 const included=salaries.slice(2).map((v,i)=>Math.min(v,1.1*(salaries[i]+salaries[i+1])/2));
 return {included,fas:included.reduce((a,b)=>a+b,0)/3};
}
function estimate(p){
 const q=p.pensionSetup;if(!q||q.mode==='manual')return {mode:'manual',annual:validNumber(p.pension,0,1e6,'Annual pension'),note:'User-entered pension estimate; no benefit option adjustment calculated.'};
 if(!['tier4','tier5','tier6'].includes(q.mode))throw Error('Unsupported pension calculation mode.');
 if(typeof p.dob!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.dob)||isNaN(Date.parse(p.dob))||new Date(p.dob).toISOString().slice(0,10)!==p.dob)throw Error('Enter a valid birth date.');
 const tier=Number(q.mode.slice(-1));
 if(tier===5&&q.standardConfirmed!==true)throw Error('Confirm the standard Tier 5 membership and service assumptions, or enter an official estimate.');
 if(tier===6&&q.tier6Confirmed!==true)throw Error('Confirm the Tier 6 active-service and eligible salary assumptions, or enter an official estimate.');
 if(tier===6&&p.retire<'2026-11')throw Error('This Tier 6 estimate uses November 2026 rules for current and future retirement dates.');
 const start=month(p.start),retire=month(p.retire),born=month(p.dob.slice(0,7)),day=Number(p.dob.slice(8));
 if(retire<start)throw Error('Retirement must be on or after the projection start.');
 const months=retire-born-(day>1?1:0),ageYears=Math.floor(months/12),ageMonths=months%12;
 const serviceNow=validNumber(q.serviceNow,0,65,'Current credited service');const rate=validNumber(q.serviceRate,0,1,'Future service credit per year');
 const elapsed=(retire-start)/12,projectedService=serviceNow+elapsed*rate;
 const service=q.serviceOverride===null?projectedService:validNumber(q.serviceOverride,0,65,'Service at retirement');
 if(service>65)throw Error('Check total service credit.');if(service<serviceNow)throw Error('Service at retirement cannot be less than current credited service.');
 if(ageYears<55)throw Error('Automatic Tier '+tier+' estimates require retirement at age 55 or later. Use an official estimate for an unsupported situation.');
 if(service<5)throw Error('At least five years of credited service are required for this standard Tier '+tier+' estimate.');
 let fas,forecast=null,includedSalaries=null,lookbackSalaries=null;
 if(q.fasMode==='entered')fas=validNumber(q.fas,1,1e6,'Final average salary');
 else if(q.fasMode==='forecast'){
  const salary=validNumber(q.salary,1,1e6,'Current pensionable salary');const growth=validNumber(q.salaryGrowth,0,9,'Salary growth');
  // Within four years of retirement this assumes earlier raises matched the entered growth.
  const five=forecastSalaries(start,retire,salary,growth);
  forecast=five.slice(2);lookbackSalaries=five.slice(0,2);const adjusted=cappedFas(five);fas=adjusted.fas;includedSalaries=adjusted.included;
 }else throw Error('Choose an FAS method.');
 let factor=service<(tier===5?25:20)?service/60:service<=30?service*.02:.6+(service-30)*.015;
 // RSS 603(i): count full months retirement predates ages 62 and 60.
 // Age eligibility uses completed age; month-based reduction counts full months remaining.
 const monthsBefore62=Math.max(0,born+62*12-retire),monthsBefore60=Math.max(0,born+60*12-retire);
 let ageFactor=tier===5&&ageYears<62&&!(ageYears>=57&&service>=30)?1-Math.min(24,monthsBefore62)/180-monthsBefore60/240:1;
 if(tier===4 && service<30){
  const recentMonths=Math.min(24,monthsBefore62);
  ageFactor=1-recentMonths*0.005-monthsBefore60*0.0025;
 }
 if(tier===6){
  factor=service<20 ? service/60 : 0.35+(service-20)*0.02;
  const unreduced=ageYears>=63 || (ageYears>=58 && service>=30);
  // RSS 603(i)(3) gives a yearly rate only. A part month counts as a whole one, so the estimate errs low by at most 0.55%.
  if(!unreduced)ageFactor=1-(63*12-months)*0.065/12;
 }
 return {mode:q.mode,tier,annual:fas*factor*ageFactor,monthly:fas*factor*ageFactor/12,service,projectedService,serviceOverride:q.serviceOverride!==null,rate,elapsed,fas,forecast,includedSalaries,lookbackSalaries,factor,ageYears,ageMonths,ageFactor,ageReduction:1-ageFactor,note:(ageFactor<1?'Age-reduced':'Unreduced')+' Tier '+tier+' maximum benefit; excludes survivor-option reductions, loan adjustments; amounts shown are at retirement.'};
}
// NYSTRS September adjustments, beginning September 2001. EDN 532-a.
const publishedColas=[1.5,1,1.6,1,1.6,1.7,1.4,2,1,1.2,1.4,1.4,1,1,1,1,1.2,1.2,1,1,1.4,3,2.5,1.8,1.2,1.7];
function firstColaMonth(plan){
 const birth=month(plan.dob.slice(0,7)),retirement=month(plan.retire);
 return Math.min(Math.max(birth+62*12,retirement+60),Math.max(birth+55*12,retirement+120));
}
function colaSchedule(plan,end){
 const payments=new Map();
 if(plan.pensionSetup?.cola!==true)return payments;
 const first=firstColaMonth(plan);
 if(first<2001*12+8)throw Error('NYSTRS pension COLA projections require first eligibility in September 2001 or later.');
 const forecast=Math.min(3,Math.max(1,Math.ceil(plan.inflation*5)/10));
 let annualExtra=0;
 for(let m=first;m<=end;m++){
  if(m===first||m%12===8){
   const rateYear=Math.floor((m-8)/12);
   const rate=publishedColas[rateYear-2001]??forecast;
   annualExtra+=Math.min(18000,plan.pension+annualExtra)*rate/100;
  }
  payments.set(m,annualExtra/12);
 }
 return payments;
}
function colaDescription(plan){
 const first=firstColaMonth(plan);
 const date=new Date(Date.UTC(Math.floor(first/12),first%12,1)).toLocaleDateString('en-US',{year:'numeric',month:'long',timeZone:'UTC'});
 return 'Estimated NYSTRS pension COLAs start in '+date+'. Future rates use the plan inflation assumption as a proxy for March-to-March CPI. Each increase applies to up to $18,000 of the adjusted annual maximum pension.';
}
const api={estimate,forecastSalaries,cappedFas,colaSchedule,colaDescription};if(typeof module!=='undefined')module.exports=api;else root.PlannerPension=api;
})(globalThis);
