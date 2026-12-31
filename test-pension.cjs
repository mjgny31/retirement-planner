const assert=require('node:assert/strict'),{estimate,cappedFas}=require('./dist/pension.js'),{project}=require('./dist/engine.js');
const p=()=>({dob:'1981-07-01',start:'2026-07',retire:'2036-07',pension:0,pensionSetup:{mode:'tier4',serviceNow:20,serviceRate:1,serviceOverride:null,fasMode:'entered',fas:150000}});
let count=0;const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);function test(n,fn){fn();count++;console.log('PASS '+n);}
test('55 with 30 years gives 60% and $90000',()=>{const r=estimate(p());near(r.annual,90000);near(r.monthly,7500);near(r.factor,.6);});
test('32 years gives 63%',()=>{const a=p();a.pensionSetup.serviceOverride=32;near(estimate(a).annual,94500);});
test('62 with 19 years uses exact one-sixtieth',()=>{const a=p();a.retire='2043-07';a.pensionSetup.serviceNow=2;a.pensionSetup.fas=120000;near(estimate(a).annual,38000);});
test('62 with 20 years receives 40%',()=>{const a=p();a.retire='2043-07';a.pensionSetup.serviceNow=3;a.pensionSetup.fas=120000;near(estimate(a).annual,48000);});
test('fractional service above 30 preserved',()=>{const a=p();a.pensionSetup.serviceOverride=30.5;near(estimate(a).annual,91125);});
test('29.9999 years not rounded into unreduced eligibility',()=>{const a=p();a.pensionSetup.serviceOverride=29.9999;near(estimate(a).ageFactor,.73);});
test('birthday after first day prevents premature age-55 eligibility',()=>{const a=p();a.dob='1981-07-02';assert.throws(()=>estimate(a),/age 55/);a.retire='2036-08';assert.equal(estimate(a).ageYears,55);});
test('Last full month before 62 carries a half-percent reduction',()=>{const a=p();a.pensionSetup.serviceNow=10;a.retire='2043-06';near(estimate(a).ageFactor,.995);a.retire='2043-07';assert.equal(estimate(a).ageYears,62);});
test('Tier 4 handbook percentages and monthly interpolation',()=>{
 const factors=[.73,.76,.79,.82,.85,.88,.94,1];
 for(let year=0;year<7;year++){
  for(let months=0;months<12;months++){
   const a=p(),date=new Date(Date.UTC(2036+year,6+months,1));
   a.retire=date.toISOString().slice(0,7);
   a.pensionSetup.serviceOverride=29;
   const expected=factors[year]+months*(factors[year+1]-factors[year])/12;
   near(estimate(a).annual,150000*.58*expected);
  }
 }
});
test('less than five years blocked at age 62',()=>{const a=p();a.retire='2043-07';a.pensionSetup.serviceNow=0;a.pensionSetup.serviceRate=0;a.pensionSetup.serviceOverride=4;assert.throws(()=>estimate(a),/five years/);});
test('official manual estimate bypasses restricted tier calculation',()=>{const a=p();a.pensionSetup.mode='manual';a.pension=70000;near(estimate(a).annual,70000);});
test('part-time service assumption and service override',()=>{const a=p();a.pensionSetup.serviceRate=.5;a.pensionSetup.serviceNow=25;near(estimate(a).service,30);a.pensionSetup.serviceOverride=31;near(estimate(a).service,31);});
test('salary forecast uses three consecutive growth assumptions',()=>{const a=p();a.pensionSetup.fasMode='forecast';a.pensionSetup.salary=100000;a.pensionSetup.salaryGrowth=3;near(estimate(a).fas,[7,8,9].reduce((s,t)=>s+100000*1.03**t,0)/3);});
test('short horizon assumes earlier raises matched',()=>{const a=p();a.start='2035-07';a.pensionSetup.serviceOverride=30;a.pensionSetup.fasMode='forecast';a.pensionSetup.salary=100000;a.pensionSetup.salaryGrowth=3;near(estimate(a).fas,[-2,-1,0].reduce((s,t)=>s+100000*1.03**t,0)/3);});
test('malformed values and unsupported modes blocked',()=>{const a=p();a.pensionSetup.serviceNow=NaN;assert.throws(()=>estimate(a));a.pensionSetup.mode='tier99';assert.throws(()=>estimate(a),/Unsupported/);});
test('legacy manual scenario still supported',()=>{const a=p();delete a.pensionSetup;a.pension=60000;near(estimate(a).annual,60000);});
test('projection uses derived pension rather than stale cached amount',()=>{const a={...p(),endAge:56,ss:0,ssStart:'2048-07',ssCola:0,spending:0,inflation:0,spouse:0,filing:'single',accounts:Array.from({length:7},()=>({balance:0,basis:0,contribution:0,return:0,withdrawal:0,from:60,to:95,index:false}))};near(project(a).find(r=>r.year===2037).pension,90000);});
test('9% raises trigger the two-year-average FAS limit',()=>{
 const r=cappedFas([100000,109000,118810,129502.9,141158.161]);
 near(r.included[0],114950);near(r.included[1],125295.5);near(r.included[2],136572.095);near(r.fas,125605.865);
 // The old unadjusted average would have overstated FAS by $4,217.822.
 assert.ok((118810+129502.9+141158.161)/3-r.fas>4217);
});
test('ordinary 3% raises remain unadjusted',()=>{
 const r=cappedFas([100000,103000,106090,109272.7,112550.881]);near(r.fas,(106090+109272.7+112550.881)/3);
});
test('salary cap uses preceding actual estimates, not recursively capped ones',()=>{
 const r=cappedFas([100,100,200,200,200]);near(r.included[0],110);near(r.included[1],165);near(r.included[2],200);
});
test('mid-school-year start counts only later July raises',()=>{
 const a=p();a.start='2033-01';a.pensionSetup.serviceOverride=30;a.pensionSetup.fasMode='forecast';a.pensionSetup.salary=100000;a.pensionSetup.salaryGrowth=3;near(estimate(a).fas,[1,2,3].reduce((s,t)=>s+100000*1.03**t,0)/3);
});
console.log(count+' pension tests passed');
