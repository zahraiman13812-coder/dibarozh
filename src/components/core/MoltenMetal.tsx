'use client';

import {useEffect,useRef} from 'react';

type RGB=[number,number,number];
type MoltenMetalProps={
  colors?:string[];
  coreColor?:string;
  backgroundColor?:string;
  speed?:number;
  scale?:number;
  detail?:number;
  glow?:number;
  thickness?:number;
  haze?:number;
  mouseInteraction?:boolean;
  flareOnClick?:boolean;
  offsetX?:number;
  offsetY?:number;
  drift?:number;
  mouseStrength?:number;
  className?:string;
};

const VERTEX=`attribute vec2 a_position;void main(){gl_Position=vec4(a_position,0.0,1.0);}`;
const FRAGMENT=`
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_scale;
uniform float u_detail;
uniform float u_glow;
uniform float u_thickness;
uniform float u_haze;
uniform vec2 u_mouse;
uniform vec2 u_offset;
uniform float u_mouse_strength;
uniform float u_flare;
uniform vec3 u_color1;
uniform vec3 u_color2;
uniform vec3 u_core;

float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){if(float(i)>=u_detail+2.)break;v+=a*noise(p);p*=2.03;a*=.5;}return v;}
void main(){
 vec2 uv=gl_FragCoord.xy/u_resolution;
 vec2 p=(uv-.5)*vec2(u_resolution.x/u_resolution.y,1.0)*u_scale;
 p+=u_offset;
 vec2 m=(u_mouse-.5)*vec2(u_resolution.x/u_resolution.y,1.0)*u_mouse_strength;
 p-=m*.35;
 float t=u_time;
 vec2 warp=vec2(fbm(p+vec2(t*.13,-t*.09)),fbm(p+vec2(5.2-t*.1,1.7+t*.12)));
 vec2 q=p+(warp-.5)*2.1;
 float n=fbm(q*1.3+vec2(sin(t*.17),cos(t*.13)));
 float filament=1.0-abs(n-.48)*2.4;
 filament=smoothstep(.20,.88,filament);
 float ribbons=pow(max(filament,0.0),max(.65,2.4-u_thickness*.55));
 float haze=fbm(q*.55+vec2(-t*.07,t*.05));
 float halo=smoothstep(.22,.82,haze)*u_haze;
 float core=pow(smoothstep(.68,.94,fbm(q*2.15+warp*1.3+vec2(t*.19))),3.0);
 float hot=clamp(ribbons*u_glow*.52+halo*.19+core*.45+u_flare*.22,0.0,1.0);
 vec3 pink=mix(u_color1,u_color2,clamp(n*.85+core*.35,0.0,1.0));
 pink=mix(pink,u_core,clamp(core*.8+ribbons*.15,0.0,1.0));
 float shine=pow(max(0.0,1.0-abs(n-.51)*5.0),5.0)*ribbons;
 pink=mix(pink,vec3(1.0),shine*.48);
 float alpha=clamp(hot*.62,0.0,.62);
 vec3 finalColor=mix(vec3(1.0),pink,alpha);
 gl_FragColor=vec4(finalColor,1.0);
}`;

function rgb(hex:string):RGB{
  const clean=hex.trim().replace('#','');
  if(!/^[0-9a-fA-F]{6}$/.test(clean))return [0.62,0.27,0.42];
  return [parseInt(clean.slice(0,2),16)/255,parseInt(clean.slice(2,4),16)/255,parseInt(clean.slice(4,6),16)/255];
}
function shader(gl:WebGLRenderingContext,type:number,source:string){
  const item=gl.createShader(type);if(!item)return null;
  gl.shaderSource(item,source);gl.compileShader(item);
  if(!gl.getShaderParameter(item,gl.COMPILE_STATUS)){gl.deleteShader(item);return null;}
  return item;
}

