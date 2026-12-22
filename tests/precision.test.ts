import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placement, nudge, enablePrecision } from '../src/model.ts'
import { demo } from '../src/demo.ts'
test('free placement, optional grid and one CSS pixel group movement',()=>{
  const p = demo().project
  assert.deepEqual(placement([1.325, 13.887],p),[1.325,13.887])
  p.settings.snap = true
  p.world.origin = [1,0,2]
  assert.deepEqual(placement([1.325, 16],p),[1,27])
  assert.deepEqual(placement([1.325, 16],p,true),[1.325,16])
  assert.equal(enablePrecision(p).settings.snap,true)
  delete p.settings.precisionPlacement
  assert.equal(enablePrecision(p).settings.snap,false)
  const group=p.objects.slice(0,2), before=structuredClone(group)
  nudge(group,[1,-1],8)
  group.forEach((o,i)=>{const [x,y,z]=before[i].transform.position
    assert.deepEqual(o.transform.position,[x+.125,y,z-.125])})
})
import { makeObject, sceneTemplate } from '../src/model.ts'
import { exportBlueprint, importProject, validate } from '../src/blueprint.ts'
test('scene import centres the complete parcel, leaves height and original pivot intact',()=>{
  const scene={format:'kok-scene',version:1,name:'Courtyard',id:'scene1',model:'courtyard.scene.glb',units:'meters',upAxis:'Y',anchor:[100,0,320],bounds:{min:[-3,-.25,2],max:[17,10,24]},buildings:[{}]}
  const t=sceneTemplate(scene)
  const p=demo().project
  p.custom.push(t)
  const o=makeObject(t,234.5,324.825)
  p.objects.push(o)
  assert.deepEqual(o.dimensions,{width:20,length:22,height:10.25})
  assert.deepEqual(o.asset.placementOffset,[-7,0,-13])
  const copy=importProject(exportBlueprint(p))
  assert.deepEqual(copy.objects.find(i=>i.id===o.id)?.asset,o.asset)
  assert.ok(!validate(copy).some(i=>i.id===o.id&&i.message.includes('template')))
  assert.throws(()=>sceneTemplate({...scene,units:'cm'}))
  assert.throws(()=>sceneTemplate({...scene,model:'../remote.scene.glb'}))
})
