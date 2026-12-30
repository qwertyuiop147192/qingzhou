// JSON Schema, OpenAPI model references, and the JavaScript validator must agree.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {createBackup,revise,decode} from '../sdk/index.mjs';
import {schedule,frozen} from '../ui/engine.js';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const ajv=new Ajv({allErrors:true,strict:false});addFormats(ajv);
const check=ajv.compile(json('docs/backup.schema.json'));
const example=decode(json('samples/demo.json'));
for(const b of [example,createBackup(),revise(example,json('samples/change.json')),createBackup(Object.fromEntries(Object.values(schedule({}).base).map(t=>['done:'+t.id,frozen(t)])))]){
 assert.ok(check(b),JSON.stringify(check.errors?.slice(0,3)));
}
assert.equal(check({...example,data:{'fit:2027-02-27:chest':'oops'}}),false);
const spec=json('docs/openapi.json');
const route=spec.paths['/api/progress'];
assert.ok(route.get&&route.post&&spec.openapi==='3.1.0');
for(const ref of JSON.stringify(spec).matchAll(/"\$ref":"#\/components\/schemas\/(\w+)"/g))assert.ok(spec.components.schemas[ref[1]]);
for(const obj of [route.post.requestBody,route.get.responses['200'],route.post.responses['200']]){
 const {schema,example}=obj.content['application/json'];
 const test=ajv.compile({components:spec.components,...schema});
 assert.ok(test(example),JSON.stringify(test.errors));
}
console.log('PASS: backup samples, full study history, sync schemas and examples');
