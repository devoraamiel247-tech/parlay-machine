const statusBox=document.getElementById("status");
const scanButton=document.getElementById("scan"),downloadButton=document.getElementById("download");
let latestCapture=null;
scanButton.addEventListener("click",async()=>{
 statusBox.textContent="Opening player-stat markets and scanning…";scanButton.disabled=true;downloadButton.disabled=true;
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id)throw new Error("No active browser tab found.");
  if(!(tab.url||"").startsWith("https://1xlite-44735.pro/"))throw new Error("Open your 1xBet NBA event page first.");
  const results=await chrome.scripting.executeScript({target:{tabId:tab.id},func:automatedScan});
  latestCapture=results?.[0]?.result;if(!latestCapture)throw new Error("The page scan returned no data.");
  const m=latestCapture.marketCandidates||[];
  statusBox.textContent="Scan complete\nPlayer-stat categories opened: "+latestCapture.expansion.opened+"\nCategories already open: "+latestCapture.expansion.alreadyOpen+"\nOdds selections detected: "+m.length+"\n\n"+(m.length?m.slice(0,18).map(x=>x.text+" | odds "+x.decimalOdds).join("\n"):"No clear player-market rows were detected. Some markets may require additional loading.")+"\n\nDownload the JSON for verification and parser improvements.";
  downloadButton.disabled=false;
 }catch(e){statusBox.textContent="Scan failed: "+(e.message||String(e));}
 finally{scanButton.disabled=false;}
});
downloadButton.addEventListener("click",()=>{
 if(!latestCapture)return;
 const blob=new Blob([JSON.stringify(latestCapture,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="parlay-machine-1xbet-capture-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
});
async function automatedScan(){
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const clean=s=>(s||"").replace(/\s+/g," ").trim();
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none";};
 const isMarketHeading=t=>/players?.*players'? stats|players'? stats.*players?/i.test(t)&&t.length<150;
 const candidates=[...document.querySelectorAll("button,[role='button'],summary,[aria-expanded],a,div")].filter(el=>{
  if(!visible(el))return false;
  const t=clean(el.innerText||el.textContent);
  return isMarketHeading(t)&&t.length>12;
 });
 const clickTargets=[],seen=new Set();
 for(const el of candidates){
  let target=el.closest("button,[role='button'],summary,[aria-expanded]");
  if(!target){
   let p=el;for(let i=0;i<3&&p.parentElement;i++){p=p.parentElement;if(p.matches("div")&&p.querySelector("svg,[class*='arrow'],[class*='chevron']")){target=p;break;}}
  }
  if(!target||!visible(target))continue;
  const t=clean(target.innerText||target.textContent);
  if(!isMarketHeading(t)||t.length>150)continue;
  if(seen.has(target))continue;seen.add(target);clickTargets.push(target);
 }
 let opened=0,alreadyOpen=0;
 for(const target of clickTargets){
  const state=target.getAttribute("aria-expanded");
  if(state==="true"){alreadyOpen++;continue;}
  if(state==="false"||state===null){
   target.click();opened++;await sleep(180);
  }
 }
 await sleep(900);
 const leaves=[...document.querySelectorAll("body *")].filter(el=>visible(el)&&el.children.length===0);
 const texts=[...new Set(leaves.map(el=>clean(el.innerText||el.textContent)).filter(t=>t&&t.length<=220))];
 const oddsPattern=/^(?:[1-9]\\d?\\.\\d{2,3})$/;
 const markets=[],seenRows=new Set();
 for(const el of leaves){
  const priceText=clean(el.innerText||el.textContent);if(!oddsPattern.test(priceText))continue;
  let best="";
  let parent=el;
  for(let depth=0;depth<7&&parent.parentElement;depth++){
   parent=parent.parentElement;
   const candidate=clean(parent.innerText||parent.textContent);
   if(candidate.length>=12&&candidate.length<=360){best=candidate;if(/points?|rebounds?|assists?|3pt|three.?point|steals?|blocks?|turnovers?|players?/i.test(candidate))break;}
  }
  if(!best||seenRows.has(best+"|"+priceText))continue;
  seenRows.add(best+"|"+priceText);
  markets.push({text:best,decimalOdds:Number(priceText),selectionText:clean(el.parentElement?.innerText||priceText)});
 }
 const idMatch=location.href.match(/(?:^|\/)(\d{7,})(?:-|$)/);
 return {capturedAt:new Date().toISOString(),source:"automated_visible_dom_scan",page:{url:location.href,title:document.title,eventId:idMatch?.[1]||null},
  expansion:{headingsFound:clickTargets.length,opened,alreadyOpen},
  marketCandidates:markets.slice(0,1500),oddsSelections:markets.slice(0,1500),marketTabs:texts.filter(t=>/players'? stats|including overtime|1st quarter/i.test(t)).slice(0,100),
  visibleTextBlocks:texts.slice(0,3000),pageTextExcerpt:clean(document.body?.innerText||"").slice(0,50000),
  limitations:"The extension automatically opens visible player-stat accordions and reads rendered page content. Markets that the sportsbook has not loaded or that require separate navigation may not be captured. Verify extracted player, stat, line, period and odds."};
}