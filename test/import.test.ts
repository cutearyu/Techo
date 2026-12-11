import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyDay, emptyStore, hasDayContent } from '../src/lib/domain.ts';
import { parseDiaryImport, mergeDiaryImport } from '../src/lib/import.ts';

function fixture() {
  return { format: 'techo-diary-import', version: 1, source: {id: 'fictional-source', name: '虚构测试日记'}, days: {'2020-01-01': {...emptyDay(), mood: 3, sources: [{id:'source-day',name:'虚构原文',text:'第一段\n\n第二段'}], actual: [{id:'a',title:'散步',note:'虚构记录',time:''}],expenses:[{id:'e',cents:1000,category:'其他',note:'虚构开销'}]}}, plans: [], dates: [] };
}
test('imports full original text and merges without overwriting existing values', () => {
  const current = emptyStore(); current.days['2020-01-01'] = {...emptyDay(), mood:1, actual:[{id:'old',title:'原有事件',note:'',time:''}]};
  const {next,report}=mergeDiaryImport(current,parseDiaryImport(JSON.stringify(fixture())));
  assert.equal(next.days['2020-01-01'].mood,1);
  assert.equal(next.days['2020-01-01'].actual.length,2);
  assert.equal(next.days['2020-01-01'].sources?.[0].text,'第一段\n\n第二段');
  assert.equal(report.preserved,1); assert.equal(current.days['2020-01-01'].actual.length,1);
});
test('reimport is idempotent and does not restore records the user removed', () => {
  const batch=parseDiaryImport(JSON.stringify(fixture()));
  const first=mergeDiaryImport(emptyStore(),batch).next;
  first.days['2020-01-01'].actual=[]; first.days['2020-01-01'].mood=null;
  assert.deepEqual(mergeDiaryImport(first,batch).next,first);
});
test('rejects malformed dates, unsafe amounts, broken relationships and duplicate ids', () => {
  const invalids: unknown[] = [{...fixture(),days:{'__proto__':fixture().days['2020-01-01']}}, {...fixture(),days:{'2020-02-30':fixture().days['2020-01-01']}}];
  const amount=fixture(); amount.days['2020-01-01'].expenses[0].cents=1.5; invalids.push(amount);
  const duplicate=fixture(); duplicate.days['2020-01-01'].actual[0].id='source-day'; invalids.push(duplicate);
  const relation=fixture(); Object.assign(relation.days['2020-01-01'].actual[0],{planId:'missing'}); invalids.push(relation);
  for(const bad of invalids) assert.throws(()=>parseDiaryImport(JSON.stringify(bad)));
  assert.throws(()=>parseDiaryImport('{"format":"techo-diary-import","version":1,"source":{"id":"x","name":"x"},"days":{"__proto__":{}}}'));
});
test('original-only days count as a diary and future diary dates are rejected', () => {
  assert.equal(hasDayContent({...emptyDay(),sources:[{id:'x',name:'原文',text:'一天的记录'}]}),true);
  const batch=parseDiaryImport(JSON.stringify({...fixture(),days:{'2099-01-01':fixture().days['2020-01-01']}}));
  assert.throws(()=>mergeDiaryImport(emptyStore(),batch));
});

const tinyPNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
test('keeps embedded photos through merge, export and repeated import', () => {
  const source = fixture();
  Object.assign(source.days['2020-01-01'].sources[0], {images:[{dataUrl:tinyPNG,alt:'虚构测试图片'}]});
  const incoming = parseDiaryImport(JSON.stringify(source));
  const current = emptyStore();
  current.days['2020-01-02'] = {...emptyDay(),mood:2};
  const first = mergeDiaryImport(current,incoming).next;
  const exported = JSON.parse(JSON.stringify(first));
  assert.equal(exported.days['2020-01-01'].sources[0].images[0].dataUrl,tinyPNG);
  assert.deepEqual(first.days['2020-01-02'],current.days['2020-01-02']);
  assert.deepEqual(mergeDiaryImport(first,incoming).next,first);
  first.days['2020-01-01'].sources![0].images = [];
  assert.deepEqual(mergeDiaryImport(first,incoming).next,first);
});
test('rejects remote images, active content, invalid file signatures and excessive images', () => {
  for (const dataUrl of ['https://example.com/private.png','data:image/svg+xml;base64,PHN2Zy8+','data:image/png;base64,SGVsbG8=','data:image/png;base64,AA=','data:image/jpeg;base64,'+'A'.repeat(1_500_000)]) {
    const source = fixture();
    Object.assign(source.days['2020-01-01'].sources[0],{images:[{dataUrl,alt:'测试'}]});
    assert.throws(() => parseDiaryImport(JSON.stringify(source)));
  }
  const source = fixture();
  Object.assign(source.days['2020-01-01'].sources[0],{images:Array.from({length:11},()=>({dataUrl:tinyPNG,alt:'测试'}))});
  assert.throws(() => parseDiaryImport(JSON.stringify(source)));
});
