import React from 'react';

export const markSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="25" fill="#0b7067"/><path fill="#ffbe83" d="m22 51 26-29 7 37z"/><path fill="#fffef4" d="m14 43 35 14 33-14-17 26H32z"/><path fill="#a7e0c9" d="m49 57 33-14-17 26H32z"/><path fill="#ecf9e6" d="m38 52 10-30 17 28-16 7z"/><path fill="none" d="M28 75q10 4 20 0t20 0" stroke="#f6fff8" stroke-width="3.5" stroke-linecap="round"/></svg>';
export function Mark({size=36}){return <span className="mark" style={{width:size,height:size}} aria-hidden="true" dangerouslySetInnerHTML={{__html:markSvg}}/>}

function Pine({x,y,h,tint}){
  return <g fill={tint} transform={'translate('+x+' '+y+') scale('+(h/40)+')'}>
    <path d="M-1 0h2L.45-36h-.9Z"/>
    <path d="M0-40q-1 6-5 11l3-.5q-2 4-6 8l4-.6-6 7 5-.5-7 8q12-2 24 0l-7-8 5 .8-6-8 4 1-6-8 3 1Z"/>
  </g>
}
const line=(i,s=1)=>Math.sin(i*78.233+s*31.2321)*43758.5453;
const fraction=(i,s)=>line(i,s)-Math.floor(line(i,s));
function Grove({x,y,count,height=35,tint,width=80}){
  return <g>{Array.from({length:count},(_,i)=>{
    const v=i/count;
    return <Pine key={i} x={x+v*width} y={y-10*v} h={height*(.22+.78*fraction(i,33))*(.45+v*.55)} tint={tint}/>
  })}</g>
}
function Ripples(){
 return <g strokeLinecap="round" fill="none">{Array.from({length:112},(_,i)=>{
   const x=105+fraction(i,3)*768, y=170+fraction(i,6)*123;
   return <path key={i} d={'M'+x+' '+y+'h'+(3+fraction(i,44)*(y-125)*.36)} stroke={i%4===0?'#16998e':'#f4ffef'} strokeWidth={.8+fraction(i,22)*1.5} opacity={.09+.62*fraction(i,55)}/>
 })}</g>
}
function Lake({rest}){
 return <svg viewBox="0 0 830 290" preserveAspectRatio="xMaxYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" className="scene">
   <defs>
    <linearGradient id="sky" x1="0.45" y1="0" x2="0.4" y2="1"><stop stopColor={rest?'#f8e1be':'#b0ddd7'}/><stop offset=".57" stopColor={rest?'#fff0cf':'#fff8dd'}/></linearGradient>
    <linearGradient id="water" x2=".2" y2="1"><stop stopColor="#d3ecda"/><stop offset=".3" stopColor="#94d3cc"/><stop offset="1" stopColor="#58b5b1"/></linearGradient>
    <linearGradient id="hill" x2=".1" y2="1"><stop stopColor="#649f9c"/><stop offset="1" stopColor="#91c4ac"/></linearGradient>
    <linearGradient id="hill2" x2="0" y2="1"><stop stopColor="#357c73"/><stop offset="1" stopColor="#4a9f8b"/></linearGradient>
    <linearGradient id="fade"><stop stopColor="#dff3e9"/><stop offset=".26" stopColor="#dff3e9" stopOpacity=".99"/><stop offset=".42" stopColor="#dff3e9" stopOpacity=".78"/><stop offset=".6" stopColor="#dff3e9" stopOpacity=".08"/><stop offset=".74" stopColor="#dff3e9" stopOpacity="0"/></linearGradient>
    <linearGradient id="sun" x2="0" y2="1"><stop stopColor="#ffab6d"/><stop offset="1" stopColor="#ffd398"/></linearGradient>
    <linearGradient id="paper" x2=".8" y2=".58"><stop stopColor="#fffdf1"/><stop offset="1" stopColor="#ffeed3"/></linearGradient>
    <radialGradient id="glow"><stop stopColor="#ffe7a9" stopOpacity=".76"/><stop offset="1" stopColor="#ffe6ad" stopOpacity="0"/></radialGradient>
   </defs>
   <rect width="830" height="290" fill="url(#sky)"/>
   <circle cx="663" cy="82" r="121" fill="url(#glow)"/>
   <circle cx="663" cy="82" r="37" fill="url(#sun)"/>
   <g fill="#fffcec" opacity=".85">
     <path d="M315 74q7-3 34-3 12-8 34-5 14-22 43-10 19-1 22 6 21-1 30 7l28 3-12 2Z"/>
     <path d="M590 87h48q11-8 33-5 14-5 27 0l37 3-32 2Z"/>
     <path d="M695 48q9-4 18-3 10-10 27-6 14-18 36-9 7 5 11 10 18-5 27 1l16 2v5Z" opacity=".65"/>
     <path d="M478 32h88l-20-2q-8-7-17-4-17-2-23 4Z" opacity=".45"/>
   </g>
   <g transform="translate(505 53)" stroke="#386e67" strokeWidth="1.85" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M0 2q7-1 11 6Q15 0 24-1M34 16q5-1 8 4 3-5 8-6M39-8q3-1 6 2 3-4 7-4"/>
   </g>
   <path fill="#b7d6c3" d="M0 123L265 67l103 46 80 11 56-24 34 6q28-10 43-12 9-1 23 9l24 7 19 9 26-10 32-15 24 6 23-6 78-49v133H0Z"/>
   <path fill="#9cc7b9" d="M0 78h259q44 4 69 15l41-6q45-24 73-11l28 15q13 9 40 15l44 17 32-7q35-3 52 12l36 9 52-30 40-14 64-27v105H0Z"/>
   <path fill="url(#hill)" d="M0 92q39-8 129 1t122 5l60 10 37-17q25-10 71 6l24 10 23 3q19 6 31 14l52 12 59 16 36 9 1 9H0Z"/>
   <path d="M0 81q56-11 158 12l126 14q25-12 84 4l64 20 28 1q21-1 39 9l41 13 29 8H0Z" fill="#518e88"/>
   <path d="M562 163q19-4 69-19l40-17 29-10 13-10q36-33 60-31 21-2 57-32v125Z" fill="#74ac9b"/>
   <path d="M583 165q10-5 55-12t72-24l27-6 20-13 26-6 47-22v83Z" fill="#569287"/>
   <rect x="0" y="163" width="830" height="127" fill="url(#water)"/>
   <path d="M391 166q125 5 220 4t146 2q-48 6-118 7-67 2-148-1l-99-2Z" fill="#f1f2cb" opacity=".49"/>
   <path d="M562 166q91-9 268-3v45l-49-6-21-6-127-10 94-.5-40-8-82-3 42-5Z" fill="#539c91" opacity=".21"/>
   <path d="M0 161h554l-4 2-145 4 39 7-85 3-76 10L0 191Z" fill="#5da99e" opacity=".28"/>
   <g fill="#fff1c2" opacity=".85">
    <path d="M631 165h65l-25 3h-40Zm9 7h29l22 2h-60Zm-14 7h37l8 2h-35Zm30 8h35l-23 2h-12Zm-37 7h35l9 2h-43Zm33 11h27v1h-27Z"/>
   </g>
   <Ripples/>
   <Grove x={676} y={161} count={34} height={35} tint="#377d70" width={170}/>
   <path d="M633 164q31-4 39-6l33-5 21-6 33-3 31-9 40-1v47q-28-8-83-8l-63-5Z" fill="url(#hill2)"/>
   <Grove x={750} y={177} count={20} height={54} tint="#24685f" width={90}/>
   <path d="M706 180q23-3 34-9l22-4q16-3 35-10l33 2v29l-42-3-46-3Z" fill="#24685f"/>
   <g stroke="#f7ffd9" fill="none" strokeWidth="1.7" strokeLinecap="round" opacity=".68"><path d="M689 181h62m16 8h29m-202-28h57m-193 8h64M417 200h58M707 223h64"/></g>
   <g transform="translate(600 221)">
     <ellipse cx="0" cy="2" rx="71" ry="4.5" fill="#1a777c" opacity=".27"/>
     <path d="m-42 7 35 21L39 8 12 11Z" fill="#498e87" opacity=".36"/>
     <path d="m-26 8 35 22L37 6" fill="#fffac7" opacity=".42"/>
     <g strokeLinecap="round" fill="none" strokeWidth="2.1"><path d="M-88 2h37M23 7h44M-40 14h48M-5 24h27M-70 17h16" stroke="#e9fcdb"/><path d="M-38 6h38m51-8h27" stroke="#348983"/></g>
     <g transform="rotate(-3)">
      <path d="M-65-45-5-21 72-47 33-2-34 0Z" fill="#de6948"/>
      <path d="M-42-16 0-76 47-19 2-7Z" fill="url(#paper)"/>
      <path d="M0-76 3-15 42-18Z" fill="#f6d8a0"/>
      <path d="M0-76 18-61 6-58Z" fill="#ee7643"/>
      <path d="M-65-45 1-17 73-47 34-1-35 0Z" fill="#ff9864"/>
      <path d="M-65-45 1-17-35 0Z" fill="#fffdf1"/>
      <path d="M-35 0 1-17 73-47 34-1Z" fill="#f68650"/>
      <path d="M-35 0 1-17 34-1Z" fill="#d7663e"/>
      <path d="M-65-45 1-17 73-47" fill="none" stroke="#fff4d5" strokeWidth="1.8"/>
     </g>
   </g>
   <g fill="#2b7966">
    <path d="M662 290q21-7 43-8l32-11q8-6 28-6l22-8q28-20 43-13v46Z"/>
    {Array.from({length:33},(_,i)=>{
     const x=713+fraction(i,1)*122,y=289-(x-710)*.34,h=(x-690)*.44*fraction(i,3)+4;
     return <g key={i} transform={'translate('+x+' '+y+') rotate('+(fraction(i,9)*88-62)+')'} fill={['#1f6d60','#86ad62','#458961','#175e5b','#b3bc6b'][i%5]}>
      <path d={'M0 0 Q-10 '+(-h*.62)+' -2 '+(-h)+' Q4 '+(-h*.51)+' 0 0'}/>
     </g>
    })}
   </g>
   <path d="M716 290q27-12 49-13t42-19l23 5v27Z" fill="#205f55"/>
   <path d="M0 0h830v290H0Z" fill="url(#fade)"/>
 </svg>;
}
export const Landscape=React.memo(Lake);
