import { AdditiveBlending, BackSide, DoubleSide, ShaderMaterial, type Texture } from 'three'
import { maps } from './materials'
import { V } from './model'

export const uniforms = {
  time: { value: 0 },
  daylight: { value: 0 },
  dusk: { value: 0 },
  sun: { value: V() },
  storm: { value: 0 },
  power: { value: 1 },
  pulse: { value: 0 },
  aspect: { value: 1 },
  hit: { value: V() },
  age: { value: 9 },
}
const common = `
uniform float time, daylight, dusk, storm, power, pulse, aspect, age;
uniform vec3 sun, hit;
varying vec3 pos;
float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p) {
  float f=.52*noise(p); mat2 m=mat2(1.6,1.2,-1.2,1.6);
  p=m*p; f+=.27*noise(p);p=m*p; f+=.14*noise(p);p=m*p; return f+.07*noise(p);
}
`
const vertexShader = `
varying vec3 pos;
void main() {
  pos=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}
`
export function skyShader() {
  return new ShaderMaterial({
    uniforms,
    vertexShader,
    side: BackSide,
    depthWrite: false,
    fragmentShader:
      common +
      `
vec3 stars(vec2 p,float scale,float density){
  p*=scale;
  vec2 id=floor(p);
  float h=hash(id);
  vec2 uv=fract(p)-.5+(vec2(hash(id+23.),hash(id+6.))-.5)*.7;
  float r=max(length(uv)*9.,.001);
  float light=(.65+.35*sin(time*1.6+h*1445.))*smoothstep(1.-density,1.,h);
  return mix(vec3(.32,.66,1.),vec3(1.,.76,.47),hash(id+31.))*light*
    (3.2*exp(-16.*r*r)+.27*exp(-2.2*r));
}
vec3 planet(vec3 sky,vec3 ray){
  float narrow=1.-smoothstep(.56,1.34,aspect);
  vec3 c=normalize(mix(vec3(-.313,.079,-1.),vec3(-.065,.164,-1.),narrow));
  float size=mix(.092,.078,narrow);
  vec3 q=(ray*dot(ray,c)-c)/size;
  float r=length(q);
  if(r>2.61) return sky;
  vec3 axis=normalize(vec3(-.29,.95,.435));
  vec3 light=normalize(vec3(.97,.32,-.3));
  float t=dot(c,axis)/min(-.001,dot(ray,axis));
  vec3 plane=(t*ray-c)/size;
  float radius=length(plane);
  float layers=.42+.37*noise(vec2(radius*102.,.2))+.21*sin(350.*radius);
  float rings=smoothstep(1.18,1.38,radius)*(1.-smoothstep(1.64,1.69,radius))*.68
    +smoothstep(1.74,1.75,radius)*(1.-smoothstep(1.85,1.87,radius))
    +smoothstep(1.91,1.92,radius)*(1.-smoothstep(2.04,2.08,radius))*.62
    +.48*(1.-smoothstep(.0,.012,abs(radius-2.15)));
  vec3 ring=mix(vec3(.41,.22,.55),vec3(1.48,.85,.51),.5+.5*sin(14.*radius));
  ring*=.29+smoothstep(.3,1.25,length(plane-max(0.,-dot(plane,light))*(-light)));
  float alpha=rings*layers;
  vec3 bg=mix(sky,ring,alpha);
  float edge=sqrt(max(0.,1.-r*r));
  vec3 n=q-ray*edge;
  vec2 planeUV=vec2(dot(n,normalize(vec3(.95,.29,0))),dot(n,axis));
  vec2 offset=(planeUV-vec2(.28,-.15))*vec2(1.,2.6);
  float spin=3.8*exp(-10.*dot(offset,offset));
  offset=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*offset;
  float lat=offset.y/2.6-.15+.063*fbm(q.xy*7.)+.019*fbm(q.xy*32.)+.007*sin(q.x*21.);
  float band=fbm(vec2(q.x*2.,lat*35.))+.083*sin(lat*207.)+.06*sin(lat*424.);
  vec3 gas=mix(vec3(.23,.112,.42),vec3(1.25,.68,.47),smoothstep(.22,.82,band));
  gas=mix(gas,vec3(.18,.43,.82),.48+.34*sin(13.*lat));
  float diff=dot(n,light);
  gas=gas*(.064+.85*smoothstep(-.26,.8,diff))+vec3(.008,.012,.065);
  gas+=mix(vec3(.07,.23,.76),vec3(1.1,.71,.55),smoothstep(-.9,.8,diff))*pow(1.-edge,2.4);
  if(t<dot(ray,c)-size*edge) gas=mix(gas,ring,alpha);
  return mix(bg,gas,1.-smoothstep(.993,1.003,r))+vec3(.08,.23,.67)*exp(-abs(1.-r)*31.)*(.9+.55*diff);
}
void main(){
  vec3 d=normalize(pos-cameraPosition);
  float y=max(.0,d.y);
  vec2 uv=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
  float haze=exp(-y*16.);
  float nebula=fbm(uv*vec2(6.,13.)+time*.003);
  vec3 night=vec3(.002,.004,.025)+vec3(.033,.012,.139)*exp(-y*6.)+
    vec3(.37,.036,.12)*exp(-y*21.)+vec3(.038,.041,.14)*pow(nebula,3.);
  vec3 day=mix(vec3(.009,.113,.38),vec3(1.14,.42,.18),haze*.81);
  vec3 sky=mix(night,day,daylight)+dusk*vec3(1.24,.19,.043)*exp(-y*5.);
  vec2 coord=uv+vec2(.016*time*.012,.08);
  sky+=(stars(coord,68.,.073)+stars(coord,136.,.115)*.51+stars(coord,29.,.027)*1.6)*1.6*(1.-.95*daylight);
  float x=uv.x;
  for(int i=0;i<3;i++){
    float k=float(i);
    float wave=.172+.069*sin(6.6*x+.081*time+k*.44)+.017*sin(23.*x-.12*time+k);
    float h=uv.y-wave-k*.024;
    float silk=noise(vec2(x*110.+time*.23,k))*.4+.6*fbm(vec2(x*12.-time*.07,k));
    vec3 hue=mix(vec3(.025,.95,.76),vec3(.12,.095,.76),smoothstep(-.04,.099,h));
    sky+=hue*(.085+.52*silk)*smoothstep(-.024,.01,h)*exp(-max(0.,h)*18.)*
      (.48+.4*sin(9.*x+k+time*.08))*(1.-daylight);
  }
  sky=planet(sky,d);
  for(int i=0;i<2;i++){
    float b=float(i);
    float r=distance(d,normalize(sun+vec3(b*.092,-b*.024,0.)));
    float size=.031-b*.015;
    vec3 tone=mix(vec3(1.,.43,.071),vec3(.53,.93,1.),b);
    sky+=tone*((1.-smoothstep(size-.001,size,r))*6.+.9*exp(-max(0.,r-size)*27.)+.058*exp(-r*5.));
  }
  float cloud=fbm(vec2(uv.x*6.+time*.007,uv.y*38.));
  sky+=vec3(.24,.087,.14)*smoothstep(.42,.84,cloud)*exp(-abs(d.y-.06)*12.);
  sky=mix(sky,vec3(.73,.091,.024)*(.24+cloud),storm*(.43+.54*haze));
  gl_FragColor=vec4(sky,1.);
}`,
  })
}

