import test from 'node:test'
import assert from 'node:assert/strict'
import {extractRecord,selectToTarget} from '../import-karaoke-7000.mjs'
const sample=(id,title,artist='米津玄師')=>({
 id:'blog-'+id,title_primary:title,artist_primary:artist,
 source_url:'https://j-pop-playlist.tistory.com/1596',
 karaoke_numbers:{tj:String(id),ky:null,joysound:null}
})
test('sourced karaoke data is extracted without inventing ranges',()=>{
 const result=extractRecord(sample(1,'アイネクライネ'))
 assert.equal(result.title,'アイネクライネ')
 assert.equal(result.artist,'米津玄師')
 assert.ok(!('lowMidi' in result))
 assert.equal(extractRecord({...sample(2,'テスト'),source_url:'invalid'}),null)
 assert.equal(extractRecord({...sample(3,'テスト'),karaoke_numbers:{tj:null,ky:null,joysound:null}}),null)
})
test('normalized duplicate titles and artists are excluded',()=>{
 const rows=[sample(1,'新曲'),sample(2,'新曲'),sample(3,'追加曲'),sample(4,'過去曲')]
 const base=[{artist:'米津玄師',title:'過去曲'}]
 const result=selectToTarget(rows,base,3)
 assert.equal(result.total,3)
 assert.deepEqual(new Set(result.selected.map(s=>s.title)),new Set(['新曲','追加曲']))
 for(const item of result.selected){
  assert.equal(item.rangeVerified,false)
  assert.equal(item.catalogOnly,true)
  assert.ok(item.sourceUrl.startsWith('https://'))
  assert.ok(!('lowLabel' in item))
 }
})
test('insufficient records trigger a hard failure instead of fake songs',()=>{
 assert.throws(()=>selectToTarget([sample(1,'一曲')],[],3),/Not enough validated/)
})
test('blog artist aliases keep only canonical primary artist',()=>{
 const row=sample(1,'秒針を噛む','ずっと真夜中でいいのに。｜ZUTOMAYO')
 assert.equal(extractRecord(row).artist,'ずっと真夜中でいいのに。')
 assert.equal(extractRecord({...row,artist_primary:'ずっと真夜中でいいのに。|ZUTOMAYO'}).artist,'ずっと真夜中でいいのに。')
})