export default function MoltenMetal({
  colors=['#9f446a','#d47d8c'],coreColor='#d47d8c',backgroundColor='#ffffff',
  speed=.35,scale=4,detail=3,glow=1.6,thickness=1,haze=.75,
  mouseInteraction=true,flareOnClick=true,offsetX=-.32,offsetY=-.38,
  drift=.45,mouseStrength=.22,className=''
}:MoltenMetalProps){
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const configRef=useRef({colors,coreColor,speed,scale,detail,glow,thickness,haze,mouseInteraction,flareOnClick,offsetX,offsetY,drift,mouseStrength});
  useEffect(()=>{
    configRef.current={colors,coreColor,speed,scale,detail,glow,thickness,haze,mouseInteraction,flareOnClick,offsetX,offsetY,drift,mouseStrength};
  },[colors,coreColor,speed,scale,detail,glow,thickness,haze,mouseInteraction,flareOnClick,offsetX,offsetY,drift,mouseStrength]);

  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});
    if(!gl)return;
    const vs=shader(gl,gl.VERTEX_SHADER,VERTEX),fs=shader(gl,gl.FRAGMENT_SHADER,FRAGMENT);
    if(!vs||!fs){canvas.remove();return;}
    const program=gl.createProgram();if(!program){canvas.remove();return;}
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);canvas.remove();return;}
    const buffer=gl.createBuffer();if(!buffer){gl.deleteProgram(program);canvas.remove();return;}
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.useProgram(program);
    const position=gl.getAttribLocation(program,'a_position');
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    const uniform=(name:string)=>gl.getUniformLocation(program,name);
    const u={resolution:uniform('u_resolution'),time:uniform('u_time'),scale:uniform('u_scale'),detail:uniform('u_detail'),glow:uniform('u_glow'),thickness:uniform('u_thickness'),haze:uniform('u_haze'),mouse:uniform('u_mouse'),offset:uniform('u_offset'),mouseStrength:uniform('u_mouse_strength'),flare:uniform('u_flare'),color1:uniform('u_color1'),color2:uniform('u_color2'),core:uniform('u_core')};
    const state={width:0,height:0,start:performance.now(),last:0,raf:0,mouse:[.5,.5] as [number,number],target:[.5,.5] as [number,number],flare:0,visible:true};
    const resize=()=>{const dpr=Math.min(window.devicePixelRatio||1,1.5);const w=Math.max(1,Math.floor(canvas.clientWidth*dpr)),h=Math.max(1,Math.floor(canvas.clientHeight*dpr));if(w!==state.width||h!==state.height){state.width=w;state.height=h;canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}};
    const move=(event:PointerEvent)=>{const rect=canvas.getBoundingClientRect();state.target=[(event.clientX-rect.left)/Math.max(1,rect.width),(event.clientY-rect.top)/Math.max(1,rect.height)];};
    const click=(event:PointerEvent)=>{
      if(!configRef.current.flareOnClick)return;
      const target=event.target;
      if(target instanceof Element&&target.closest('a,button,input,textarea,select,label,[role="button"]'))return;
      state.flare=1;
    };
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    const intersection=new IntersectionObserver(entries=>{state.visible=entries.some(e=>e.isIntersecting)});intersection.observe(canvas);
    window.addEventListener('pointermove',move,{passive:true});window.addEventListener('pointerdown',click,{passive:true});
    const render=(now:number)=>{
      state.raf=requestAnimationFrame(render);
      if(!state.visible||document.hidden)return;
      if(state.last&&now-state.last<32)return;
      const dt=Math.min((now-(state.last||now))/1000,.08);state.last=now;
      resize();const c=configRef.current;
      if(!c.mouseInteraction)state.target=[.5,.5];
      const ease=1-Math.exp(-dt*3.2);state.mouse[0]+=(state.target[0]-state.mouse[0])*ease;state.mouse[1]+=(state.target[1]-state.mouse[1])*ease;
      state.flare=Math.max(0,state.flare-dt*1.25);
      gl.uniform2f(u.resolution,state.width,state.height);gl.uniform1f(u.time,(now-state.start)/1000*c.speed);
      gl.uniform1f(u.scale,Math.max(.5,c.scale));gl.uniform1f(u.detail,Math.min(5,Math.max(1,c.detail)));
      gl.uniform1f(u.glow,Math.max(0,c.glow));gl.uniform1f(u.thickness,Math.max(.2,c.thickness));gl.uniform1f(u.haze,Math.max(0,Math.min(1,c.haze)));
      gl.uniform2f(u.mouse,state.mouse[0],state.mouse[1]);gl.uniform2f(u.offset,c.offsetX+c.drift*(state.mouse[0]-.5)*.1,c.offsetY+c.drift*(.5-state.mouse[1])*.1);
      gl.uniform1f(u.mouseStrength,c.mouseInteraction?c.mouseStrength:0);gl.uniform1f(u.flare,state.flare);
      const first=rgb(c.colors[0]||'#9f446a'),second=rgb(c.colors[1]||'#d47d8c'),core=rgb(c.coreColor);
      gl.uniform3f(u.color1,...first);gl.uniform3f(u.color2,...second);gl.uniform3f(u.core,...core);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
    resize();state.raf=requestAnimationFrame(render);
    return()=>{cancelAnimationFrame(state.raf);observer.disconnect();intersection.disconnect();window.removeEventListener('pointermove',move);window.removeEventListener('pointerdown',click);gl.deleteBuffer(buffer);gl.deleteProgram(program);};
  },[]);

  return <div className={`molten-metal-background ${className}`} aria-hidden="true" style={{backgroundColor}}><canvas ref={canvasRef}/></div>;
}
