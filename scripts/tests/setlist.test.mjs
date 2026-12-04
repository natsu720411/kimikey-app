import test from 'node:test'
import assert from 'node:assert/strict'
import {loadSetlist, addSetlistSong, removeSetlistSong, moveSetlistSong, writeSetlist, exportSetlistCsv} from '../../src/setlist.js'
function fakeStorage(){
 const values=new Map()
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
}
test('setlist stores, removes, reorders without duplicates',()=>{
 const storage=fakeStorage()
 const a='歌手A\u0000曲A',b='歌手B\u0000曲B'
 assert.equal(addSetlistSong(a,storage),true)
 assert.equal(addSetlistSong(b,storage),true)
 assert.equal(addSetlistSong(a,storage),true)
 assert.deepEqual(loadSetlist(storage),[a,b])
 assert.equal(moveSetlistSong(b,-1,storage),true)
 assert.deepEqual(loadSetlist(storage),[b,a])
 assert.equal(moveSetlistSong(b,-1,storage),false)
 assert.equal(removeSetlistSong(b,storage),true)
 assert.deepEqual(loadSetlist(storage),[a])
})
test('setlist safely ignores corrupted data and limits its size',()=>{
 const storage=fakeStorage()
 assert.equal(writeSetlist(Array.from({length:60},(_,i)=>'A\u0000'+i),storage),true)
 assert.equal(loadSetlist(storage).length,40)
 storage.setItem('kimikey-setlist-v1','broken JSON')
 assert.deepEqual(loadSetlist(storage),[])
})
test('setlist exports CSV and escapes spreadsheet formulas',()=>{
 const id='歌手\u0000=怪しい曲'
 const csv=exportSetlistCsv([id],()=>({artist:'歌手',title:'=怪しい曲'}),{[id]:{status:'歌えた',keyShift:-2}})
 assert.match(csv,/'\u003d怪しい曲/)
 assert.match(csv,/歌えた/)
 assert.match(csv,/-2/)
})
