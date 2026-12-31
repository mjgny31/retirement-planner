/* Federal planning estimate: 2026 regular income tax + NIIT. See TAX_REVIEW.md. */
(function(root){
const tables={single:{limits:[12400,50400,105700,201775,256225,640600],standard:16100,aged:2050,zero:49450,capital:545500,niit:200000},joint:{limits:[24800,100800,211400,403550,512450,768700],standard:32200,aged:1650,zero:98900,capital:613700,niit:250000}};
// Rev. Proc. 2026-35 (tax year 2027). Used when a plan sets tax.baseYear to 2027.
const tables2027={single:{limits:[12800,52025,109125,208325,264550,661375],standard:16600,aged:2100,zero:51050,capital:563200,niit:200000},joint:{limits:[25600,104050,218250,416650,529100,793650],standard:33200,aged:1700,zero:102100,capital:633600,niit:250000}};
function ordinaryTax(income,limits){let tax=0,previous=0;const rates=[.1,.12,.22,.24,.32,.35,.37];[...limits,Infinity].forEach((limit,i)=>{tax+=Math.max(0,Math.min(income,limit)-previous)*rates[i];previous=limit;});return tax;}
function taxableSS(benefits,other,filing){const base=filing==='joint'?32000:25000,band=filing==='joint'?12000:9000,excess=Math.max(0,other+benefits/2-base);return Math.min(benefits*.85,Math.min(benefits*.5,Math.min(excess,band)*.5)+Math.max(0,excess-band)*.85);}
function aged(dob,year){return !!dob&&dob<=String(year-64)+'-01-01';} // IRS day-before-birthday convention
function estimate({ordinary=0,gains=0,ss=0,filing='single',year=2026,dob,spouseDob='',growth=0,seniorEligible=false,baseYear=2026}){
 const base=baseYear===2027&&year>=2027?2027:2026,t=(base===2027?tables2027:tables)[filing];if(!t||year<2026||gains<-.005)throw Error('Unsupported tax case');
 const scale=Math.pow(1+growth/100,year-base),limits=t.limits.map(n=>n*scale),gain=Math.max(0,gains);
 const taxableBenefits=taxableSS(ss,ordinary+gain,filing),agi=ordinary+gain+taxableBenefits;
 const seniors=Number(aged(dob,year))+(filing==='joint'?Number(aged(spouseDob,year)):0);
 const standard=(t.standard+t.aged*seniors)*scale;
 const senior=seniorEligible&&year<=2028?seniors*Math.max(0,6000-.06*Math.max(0,agi-(filing==='joint'?150000:75000))):0;
 const taxable=Math.max(0,agi-standard-senior),capitalTaxable=Math.min(gain,taxable),ordinaryTaxable=taxable-capitalTaxable;
 const zero=Math.min(capitalTaxable,Math.max(0,t.zero*scale-ordinaryTaxable));
 const fifteen=Math.min(capitalTaxable-zero,Math.max(0,t.capital*scale-Math.max(ordinaryTaxable,t.zero*scale)));
 const capitalTax=fifteen*.15+(capitalTaxable-zero-fifteen)*.2;
 const ordinaryAmount=ordinaryTax(ordinaryTaxable,limits);
 const regular=Math.min(ordinaryAmount+capitalTax,ordinaryTax(taxable,limits));
 const niit=.038*Math.min(gain,Math.max(0,agi-t.niit));
 return {total:regular+niit,regular,niit,agi,taxable,taxableSS:taxableBenefits,standard,senior,ordinaryTaxable,capitalTaxable};
}
function apply(rows,p){const q=p.tax,enabled=p.features?.taxes===true;let lossSeen=false;
 return rows.map(r=>{
  r.federalTax=null;r.netIncome=null;r.householdTax=null;r.taxableIncome=null;r.taxableSS=null;r.taxStatus=enabled?'Not estimated':'Excluded';
  if(!enabled)return r;
  if(r.gain<-.005)lossSeen=true;
  // Part-year retirement: annualize the retirement months, then take their share of the tax.
  const whole=r.months===12&&(r.retiredMonths===12||r.transition),part=!whole&&p.partialYears===true&&r.retiredMonths>0,k=part?12/r.retiredMonths:1;
  if(!whole&&!part)r.taxStatus='Not estimated: partial year or before retirement';
  else if(lossSeen)r.taxStatus='Not estimated: capital loss/carryover needs review';
  else {
   const spouse=p.filing==='joint'?p.spouse*Math.pow(1+q.spouseGrowth/100,r.year-Number(p.start.slice(0,4))):0;
   const common={filing:p.filing,year:r.year,dob:p.dob,spouseDob:q.spouseDob,growth:q.growth,seniorEligible:q.seniorEligible,baseYear:q.baseYear};
   const total=estimate({...common,ordinary:spouse+k*((r.taxableWages||0)+r.pension*q.pensionTaxable/100+r.withdrawals[0]+r.withdrawals[2]+r.withdrawals[4]),gains:k*r.gain,ss:k*(r.ss-(part?r.ssBeforeRetirement:0))});
   const baseline=estimate({...common,ordinary:spouse});
   r.federalTax=Math.max(0,total.total-baseline.total)/k;r.householdTax=total.total;r.taxableIncome=total.taxable;r.taxableSS=total.taxableSS;r.netIncome=r.income-r.federalTax;r.taxStatus=part?'Estimated (part year)':'Estimated';
  }
  r.gap=p.features.spending&&r.netIncome!==null?r.netIncome-r.spending:null;return r;
 });
}
const api={estimate,taxableSS,ordinaryTax,aged,apply};if(typeof module!=='undefined')module.exports=api;else root.PlannerTax=api;
})(globalThis);
