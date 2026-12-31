const assert=require('node:assert/strict');
const {colaSchedule}=require('./dist/pension');
const month=(year,m)=>year*12+m-1;
const p={dob:'1964-09-01',retire:'2021-09',pension:72000,pensionSetup:{cola:true},inflation:2};
function check(plan,y,m,amount){
 const values=colaSchedule(plan,month(y,m));
 assert.ok(Math.abs((values.get(month(y,m))??0)-amount)<1e-8);
}
check(p,2026,8,0);
check(p,2026,9,25.5);
check({...p,pension:12000},2026,9,17);
check({...p,pension:12000},2027,9,(204+122.04)/12);
check({...p,pensionSetup:{}},2027,9,0);
const july={...p,dob:'1971-01-01',retire:'2026-07'};
check(july,2032,12,0);
check(july,2033,1,15);
check(july,2033,9,30);
check({...july,inflation:2.01},2033,1,16.5);
check({...july,inflation:10},2033,1,45);
check({...july,inflation:0},2033,1,15);
check({...july,dob:'1981-07-01'},2036,7,15);
console.log('NYSTRS COLA benchmarks passed.');
