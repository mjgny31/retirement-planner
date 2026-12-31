const assert=require('node:assert/strict'),{project,validate}=require('./dist/engine.js');
const base=()=>({dob:'1970-01-01',start:'2030-01',retire:'2031-01',endAge:62,pension:0,ss:0,ssStart:'2037-01',ssCola:0,spending:0,inflation:0,spouse:0,filing:'single',accounts:Array.from({length:7},()=>({balance:0,basis:0,contribution:0,return:0,withdrawal:0,from:60,to:95,index:false}))});
let tests=0;function t(name,fn){fn();console.log('PASS '+name);tests++;}function near(a,b){assert.ok(Math.abs(a-b)<.01,`${a} != ${b}`);}
t('12 monthly returns equal annual return',()=>{const p=base();p.accounts[0].balance=100000;p.accounts[0].return=6;near(project(p)[0].assets,106000);});
t('Contributions at 0% and retirement cutoff',()=>{const p=base();p.accounts[0].balance=100000;p.accounts[0].contribution=12000;const r=project(p);near(r[0].assets,112000);near(r[1].contributions,0);});
t('Separate inclusive deposit windows stop at retirement',()=>{const p=base();p.retire='2030-07';Object.assign(p.accounts[2],{contribution:12000,depositStart:'2030-03',depositEnd:'2030-04'});Object.assign(p.accounts[5],{contribution:6000,depositStart:'2030-05',depositEnd:'2030-12'});const rows=project(p);near(rows[0].balances[2],2000);near(rows[0].balances[5],1000);near(rows[1].contributions,0);p.accounts[2].depositEnd='2030-02';assert.throws(()=>validate(p),/457.*last contribution month/);});
t('Proportional brokerage basis',()=>{const p=base();p.retire=p.start;p.accounts[6]={...p.accounts[6],balance:100000,basis:60000,withdrawal:10000};const r=project(p)[0];near(r.gain,4000);near(r.assets,90000);});
t('Depletion caps withdrawals and records unmet amount',()=>{const p=base();p.retire=p.start;p.accounts[0].balance=5000;p.accounts[0].withdrawal=10000;const r=project(p)[0];near(r.assets,0);near(r.withdrawals[0],5000);near(r.unmet,5000);});
t('July retirement gives six pension months',()=>{const p=base();p.retire='2030-07';p.pension=90000;const r=project(p)[0];near(r.pension,45000);assert.equal(r.retiredMonths,6);});
t('Social Security claim timing and anniversary COLA',()=>{const p=base();p.ssStart='2030-07';p.ss=1000;p.ssCola=2;const r=project(p);near(r[0].ss,6000);near(r[1].ss,12120);});
t('No withdrawals before specified age',()=>{const p=base();p.retire=p.start;p.accounts[0].balance=100000;p.accounts[0].withdrawal=12000;p.accounts[0].from=61;const r=project(p);near(r[0].withdrawals[0],0);near(r[1].withdrawals[0],12000);});
t('Inflation compounds monthly for spending',()=>{const p=base();p.retire=p.start;p.spending=5000;p.inflation=3;const r=project(p);near(r[1].spending/r[0].spending,1.03);});
t('No negative balances even with negative returns',()=>{const p=base();p.retire=p.start;p.accounts[0].balance=100;p.accounts[0].withdrawal=10000;p.accounts[0].return=-50;assert.ok(project(p).every(r=>r.assets>=0));});
t('Invalid and missing input blocked',()=>{const p=base();p.pension=NaN;assert.throws(()=>validate(p));p.pension=0;p.retire='2200-01';assert.throws(()=>validate(p));});
t('Scenario JSON round trip preserves results',()=>{const p=base();assert.deepEqual(project(p),project(JSON.parse(JSON.stringify(p))));});
console.log(`${tests} tests passed`);
