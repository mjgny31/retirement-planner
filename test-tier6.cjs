const assert = require('node:assert/strict');
const {estimate} = require('./dist/pension');
function plan(age, service, month=1) {
  return {dob:'1990-01-01',start:'2030-01',retire:(1990+age)+'-'+String(month).padStart(2,'0'),
    pensionSetup:{mode:'tier6',tier6Confirmed:true,fasMode:'entered',fas:100000,
      serviceNow:5,serviceRate:1,serviceOverride:service}};
}
function amount(p, expected) { assert.ok(Math.abs(estimate(p).annual-expected)<0.00001); }
amount(plan(55,30),26400);
amount(plan(57,30),33550);
amount(plan(58,30),55000);
amount(plan(58,29),35775);
amount(plan(62,20,12),35000*(1-.065/12));
amount(plan(63,20),35000);
amount(plan(63,15),25000);
amount(plan(63,32.5),60000);
assert.throws(()=>estimate(plan(54,30)),/55/);
const partial=plan(58,30);partial.dob='1990-01-15';
partial.retire='2047-02';amount(partial,55000*(1-6*.065));
partial.retire='2047-03';amount(partial,55000*(1-(6-1/12)*.065));
partial.retire='2048-02';amount(partial,55000);
const missing=plan(63,30);delete missing.pensionSetup.tier6Confirmed;
assert.throws(()=>estimate(missing),/Confirm/);
const forecast=plan(63,30);forecast.pensionSetup.fasMode='forecast';
Object.assign(forecast.pensionSetup,{salary:100000,salaryGrowth:0});amount(forecast,55000);
console.log('Tier 6 service, monthly age, confirmation and salary checks passed');
