import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

test('image cleanup removes only known untagged releases, preserving rollback, containers, foreign and tagged images', {skip:process.platform==='win32'&&!process.env.DEPLOY_TEST_BASH},()=>{
 const root=mkdtempSync(join(tmpdir(),'discvault-image-test-'));
 try {
  const bin=join(root,'bin'),app=join(root,'app');
  mkdirSync(bin);mkdirSync(join(app,'.deploy/incoming/release'),{recursive:true});mkdirSync(join(app,'.deploy/backups/backup'),{recursive:true});
  const revision='a'.repeat(40),ids=['1','2','3','4','5'].map(x=>'sha256:'+x.repeat(64));
  writeFileSync(join(app,'.deploy/incoming/release/revision'),revision+'\n');
  writeFileSync(join(app,'.deploy/backups/backup/rollback.yml'),'image: rollback\n');
  writeFileSync(join(bin,'flock'),'#!/bin/sh\nexit 0\n',{mode:0o755});
  writeFileSync(join(bin,'docker'),`#!/bin/bash
if [[ "$1 $2" == 'image ls' ]]; then printf '%s\\n' ${ids.join(' ')}; exit; fi
if [[ "$1" == ps ]]; then [[ "${'$'}{*: -1}" == ancestor=${ids[2]} ]] && echo container; exit 0; fi
if [[ "$1 $2" == 'image rm' ]]; then echo "${'$'}{*: -1}" >> "$REMOVED"; exit; fi
if [[ "$1 $2" == 'image inspect' ]]; then
 ref="${'$'}{*: -1}"
 if [[ "$ref" == rollback ]]; then echo '${ids[0]}'; exit; fi
 if [[ "$4" == *RepoTags* ]]; then [[ "$ref" == '${ids[4]}' ]] && echo 1 || echo 0; exit; fi
 [[ "$ref" == '${ids[3]}' ]] && echo '${'b'.repeat(40)}' || echo '${revision}'
fi
`,{mode:0o755});
  const source=readFileSync('.github/workflows/deployment-storage.yml','utf8');
  const start=source.indexOf('          if [[ "${4:-false}" == true ]]');
  assert.ok(start>0);
  const block=source.slice(start,source.indexOf('          df -h',start)).replace(/^          /gm,'');
  const script=join(root,'run.sh');writeFileSync(script,'set -euo pipefail\napp_dir=$1\nset -- "$1" false "" true\n'+block);
  const portable=x=>x.replaceAll('\\','/'),removed=join(root,'removed');
  const result=spawnSync(process.env.DEPLOY_TEST_BASH||'bash',[portable(script),portable(app)],{encoding:'utf8',env:{...process.env,PATH:portable(bin)+(process.platform==='win32'?';':':')+process.env.PATH,REMOVED:portable(removed)}});
  assert.equal(result.status,0,result.stderr);
  assert.equal(readFileSync(removed,'utf8').trim(),ids[1]);
 } finally {rmSync(root,{recursive:true,force:true});}
});
