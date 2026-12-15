(() => {
  const normalize = value => String(value ?? "").normalize("NFKC").toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "").replace(/[\s\p{Pd}]+/gu, " ").trim();
  function parse(input) {
    if (!input || !Array.isArray(input.keywords)) throw Error("keywords must be an array");
    const seen = new Set(), result = [];
    for (const item of input.keywords) {
      const word = typeof item === "string" ? item : item?.keyword;
      if (typeof word !== "string" || !normalize(word)) throw Error("Each keyword must be a non-empty string");
      const id = normalize(word);
      if (seen.has(id)) continue;
      seen.add(id);
      result.push({id, keyword: word.trim(), enabled: typeof item === "string" || item.enabled !== false});
    }
    return result;
  }
  function merge(rules, prefs = {}) {
    const fileIds = new Set(rules.map(r => r.id));
    const custom = parse({keywords: prefs.customKeywords || []});
    return [...custom.filter(r => !fileIds.has(r.id)).map(r => ({...r, source:"custom"})), ...rules.map(r => ({...r, source:"file"}))];
  }
  function addKeywords(rules, prefs, value) {
    if (typeof value !== "string" || value.length > 100000) throw Error("Enter a keyword or a list of keywords (up to 100,000 characters).");
    const entries = value.split(/[,\n\r]+/).map(s=>s.trim()).filter(s=>normalize(s));
    const incoming = parse({keywords:entries});
    if (!incoming.length) throw Error("Enter at least one keyword.");
    const fileIds = new Set(rules.map(r=>r.id));
    const custom = new Map(parse({keywords:prefs.customKeywords || []}).map(r=>[r.id,r.keyword]));
    const disabled = new Set(prefs.disabled || []), enabled = new Set(prefs.enabledRules || []);
    for (const rule of incoming) {
      if (!fileIds.has(rule.id) && !custom.has(rule.id)) custom.set(rule.id,rule.keyword);
      disabled.delete(rule.id); enabled.add(rule.id);
    }
    return {...prefs,customKeywords:[...custom.values()],disabled:[...disabled],enabledRules:[...enabled]};
  }
  function removeKeyword(rules,prefs,id) {
    if (rules.some(r=>r.id===id)) throw Error("File keywords can be disabled here or removed from keywords.json.");
    return {...prefs,customKeywords:(prefs.customKeywords || []).filter(word=>normalize(word)!==id),disabled:(prefs.disabled || []).filter(key=>key!==id),enabledRules:(prefs.enabledRules || []).filter(key=>key!==id)};
  }
  function effective(rules, prefs = {}) {
    const disabled = new Set(prefs.disabled || []), enabled = new Set(prefs.enabledRules || []);
    return { enabled: prefs.enabled !== false,
      rules: merge(rules,prefs).map(r => ({...r, active: enabled.has(r.id) || (!disabled.has(r.id) && r.enabled)})) };
  }
  function matcher(rules) {
    const words = rules.filter(r => r.active).map(r => r.id);
    return value => { const title = normalize(value); return words.some(word => title.includes(word)); };
  }
  globalThis.ShieldRules = { normalize, parse, effective, matcher, addKeywords, removeKeyword };
  if (typeof module !== "undefined") module.exports = globalThis.ShieldRules;
})();
