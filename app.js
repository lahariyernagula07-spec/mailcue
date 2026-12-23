
const DEFAULT_CATEGORIES = ["Customer Support","Billing","Technical Issue","HR","Vendor","Sales","Security","General"];
const ROUTES = {"Customer Support":"Customer Success Queue","Billing":"Finance Operations","Technical Issue":"IT Service Desk","HR":"People Operations","Vendor":"Procurement","Sales":"Sales Desk","Security":"Security Operations","General":"Operations Triage"};
const RULES = [
 ["Security", /\b(phish|suspicious login|compromis|data exposure|breach|malware|unauthori[sz]ed access)\b/i],
 ["Billing", /\b(invoice|refund|payment|billing|charge|credit note|purchase price)\b/i],
 ["HR", /\b(leave|payroll|interview|employment|employee|recruit|salary|onboarding)\b/i],
 ["Vendor", /\b(vendor|supplier|purchase order|shipment|delivery schedule|contract renewal)\b/i],
 ["Sales", /\b(quotation|quote|pricing|product demo|demonstration|sales|prospect)\b/i],
 ["Technical Issue", /\b(outage|portal|login error|integration|deployment|server|api|bug|technical|system down)\b/i],
 ["Customer Support", /\b(order|replacement|customer|account update|delivery status|complaint)\b/i]
];
let emails=[], filtered=[], selectedId=null, categories=[...DEFAULT_CATEGORIES];
const $=s=>document.querySelector(s);
function classify(e){
 const text=e.subject+" "+e.body;
 for(const [cat,re] of RULES) if(re.test(text) && categories.includes(cat)) return cat;
 return categories.includes("General")?"General":categories[0];
}
function extract(e){
 const text=e.body+" "+e.subject;
 const refs=[...text.matchAll(/\b(?:MC|REF|CASE|INV|PO)-?\d{0,4}-?\d{3,8}\b/gi)].map(x=>x[0]);
 const dates=[...text.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(x=>x[0]);
 const action=(text.match(/\b(?:please|request(?:ing)?|need to|kindly)\s+[^.!?]{3,100}/i)||[])[0]||"Review the message and confirm the requested next step.";
 const sender=e.sender_name || ((text.match(/(?:this is|from)\s+([A-Z][a-z]+ [A-Z][a-z]+)/)||[])[1]||"Not detected");
 return {name:sender,dates:[...new Set(dates)],reference:refs[0]||"Not detected",action:action.trim()};
}
function urgency(e){
 const t=e.subject+" "+e.body, reasons=[]; let score=0;
 const high=[[/\burgent\b|\basap\b|\bimmediately\b/i,"Contains urgent / ASAP / immediately language",3],
 [/today|deadline today|blocking our operations/i,"Mentions a same-day deadline or operational blocker",2],
 [/compromis|data exposure|suspicious login|service is down/i,"Potential security or service-impacting incident",3]];
 const med=[[/follow-up|update soon|advise/i,"Requests a follow-up or timely update",1]];
 const low=[[/no rush|when convenient|for your reference|next week/i,"Explicitly indicates low time pressure",-2]];
 for(const [re,msg,n] of [...high,...med,...low]) if(re.test(t)){score+=n; reasons.push(msg);}
 if(reasons.length===0) reasons.push("No explicit urgency signals found; defaulted to routine priority.");
 return {level:score>=3?"High":score>=1?"Medium":"Low",score,reasons};
}
function recommend(cat,u){
 const route=ROUTES[cat]||"Operations Triage";
 return {route,next:u.level==="High"?"Assign immediately; acknowledge receipt and set an owner.":u.level==="Medium"?"Add to the relevant queue and respond within the standard service window.":"Queue for normal processing; respond when capacity allows."};
}
function render(){
 const q=$("#search").value.toLowerCase(), c=$("#categoryFilter").value, u=$("#urgencyFilter").value;
 filtered=emails.filter(e=>(!q||(e.subject+" "+e.body+" "+e.sender_name+" "+e.email_id).toLowerCase().includes(q))&&(!c||e.predicted_category===c)&&(!u||e.urgency.level===u));
 $("#emailRows").innerHTML=filtered.map(e=>`<tr data-id="${e.email_id}" class="${e.email_id===selectedId?'selected':''}"><td>${e.received_at.replace("T"," ")}</td><td><b>${esc(e.sender_name)}</b><small>${esc(e.sender_email)}</small></td><td>${esc(e.subject)}</td><td>${esc(e.predicted_category)}</td><td><span class="pill ${e.urgency.level.toLowerCase()}">${e.urgency.level}</span></td></tr>`).join("");
 $("#count").textContent=`${filtered.length} of ${emails.length} emails`;
 document.querySelectorAll("#emailRows tr").forEach(tr=>tr.onclick=()=>selectEmail(tr.dataset.id));
 if(selectedId && emails.some(e=>e.email_id===selectedId)) showDetail(emails.find(e=>e.email_id===selectedId));
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function selectEmail(id){selectedId=id;render();}
function showDetail(e){
 const x=e.extracted, rec=e.recommendation;
 $("#detail").innerHTML=`<div class="detail-head"><div><div class="eyebrow">${e.email_id} · ${e.thread_id}</div><h2>${esc(e.subject)}</h2><p>${esc(e.sender_name)} · ${esc(e.sender_email)} · ${e.received_at.replace("T"," ")}</p></div><span class="pill ${e.urgency.level.toLowerCase()}">${e.urgency.level} urgency</span></div>
 <div class="detail-grid"><div class="field"><label>Predicted category</label><strong>${esc(e.predicted_category)}</strong></div><div class="field"><label>Recommended route</label><strong>${esc(rec.route)}</strong></div><div class="field"><label>Extracted name</label><strong>${esc(x.name)}</strong></div><div class="field"><label>Reference number</label><strong>${esc(x.reference)}</strong></div><div class="field"><label>Dates found</label><strong>${x.dates.length?x.dates.join(", "):"Not detected"}</strong></div><div class="field"><label>Requested action</label><strong>${esc(x.action)}</strong></div></div>
 <div class="reason"><h3>Why this urgency was predicted</h3><ul>${e.urgency.reasons.map(r=>`<li>${esc(r)}</li>`).join("")}</ul><p><b>Suggested next step:</b> ${esc(rec.next)}</p></div>
 <div class="message"><h3>Message</h3><p>${esc(e.body)}</p></div>
 <div class="thread"><h3>Related emails · ${e.thread_id}</h3>${emails.filter(a=>a.thread_id===e.thread_id).map(a=>`<button class="thread-link" data-id="${a.email_id}">${esc(a.email_id)} — ${esc(a.subject)}</button>`).join("")}</div>`;
 document.querySelectorAll(".thread-link").forEach(b=>b.onclick=()=>selectEmail(b.dataset.id));
}
function metrics(){
 const labelled=emails.filter(e=>e.labelled), correct=labelled.filter(e=>e.predicted_category===e.ground_truth_category).length;
 const acc=labelled.length?100*correct/labelled.length:0;
 $("#accuracy").textContent=acc.toFixed(1)+"%"; $("#labelledCount").textContent=`${labelled.length} labelled emails`;
 $("#accuracyBar").style.width=acc+"%";
 const errors={}; labelled.filter(e=>e.predicted_category!==e.ground_truth_category).forEach(e=>{const k=`${e.ground_truth_category} → ${e.predicted_category}`;errors[k]=(errors[k]||0)+1;});
 const top=Object.entries(errors).sort((a,b)=>b[1]-a[1]).slice(0,6);
 $("#errors").innerHTML=top.length?top.map(([k,v])=>`<li><span>${esc(k)}</span><b>${v}</b></li>`).join(""):"<li>No misclassifications in the labelled subset.</li>";
 $("#correctCount").textContent=`${correct} correct / ${labelled.length}`;
}
function setupCategories(){
 $("#categoryFilter").innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join("");
 $("#categoryConfig").value=categories.join(", ");
}
function loadData(data){
 emails=data.map(e=>{e.predicted_category=classify(e);e.extracted=extract(e);e.urgency=urgency(e);e.recommendation=recommend(e.predicted_category,e.urgency);return e;});
 selectedId=emails[0]?.email_id; setupCategories(); metrics(); render();
}
fetch("sample_emails.json").then(r=>r.json()).then(loadData).catch(()=>{$("#emailRows").innerHTML="<tr><td colspan='5'>Could not load sample_emails.json. Run through a local web server.</td></tr>";});
$("#search").addEventListener("input",render); $("#categoryFilter").addEventListener("change",render); $("#urgencyFilter").addEventListener("change",render);
$("#applyCategories").onclick=()=>{const next=[...new Set($("#categoryConfig").value.split(",").map(x=>x.trim()).filter(Boolean))];if(!next.length){alert("Enter at least one category.");return;}categories=next;emails.forEach(e=>{e.predicted_category=classify(e);e.recommendation=recommend(e.predicted_category,e.urgency);});setupCategories();metrics();render();};
$("#resetCategories").onclick=()=>{categories=[...DEFAULT_CATEGORIES];emails.forEach(e=>{e.predicted_category=classify(e);e.recommendation=recommend(e.predicted_category,e.urgency);});setupCategories();metrics();render();};
$("#export").onclick=()=>{const blob=new Blob([JSON.stringify(emails,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="mailcue-analysis.json";a.click();URL.revokeObjectURL(a.href);};