export function shieldShader() {
  return new ShaderMaterial({
    uniforms,
    vertexShader,
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
    fragmentShader:
      common +
      `
float hex(vec2 p) {
  vec2 period=vec2(1.,1.73205);
  vec2 a=mod(p,period)-.5*period, b=mod(p-.5*period,period)-.5*period;
  vec2 u=abs(dot(a,a)<dot(b,b)?a:b);
  return .5-max(u.x,dot(u,vec2(.5,.8660254)));
}
void main(){
  vec3 p=pos/vec3(106.,94.,106.);
  vec3 n=normalize(p/vec3(106.,94.,106.));
  float rim=pow(1.-abs(dot(n,normalize(cameraPosition-pos))),3.);
  vec2 grid=vec2(atan(p.x,p.z)*26.101,asin(min(.9999,p.y))*23.);
  float h=hex(grid);
  float line=1.-smoothstep(.006,.013+min(.095,fwidth(h)),h);
  float tick=exp(-37.*abs(fract(pos.y*.014-time*.066)-.5));
  float impact=0.;
  for(int i=0;i<3;i++){
    float t=time*.71+float(i)*.33333;
    float a=sin(floor(t)*34.+float(i)*5.)*1.21;
    float radius=distance(p,vec3(.8*sin(a),.6,.8*cos(a)));
    impact+=exp(-21.*abs(radius-fract(t)*.72))*(1.-fract(t));
  }
  float local=exp(-2.*abs(distance(pos,hit)-age*36.))*(1.-smoothstep(.1,1.46,age));
  float shock=local+storm*impact*1.69+pulse*exp(-1.8*abs(pos.y-94.*(1.-pulse)));
  float energy=.001+.055*rim+.009*tick+line*(.009+.103*rim+.042*tick)+shock*(.18+line*1.37);
  gl_FragColor=vec4(vec3(.047,.76,1.37)*energy,1.);
}`,
  })
}

// 晶芯沿矿物层理流动，扫描时局部产生向外传播的共振
export function mineralShader() {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    vertexShader,
    fragmentShader:
      common +
      `
void main(){
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  vec3 view=normalize(cameraPosition-pos);
  float edge=1.-abs(dot(n,view));
  vec2 layers=vec2(pos.x*.47+.19*pos.z,pos.y*1.2+.27*pos.z);
  float inclusion=fbm(layers*2.9);
  float band=sin(layers.y*.74+pos.x*2.+time*.57+inclusion*2.);
  float scan=exp(-5.*abs(length(pos-hit)-age*13.))*(1.-smoothstep(.38,1.57,age));
  vec3 tint=mix(vec3(.064,.008,.21),vec3(.59,.032,.86),.5+.45*band);
  tint=mix(tint,vec3(.024,.51,.94),smoothstep(.06,.76,edge)*.72);
  tint+=vec3(.22,.37,.95)*pow(inclusion,4.)+vec3(.17,.76,1.34)*scan;
  gl_FragColor=vec4(tint*(.68+1.38*power),1.);
}`,
  })
}

