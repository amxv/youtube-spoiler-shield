const test = require("node:test"), assert = require("node:assert/strict");
const {normalize,parse,effective,matcher} = require("../rules.js");
test("case-insensitive literal substring, unicode, punctuation",()=> {
  const m=matcher(effective(parse({keywords:["Doomsday","Spider-Man","a.b"]})).rules);
  assert(m("AVENGERS: DOOMSDAY")); assert(m("Spider—Man")); assert(m("doo\u200bmsday")); assert(m("a.b")); assert(!m("axb")); assert(!m("unrelated"));
});
test("deduplication, file defaults and explicit overrides",()=> {
  const rules=parse({keywords:["Marvel","MARVEL",{keyword:"Doom",enabled:false}]});
  assert.equal(rules.length,2); assert(!matcher(effective(rules).rules)("Doom"));
  const m=matcher(effective(rules,{disabled:["marvel"],enabledRules:["doom"]}).rules);
  assert(m("Doom")); assert(!m("Marvel"));
});
test("invalid file fails rather than silently clearing rules",()=> {
  assert.throws(()=>parse({})); assert.throws(()=>parse({keywords:[null]})); assert.throws(()=>parse({keywords:[" "]}));
});
test("master switch and legacy thumbnail setting ignored",()=> {
  const x=effective(parse({keywords:["Doom"]}),{enabled:false,thumbnails:true}); assert(!x.enabled); assert(!Object.hasOwn(x,"thumbnails"));
});
test('popup additions merge with file, reenable duplicates, and remove custom only',()=>{
  const {addKeywords,removeKeyword}=require('../rules.js');
  const file=parse({keywords:['Avengers',{keyword:'Doom',enabled:false}]});
  let prefs=addKeywords(file,{disabled:['avengers']},' AVENGERS, Doom\nCoffee Beans\ncoffee beans');
  let result=effective(file,prefs).rules;
  assert.equal(result.length,3); assert(result.every(r=>r.active));
  assert.equal(result[0].source,'custom'); assert.equal(result[0].keyword,'Coffee Beans');
  assert.throws(()=>removeKeyword(file,prefs,'avengers'));
  prefs=removeKeyword(file,prefs,'coffee beans'); assert.equal(effective(file,prefs).rules.length,2);
  assert.throws(()=>addKeywords(file,prefs,' , '));
});
test('example keyword file is valid and keeps ambiguous terms disabled',()=>{
  const preset=require('../keywords.example.json');
  const rules=effective(parse(preset)).rules;
  const matches=matcher(rules);
  for (const title of ['Avengers trailer','Doomsday reaction','Marvel interview','Robert Downey clips']) assert(matches(title),title);
  for (const title of ['Doom Eternal gameplay','Linux desktop tutorial','Football match review']) assert(!matches(title),title);
  assert.equal(rules.find(r=>r.id==='doom').active,false);
});
