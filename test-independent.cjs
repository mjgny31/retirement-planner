// Independent check: whole-year cases written straight from the statute, against the full app path.
const M=require('./dist/model.js');let n=0,worst=0;const now=new Date(2026,11,31);
const cut={4:(a,s)=>a>=62||s>=30?0:Math.min(2,62-a)*.06+Math.max(0,60-a)*.03,5:(a,s)=>a>=62||a>=57&&s>=30?0:Math.min(2,62-a)/15+Math.max(0,60-a)/20,6:(a,s)=>a>=63||a>=58&&s>=30?0:(63-a)*.065};
const pct={4:s=>s<20?s/60:Math.min(s,30)/50+Math.max(0,s-30)*3/200,5:s=>s<25?s/60:Math.min(s,30)/50+Math.max(0,s-30)*3/200,6:s=>s<20?s/60:.35+(s-20)/50};
for(const tier of [4,5,6])for(let age=55;age<=70;age++)for(const at of [5,12,19,19.5,20,24,25,29,29.9,30,31.5,36])for(const mode of ['salary','today','projected'])for(const g of [0,3]){
 const s=M.blank(now),Y=2036,years=10; if(at<years+0&&at!==5&&at!==5)continue;
 Object.assign(s,{dob:(Y-age)+'-07-01',retire:Y+'-07',tier:'tier'+tier,service:at-years,growth:g,spending:3000,endAge:95});if(at<years){s.service=null;s.serviceAtRetire=at;}
 let fas;if(mode==='salary'){s.salary=100000;fas=[7,8,9].reduce((t,k)=>t+100000*(1+g/100)**k,0)/3;}else{s.fasMode='entered';s.fasKind=mode;s.fas=100000;s.fasFor=s.retire;fas=mode==='today'?100000*(1+g/100)**9:100000;}
 const want=fas*pct[tier](at)*(1-cut[tier](age,at)),got=M.run(s),err=Math.abs(got.estimate.annual-want);worst=Math.max(worst,err);n++;
 const y=got.years.find(r=>r.n===12);if(err>.01||Math.abs(y.pension-want)>400&&age<60)throw Error([tier,age,at,mode,g,want,got.estimate.annual,y.pension].join());
}
// Money in = money out: every year, sources less tax less spending equals the change in cash plus the shortfall.
let k=0;for(let i=0;i<150;i++){const r=(a,b)=>a+(b-a)*((i*7919%1000*(1+k%13)+k++*37)%1000)/1000,s=M.blank(now);
 Object.assign(s,{dob:Math.round(r(1968,1990))+'-0'+Math.ceil(r(.1,9))+'-1'+Math.floor(r(0,9)),tier:'tier'+Math.round(r(4,6)),service:r(5,25),salary:r(60000,180000),growth:r(0,5),ss:r(0,4000),ssAge:Math.round(r(62,70)),spending:r(3000,11000),inflation:r(0,5),filing:i%3?'single':'joint',spouseIncome:i%3?null:r(0,120000)});
 s.retire=Math.max(2028,Number(s.dob.slice(0,4))+Math.round(r(56,66)))+'-0'+Math.ceil(r(.1,9));for(const a of [0,2,4,5,6])if(r(0,1)>.4)Object.assign(s.accounts[a],{on:true,balance:r(0,600000),contribution:r(0,20000),return:r(0,8)});
 const R=M.run(s);let cash=0;for(const y of R.years){if(y.short===null)throw Error('unknown '+i);const net=y.pension+y.ss+y.draw-y.tax-y.spending,want=Math.max(0,cash+net);if(Math.abs(want-y.cash)>.1||Math.abs(Math.max(0,-(cash+net))-y.short)>.1||y.assets<-.01)throw Error(['cash',i,y.year,want,y.cash,y.short].join());cash=y.cash;}
}
console.log(n+' pension cases, largest difference $'+worst.toFixed(6)+'; 150 random plans balance every year');
