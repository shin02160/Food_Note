import test from 'node:test';
import assert from 'node:assert/strict';
import { collections, dayStamp, matchVisitFilters, shiftMonth, visitFacts } from '../public/archive-model.js';

test('archive metrics deduplicate visits, sort ties and exclude unlinked place IDs',()=>{
  const records=[
    {id:'b',date:'2026-11-29',shopId:'p',revisit:'또 갈래'},
    {id:'c',date:'2026-11-28',shopId:'p',revisit:'보통'},
    {id:'a',date:'2026-11-29',shopId:'',revisit:''},
  ];
  const facts=visitFacts([...records,records[0]],[{id:'p',revisit:'또 갈래'}]);
  assert.deepEqual(facts.visits.map(visit=>visit.id),['a','b','c']);
  assert.equal(facts.ids.size,1);
  assert.equal(facts.repeat,1);
  assert.equal(facts.missing,1);
  assert.equal(facts.positivePlaces.length,1);
  assert.equal(facts.positive/facts.rated.length,0.5);
});
test('collection eligibility uses the representative rating and counts places once',()=>{
  const positive={id:'a',type:'일식',revisit:'또 갈래'};
  const neutral={id:'b',type:'일식',revisit:'보통'};
  assert.deepEqual(collections([positive,neutral],[])[0].places,[positive]);
});
test('visit predicates cannot be satisfied by two separate visits',()=>{
  const visits=[{menuCategories:['주류'],usageMode:'delivery'},{menuCategories:['해산물'],usageMode:'dineIn'}];
  assert.equal(visits.some(visit=>matchVisitFilters(visit,{menu:'주류',usage:'dineIn'})),false);
});
test('KST date stamps and month movement retain date-only boundaries',()=>{
  assert.equal(dayStamp('2026-11-28'),'11/28 (토)');
  assert.equal(dayStamp('2026-11-29'),'11/29 (일)');
  assert.equal(shiftMonth('2026-12',1),'2027-01');
});
