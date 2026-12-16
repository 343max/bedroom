import {existsSync, renameSync} from 'node:fs'

export async function generate(){
  const python=existsSync('.venv/bin/python')?'.venv/bin/python':'python3'
  const job=Bun.spawn([python,'src/model.py'],{stdout:'inherit',stderr:'inherit'})
  if(await job.exited)throw Error('Model build failed. Check room.json and the Python environment.')
  return Bun.file('Bedroom.glb').arrayBuffer()
}
export async function bundle(glb){
  const result=await Bun.build({entrypoints:['src/view.js'],minify:true,target:'browser',format:'iife',
    define:{MODEL:JSON.stringify(glb?Buffer.from(glb).toString('base64'):'')}})
  if(!result.success)throw new AggregateError(result.logs,'Viewer build failed')
  const js=await result.outputs[0].text()
  const html=await Bun.file('src/template.html').text()
  const license=await Bun.file('node_modules/three/LICENSE').text()
  return html.replace('<!--script-->',()=>`<!-- Three.js\n${license} -->\n<script>${js.replaceAll('</script','<\\/script')}</script>`)
}
if(import.meta.main){
  await Bun.write('viewer/index.tmp',await bundle(await generate()))
  renameSync('viewer/index.tmp','viewer/index.html')
}
