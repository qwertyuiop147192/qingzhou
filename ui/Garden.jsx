import React,{useState,useEffect,useRef,useLayoutEffect} from 'react'
import './meadow/meadow.js'

function usePulse(){
 const [pulse,set]=useState(false)
 useEffect(()=>{if(!pulse)return;const id=setTimeout(()=>set(false),950);return ()=>clearTimeout(id)},[pulse])
 return [pulse,()=>set(true)]
}
export function Cloudling({mini=false,pending=false,count=0}){
 const [tap,play]=usePulse()
 const id=mini?'pearlMini':'pearl'
 return <button type="button" className={'cloudling '+(mini?'mini ':'')+(tap?'touched ':pending?'thinking ':'')} aria-label="和小舟打招呼" onClick={play}>
 <svg key={count} viewBox="0 0 160 146" aria-hidden="true">
 <defs>
 <radialGradient id={id} cx="32%" cy="22%" r="77%"><stop stopColor="#fff"/><stop offset=".38" stopColor="#f3f2ff"/><stop offset=".68" stopColor="#cfcdf6"/><stop offset=".88" stopColor="#a8ade6"/><stop offset="1" stopColor="#c5edfa"/></radialGradient>
 <radialGradient id={id+'pink'}><stop stopColor="#ffadc8"/><stop offset="1" stopColor="#ffbedc" stopOpacity="0"/></radialGradient>
 </defs>
 <ellipse cx="80" cy="134" rx="36" ry="4" fill="#6865ab" opacity=".13"/>
 <g className="puff">
 <path d="M45 42C39 11 71 17 78 36Q82 11 105 11Q113 39 81 43" fill="#80d6c3" stroke="#cbfff1" strokeWidth="2"/>
 <path d="M39 109C9 109 6 66 32 58C35 39 51 29 66 35C85 16 114 32 116 51C141 52 154 87 132 101C128 123 106 126 93 120C75 138 44 128 39 109Z" fill={'url(#'+id+')'} stroke="#ffffffbc" strokeWidth="1.4"/>
 <path d="M41 54Q48 39 61 42" stroke="white" strokeWidth="5" opacity=".78" fill="none" strokeLinecap="round"/>
 {[49,111].map(x=><ellipse key={x} cx={x} cy="88" rx="13" ry="8" fill={'url(#'+id+'pink)'}/>)}
 <g className="eyes" fill="#292741">{[65,95].map(x=><g key={x}><ellipse cx={x} cy="75" rx="5.4" ry="8"/><circle cx={x-1} cy="72" r="1.6" fill="white"/></g>)}</g>
 <path d={tap?'M73 86Q80 100 87 86Z':'M76 86Q80 90 84 86'} stroke="#534d76" strokeWidth="2.4" strokeLinecap="round" fill={tap?'#f28fab':'none'}/>
 {tap&&<path d="M122 31C102 14 129 5 130 19C137 6 155 21 130 35Z" fill="#ee80a2"/>}
 {pending&&[0,1,2].map(i=><circle key={i} className="thought" cx={70+i*10} cy="107" r="3" fill="#7771be" style={{animationDelay:i*.18+'s'}}/>)}
 </g></svg></button>
}


// The learning engine alone owns the day counts. No study text or storage
// handles are passed to the renderer.
export function Garden({day,date}){
 const ref=useRef(null)
 const n=day?.n??0, checked=day?.checked??0
 useLayoutEffect(()=>{
  if(ref.current)ref.current.progress={n,checked,date}
 },[n,checked,date])
 return <qz-meadow ref={ref}/>
}