export function waterShader(environment: Texture) {
  return new ShaderMaterial({
    uniforms: { ...uniforms, swells: { value: maps('wave').normalMap }, hdr: { value: environment } },
    transparent: true,
    depthWrite: false,
    vertexShader,
    fragmentShader:
      common +
      `
    uniform sampler2D swells,hdr;
    void main(){
      vec2 p=pos.xz-vec2(51.,36.);
      float d=length(p*vec2(.936,1.09))+1.8*sin(p.y*.21+p.x*.14)+1.2*cos(p.x*.35-p.y*.13)+.54*cos(.53*p.y+.24*p.x);
      float shore=smoothstep(23.,34.,d);
      vec2 a=texture2D(swells,pos.xz*.046+time*vec2(.014,-.006)).xy-.5;
      vec2 b=texture2D(swells,pos.zx*.108+time*vec2(-.022,.011)+.04*a).yx-.5;
      float r=sin(length(p)*3.46-time*3.6)*exp(-.17*length(p));
      float scan=exp(-2.*abs(distance(pos,hit)-age*8.))*(1.-smoothstep(.3,2.,age));
      vec2 flow=a*.44+b*.29+normalize(p+.001)*(.037*r+.114*scan);
      vec3 n=normalize(vec3(flow.x,1.,flow.y));
      vec3 view=normalize(cameraPosition-pos),dir=reflect(-view,n);
      vec2 uv=vec2(.5+atan(dir.z,dir.x)/6.283185,.5+asin(clamp(dir.y,-1.,1.))/3.141593);
      vec3 sky=texture2D(hdr,uv).rgb*(.29+.67*daylight);
      float f=.047+.94*pow(1.-abs(dot(view,n)),4.);
      float caustic=pow(1.-abs(sin(24.*(a.x+b.y)+.7*time)),4.);
      float fallDist=length(vec2(p.x*.31,p.y+14.4));
      float foam=exp(-fallDist*.61)*smoothstep(.24,.74,.37+a.x+b.x);
      float streak=exp(-abs(dir.x)*6.)*smoothstep(.35,.85,-dir.z);
      vec3 body=mix(vec3(.002,.117,.24),vec3(.026,.67,.54),shore);
      body+=vec3(.028,.49,.57)*(.26*caustic+.31*scan+.23*r+.69*streak+.98*foam);
      vec3 rgb=mix(body*(.77+.53*power),sky+vec3(.03,.93,1.3)*streak,f);
      gl_FragColor=vec4(rgb,.69+.24*f-.46*shore);
    }`,
  })
}
export function fallShader() {
  return new ShaderMaterial({
    uniforms,
    vertexShader,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    fragmentShader:
      common +
      `
    void main(){
      float x=pos.x+.17*sin(pos.z*1.74+pos.y*.52+time);
      float y=pos.y+time*7.;
      float flow=fbm(vec2(x*2.7,y*.73));
      float jet=noise(vec2(11.*x,.29*y))+flow+.11*sin(32.*x+flow*4.);
      float foam=exp(-max(0.,pos.y)*.67)+.43*exp(-abs(pos.y-10.7));
      vec3 tint=mix(vec3(.007,.12,.32),vec3(.26,1.18,1.36),smoothstep(.47,1.84,jet+foam*.56));
      gl_FragColor=vec4(tint*(.68+.49*power),.09+.56*flow+foam*.22);
    }`,
  })
}
export function coreShader() {
  return new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader:
      common +
      `
  void main(){
    float u=atan(pos.x,pos.z), v=pos.y-time*3.;
    float eddies=fbm(vec2(u*3.+pos.y*.4,v*.17));
    float streak=.5+.5*sin(4.*u+v*.93+eddies*7.);
    vec3 liquid=mix(vec3(.008,.082,.214),vec3(.046,1.13,1.48),streak*eddies+.13);
    liquid+=vec3(.49,1.75,2.1)*pow(eddies,2.)*pow(streak,4.);
    gl_FragColor=vec4(liquid*(.62+.66*power),1.);
  }`,
  })
}
export function shaftShader(magnet = false) {
  return new ShaderMaterial({
    uniforms,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:
      common.replace('varying vec3 pos;', 'varying vec2 coord;') +
      `
    void main(){
      float side=pow(max(0.,sin(coord.x*3.14159)),2.);
      float ends=pow(max(0.,sin(coord.y*3.14159)),.58);
      float grain=noise(vec2(coord.x*17.,coord.y*1.8-time*.21));
      gl_FragColor=vec4(${magnet ? 'vec3(.06,.86,1.1)*(.14+.46*grain)*power' : 'mix(vec3(.12,.48,.83),vec3(1.,.73,.45),daylight)*(.019+.06*grain)*(1.-storm*.68)'},side*ends);
    }`,
  })
}
