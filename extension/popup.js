const statusBox=document.getElementById("status");
const scanButton=document.getElementById("scan"),downloadButton=document.getElementById("download");
let latestCapture=null;
scanButton.addEventListener("click",async()=>{
 statusBox.textContent="Scanning the active tab…";downloadButton.disabled=true;
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id)throw new Error("No active browser tab found.");
  if(!(tab.url||"").startsWith("https://1xlite-44735.pro/"))throw new Error("Open your 1xBet page on 1xlite-44735.pro first.");
  const results=await chrome.scripting.executeScript({target:{tabId:tab.id},func:scanVisiblePage});
  latestCapture=results?.[0]?.result;if(!latestCapture)throw new Error("The page scan returned no data.");
  const m=latestCapture.marketCandidates||[];
  statusBox.textContent="Scan complete\nPage: "+latestCapture.page.title+"\nEvent ID: "+(latestCapture.page.eventId||"Not detected")+"\nVisible text blocks: "+latestCapture.visibleTextBlocks.length+"\nPossible player-market rows: "+m.length+"\n\n"+(m.length?m.slice(0,12).map(x=>x.text).join("\n"):"No likely market rows found. Expand Players' stats and scan again.")+"\n\nDownload the JSON so the parser can be tuned against the actual page structure.";
  downloadButton.disabled=false;
 }catch(e){statusBox.textContent="Scan failed: "+(e.message||String(e));}
});
downloadButton.addEventListener("click",()=>{
 if(!latestCapture)return;
 const blob=new Blob([JSON.stringify(latestCapture,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="parlay-machine-1xbet-capture-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
});
function scanVisiblePage(){
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none";};
 const clean=s=>(s||"").replace(/\s+/g," ").trim();
 const nodes=[...document.querySelectorAll("body *")].filter(el=>visible(el)&&el.children.length===0);
 const texts=[...new Set(nodes.map(el=>clean(el.innerText||el.textContent)).filter(t=>t&&t.length<=180))];
 const oddsPattern=/^(?:[1-9]\d?\.\d{2,3})$/;
 const candidates=[];
 for(const el of nodes){
  const t=clean(el.innerText||el.textContent);if(!oddsPattern.test(t))continue;
  let parent=el;for(let i=0;i<4&&parent.parentElement;i++)parent=parent.parentElement;
  const row=clean(parent.innerText||parent.textContent);
  if(row.length>=12&&row.length<=260&&!candidates.some(x=>x.text===row))candidates.push({text:row,decimalOdds:Number(t)});
 }
 const idMatch=location.href.match(/(?:^|\/)(\d{7,})(?:-|$)/);
 return {capturedAt:new Date().toISOString(),source:"visible_dom_scan",page:{url:location.href,title:document.title,eventId:idMatch?.[1]||null},
  marketTabs:texts.filter(t=>/players'? stats|including overtime|1st quarter|player props/i.test(t)).slice(0,30),
  visibleTextBlocks:texts.slice(0,1500),marketCandidates:candidates.slice(0,500),
  pageTextExcerpt:clean(document.body?.innerText||"").slice(0,30000),
  limitations:"Candidates are heuristic groupings, not verified structured markets. Confirm player, statistic, threshold, period and odds against the live sportsbook."};
}