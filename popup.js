const $ = id => document.getElementById(id);
let cfg, busy = false;
function render() {
  if (!cfg?.rules) return;
  $("enabled").checked = cfg.enabled;
  $("brand-icon").src = cfg.enabled ? "icons/shield-48.png" : "icons/shield-paused-48.png";
  $("enabled").disabled = busy;
  $("count").textContent = cfg.rules.filter(r=>r.active).length + " / " + cfg.rules.length + " active";
  const query = $("search").value.toLowerCase();
  const list = $("list"), scroll = list.scrollTop; list.replaceChildren();
  for (const rule of cfg.rules.filter(r => r.keyword.toLowerCase().includes(query))) {
    const row = document.createElement("div"); row.className = "rule";
    const label = document.createElement("label"); label.className="rule-label";
    const text = document.createElement("span"); text.textContent = rule.keyword;
    const box = document.createElement("input"); box.type="checkbox"; box.checked=rule.active; box.disabled=busy;
    box.addEventListener("change",() => send({type:"rule",id:rule.id,value:box.checked}));
    label.append(text,box); row.append(label);
    if (rule.source==="custom") {
      const remove=document.createElement("button"); remove.type="button"; remove.className="remove"; remove.textContent="×"; remove.title="Remove "+rule.keyword; remove.setAttribute("aria-label",remove.title);
      remove.addEventListener("click",()=>send({type:"remove",id:rule.id})); row.append(remove);
    }
    list.append(row);
  }
  list.scrollTop = scroll;
  $("status").textContent = cfg.error ? "File error; last valid rules retained: " + cfg.error : "";
}
async function send(message, quiet = false) {
  if (busy) return false;
  busy = true;
  try {
    const result = await chrome.runtime.sendMessage(message);
    if (result?.unavailable || !result?.rules) throw Error(result?.error || "Configuration unavailable");
    if (!quiet || JSON.stringify(result) !== JSON.stringify(cfg)) {cfg=result; render();}
    return true;
  } catch (e) {$("status").textContent = e.message; return false;}
  finally {busy=false; $("enabled").disabled=!cfg; for(const input of $("list").querySelectorAll("input")) input.disabled=false;}
}
$("enabled").onchange = e=>send({type:"setting",key:"enabled",value:e.target.checked});
$("search").oninput = render;
$("refresh").onclick = ()=>send({type:"config"});
$("reset").onclick = ()=>send({type:"reset"});
$("add-form").onsubmit = async e=>{
  e.preventDefault();
  const input=$("new-keywords"), value=input.value;
  if (!value.trim() || busy) return;
  $("add").disabled=true;
  $("add-status").textContent="";
  const before=cfg?.rules.length || 0;
  if (await send({type:"add",value})) {
    const added=cfg.rules.length-before;
    input.value=""; $("search").value=""; render(); $("list").scrollTop=0;
    $("add-status").textContent=added>0 ? "Added "+added+" keyword"+(added===1?"":"s")+".": "Existing keywords are now enabled.";
  }
  $("add").disabled=false; input.focus();
};
$("new-keywords").addEventListener("keydown", e=>{if(e.key==="Enter" && !e.shiftKey && !e.isComposing){e.preventDefault();$("add-form").requestSubmit();}});
send({type:"config"}); setInterval(()=>send({type:"config"},true),3000);
