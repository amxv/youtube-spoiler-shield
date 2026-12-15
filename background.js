importScripts("rules.js");
let reading;
async function readRules() {
  if (reading) return reading;
  reading = (async () => {
    try {
      const response = await fetch(chrome.runtime.getURL("keywords.json") + "?v=" + Date.now(), {cache:"no-store"});
      if (!response.ok) throw Error("Cannot read keywords.json");
      const rules = ShieldRules.parse(await response.json());
      const old = (await chrome.storage.local.get("lastRules")).lastRules;
      if (JSON.stringify(old) !== JSON.stringify(rules)) await chrome.storage.local.set({lastRules:rules});
      return {rules, error:null};
    } catch(e) {
      const {lastRules} = await chrome.storage.local.get("lastRules");
      return {rules:lastRules || [], error:String(e.message || e), unavailable:!lastRules};
    }
  })().finally(() => {reading = null;});
  return reading;
}
async function config() {
  const data = await readRules();
  const {prefs} = await chrome.storage.local.get("prefs");
  return {...ShieldRules.effective(data.rules, prefs), error:data.error, unavailable:data.unavailable};
}
let writeQueue = Promise.resolve();
function change(message) {
  const task = writeQueue.then(async () => {
    let {prefs = {}} = await chrome.storage.local.get("prefs");
    if (message.type === "setting" && message.key === "enabled") prefs[message.key] = !!message.value;
    if (message.type === "rule" && typeof message.id === "string") {
      const disabled = new Set(prefs.disabled || []), enabled = new Set(prefs.enabledRules || []);
      disabled.delete(message.id); enabled.delete(message.id);
      (message.value ? enabled : disabled).add(message.id);
      prefs.disabled = [...disabled]; prefs.enabledRules = [...enabled];
    }
    if (message.type === "add" || message.type === "remove") {
      const data = await readRules();
      if (data.unavailable) throw Error("Keyword file unavailable.");
      prefs = message.type === "add" ? ShieldRules.addKeywords(data.rules,prefs,message.value) : ShieldRules.removeKeyword(data.rules,prefs,message.id);
    }
    if (message.type === "reset") {delete prefs.disabled; delete prefs.enabledRules;}
    await chrome.storage.local.set({prefs});
    return config();
  });
  writeQueue = task.catch(() => {});
  return task;
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  const task = message?.type === "config" ? config() : ["setting","rule","reset","add","remove"].includes(message?.type) && sender.url?.startsWith(chrome.runtime.getURL("")) ? change(message) : null;
  if (!task) return;
  task.then(reply, e => reply({error:String(e), unavailable:true}));
  return true;
});

function updateIcon(prefs={}) {
  const suffix = prefs.enabled === false ? "-paused" : "";
  const path = Object.fromEntries([16,32,48,128].map(n=>[n,"icons/shield"+suffix+"-"+n+".png"]));
  chrome.action.setIcon({path}).catch(()=>{});
  chrome.action.setTitle({title:prefs.enabled===false?"Spoiler Shield — paused":"Spoiler Shield — active"}).catch(()=>{});
}
chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local" && changes.prefs) updateIcon(changes.prefs.newValue);});
chrome.storage.local.get("prefs").then(({prefs})=>updateIcon(prefs)).catch(()=>{});
