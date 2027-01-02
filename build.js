import {readFileSync,writeFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const app=['brain','district','life','town','range','routines','feline','teams','news','social','daybook','residents','sim','experiment','save','diary','poses','shops','view','notebook','rangeview','rhythmview','felineview','teamview','newsview','socialview','homeview','daypanel','study','districtview','residentview','app'].map(p=>read('src/'+p+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const declared=new Set()
for(const [,name] of app.matchAll(/^function (\w+)\(/gm)){
  if(declared.has(name))throw Error('duplicate function: '+name)
  declared.add(name)
}
const html=read('index.html').replace(/<link rel="stylesheet".*?>/,()=>'<style>'+read('src/style.css')+'</style>')
  .replace(/<script type="module".*?<\/script>/,()=>'<script>\n(()=>{\n"use strict";\n'+app+'\n})();\n</script>')
  .replace(/\.\/assets\/(friends|garden|cats|humans|outside|satoGarden|lane).png/g,(_,file)=>'data:image/png;base64,'+readFileSync('assets/'+file+'.png').toString('base64'))
writeFileSync('engawa.html',html)
console.log('engawa.html  '+html.length)
