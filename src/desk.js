import {layout,state,setDeskPlacement,deskState,defaultAlong,deskPresets,deskAtRight} from './furniture.js'
import {refreshActions} from './height.js'

let redraw,send

export function bindDesk(invalidate,notify){
  redraw=invalidate;send=notify
  refreshActions()
}
export function setDesk(desk,notify=true){
  if(!desk)return deskState()
  const wall=desk.wall==='right'?'right':'window'
  const gap=Number.isFinite(desk.gap)?desk.gap/100:layout.desk.gap
  const along=Number.isFinite(desk.along)?desk.along/100
    :(wall===layout.desk.wall?layout.desk.along:defaultAlong(wall))
  const next=setDeskPlacement({wall,gap,along})
  redraw?.()
  refreshActions()
  if(notify)send?.()
  return next
}
export function toggleDeskPosition(){
  const presets=deskPresets()
  return setDesk(deskAtRight()?presets.window:presets.right)
}
