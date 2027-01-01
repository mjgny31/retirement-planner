/* Owner-only Uniform Lifetime RMD estimates. See RMD_REVIEW.md. */
(function(root){
const pretax=[0,2,4],divisors=[27.4,26.5,25.5,24.6,23.7,22.9,22,21.1,20.2,19.4,18.5,17.7,16.8,16,15.2,14.4,13.7,12.9,12.2,11.5,10.8,10.1,9.5,8.9,8.4,7.8,7.3,6.8,6.4,6,5.6,5.2,4.9,4.6,4.3,4.1,3.9,3.7,3.5,3.4];
function age(dob){const y=Number(dob.slice(0,4));if(y>=1960)return 75;if(y>=1951)return 73;/* 1959: final regulations reserve the year; Pub. 590-B and the 2024 proposed rule use 73. */throw Error('Automatic RMDs support birth years from 1951 on.');}
function firstYear(p){return Number(p.dob.slice(0,4))+age(p.dob);}
function enabled(p){return p.features?.investments===true&&p.rmd?.enabled===true;}
function validate(p){if(!enabled(p))return;const year=firstYear(p),startYear=Number(p.start.slice(0,4));if(p.rmd.uniformConfirmed!==true)throw Error('Confirm the supported RMD account and beneficiary conditions.');
 if(Number(p.retire.slice(0,4))>=year)throw Error('This RMD prototype requires retirement before the first RMD year. Later-retirement rules need a separate review.');
 if(startYear>=year&&p.start.slice(5)!=='01')throw Error('An RMD-age projection must start in January, using opening balances equal to the prior December 31 values.');
}
function annual(p,year,balances){if(!enabled(p)||year<firstYear(p))return Array(7).fill(0);const d=divisors[year-Number(p.dob.slice(0,4))-72];if(!d)throw Error('RMD age outside the supported table.');return balances.map((v,i)=>pretax.includes(i)?v/d:0);}
function cashLedger(rows,p){let cash=0;const on=p.features?.spending===true;return rows.map(r=>{r.cashReserve=null;r.cashUsed=null;r.unfundedSpending=null;r.trackedAssets=null;if(!on||r.gap===null||!(p.partialYears===true?r.retiredMonths>0:r.months===12&&(r.retiredMonths===12||r.transition)))return r;const used=Math.min(cash,Math.max(0,-r.gap));cash=Math.max(0,cash+r.gap-(r.reinvested||0));r.cashReserve=cash;r.cashUsed=used;r.unfundedSpending=Math.max(0,-r.gap-used);r.trackedAssets=r.assets+cash;return r;});}
function warnings(p,rows){const out=[];if(!enabled(p)&&p.features?.investments)out.push('Automatic RMDs are excluded. Manual withdrawals may not meet future requirements.');
 if(rows.some(r=>r.rmdShortfall>.005))out.push('Some required withdrawals could not be funded from the modeled account. Review the RMD shortfall column.');
 if(rows.some(r=>r.rmdDue>0&&r.months<12))out.push('A partial final year does not reach the December RMD top-up. Its full annual requirement is shown for context only.');
 const born=Number(p.dob.slice(0,4));
 if(rows.some(r=>r.year-born<=59&&r.withdrawals[4]>0))out.push('Traditional IRA withdrawals at or before age 59 need a 59½/exception review. Additional tax is not calculated.');
 if(rows.some(r=>r.year-born<=59&&r.withdrawals[0]>0))out.push('Early 403(b) withdrawals need plan-access and penalty-exception review. The age-55 separation exception depends on the employer/plan and separation year; it does not transfer to an IRA.');
 if(rows.some(r=>r.year-born<=59&&r.withdrawals[2]>0))out.push('Governmental 457(b): verify plan access and whether the balance includes rollovers from an IRA or other plan; rollover amounts can have different early-distribution treatment.');
 if(rows.some(r=>[1,3,5].some(i=>r.withdrawals[i]>0)))out.push('Roth qualification, five-year rules and contribution/conversion ordering are not independently verified.');
 return out;
}
function compare(p,project){if(!enabled(p))throw Error('Enable automatic RMDs before running the comparison.');const q=p.rmd,year=firstYear(p),end=year-1,i=q.account;
 if(!pretax.includes(i)||!p.features.accounts[i])throw Error('Select an included pretax account under “Pretax account to reduce,” or turn off the earlier-withdrawal comparison.');
 const earliest=Math.max(Number(p.start.slice(0,4))+(p.start.slice(5)==='01'?0:1),Number(p.retire.slice(0,4))+(p.retire.slice(5)==='01'?0:1));
 if(!Number.isInteger(q.startYear)||q.startYear<earliest||q.startYear>end)throw Error('Comparison withdrawals must start in a full retirement calendar year before '+year+'. Earliest supported year: '+earliest+'.');
 if(!Number.isFinite(q.target)||q.target<0||q.target>1e9)throw Error('Enter a target balance from $0 to $1 billion.');
 if(!p.features.spending)throw Error('Include a spending estimate so unspent withdrawals can be tracked in the comparison.');
 const base=project(p),at=rows=>rows.find(r=>r.year===end&&r.months===12);
 if(!at(base)||!base.some(r=>r.year===year&&r.months===12))throw Error('Extend the projection through the full first RMD year ('+year+') for this comparison.');
 const run=amount=>project(p,{account:i,startYear:q.startYear,endYear:end,annual:amount});
 let lo=0,hi=1;const initial=at(base).balances[i];
 if(initial>q.target+.005){while(at(run(hi)).balances[i]>q.target+.005&&hi<1e12)hi*=2;if(hi>=1e12)throw Error('Target cannot be solved within the supported range.');for(let k=0;k<55;k++){const mid=(lo+hi)/2;if(at(run(mid)).balances[i]>q.target+.005)lo=mid;else hi=mid;}}
 else hi=0;
 const annual=Math.ceil(hi*100)/100,alternative=run(annual);
 return {base,alternative,annual,firstYear:year,deadline:end,account:i,startYear:q.startYear,target:q.target,baseBalance:initial,targetBalance:at(alternative).balances[i],alreadyMet:initial<=q.target+.005};
}
const api={age,firstYear,enabled,validate,annual,cashLedger,warnings,compare};if(typeof module!=='undefined')module.exports=api;else root.PlannerRMD=api;
})(globalThis);
