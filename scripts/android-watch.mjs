import {watch} from 'node:fs';
import {readFile,mkdir,appendFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const adb='D:/GPT/tv-tools/platform-tools/adb.exe';
const selector=process.env.SMETA_ANDROID_SERIAL?['-s',process.env.SMETA_ANDROID_SERIAL]:['-d'];
const logPath=path.join(root,'tmp/android-watch.log');await mkdir(path.dirname(logPath),{recursive:true});
async function log(message){const line=new Date().toLocaleTimeString('ru-RU')+' '+message;console.log(line);await appendFile(logPath,line+'\n');}
function run(exe,args){return new Promise((resolve,reject)=>{const p=spawn(exe,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});p.stdout.on('data',b=>process.stdout.write(b));p.stderr.on('data',b=>process.stderr.write(b));p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error(path.basename(exe)+' exited '+code)));});}
let running=false,dirty=false,timer;
async function update(){if(running){dirty=true;return;}running=true;try{
 await log('Building updated APK…');
 await run('C:/Users/glory_y/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/powershell/pwsh.exe',['-NoProfile','-File',path.join(root,'android/build.ps1')]);
 const manifest=await readFile(path.join(root,'android/AndroidManifest.xml'),'utf8');
 const version=manifest.match(/android:versionName="([0-9.]+)"/)?.[1];if(!version)throw Error('App version is missing');
 await log('Installing APK without deleting app data…');
 await run(adb,[...selector,'install','--no-incremental','--no-streaming','-r',path.join(root,'output/android','Smeta-'+version+'.apk')]);
 await run(adb,[...selector,'shell','am','start','-n','ru.smeta.engineering/.MainActivity']);
 await log('Updated app is running on the phone.');
 }catch(e){await log('Update failed: '+e.message);}finally{running=false;if(dirty){dirty=false;update();}}}
const schedule=()=>{clearTimeout(timer);timer=setTimeout(update,1000);};
if(process.argv.includes('--once'))await update();else{
 for(const relative of ['src','android/src','android/res'])watch(path.join(root,relative),{recursive:true},schedule);
 watch(path.join(root,'android/AndroidManifest.xml'),schedule);
 await log('Watching app files. Save a source change to rebuild, install and relaunch the phone app.');
}
