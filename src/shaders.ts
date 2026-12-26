import { AdditiveBlending, BackSide, DoubleSide, ShaderMaterial } from 'three'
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
  vec3 c=normalize(mix(vec3(-.294,.069,-1.),vec3(-.065,.16,-1.),narrow));
  float size=mix(.093,.078,narrow);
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
    +smoothstep(1.71,1.72,radius)*(1.-smoothstep(1.85,1.87,radius))
    +smoothstep(1.91,1.92,radius)*(1.-smoothstep(2.04,2.08,radius))*.62
    +.48*(1.-smoothstep(.0,.012,abs(radius-2.15)));
  vec3 ring=mix(vec3(.41,.22,.55),vec3(1.48,.85,.51),.5+.5*sin(14.*radius));
  ring*=.29+smoothstep(.3,1.25,length(plane-max(0.,-dot(plane,light))*(-light)));
  float alpha=rings*layers;
  vec3 bg=mix(sky,ring,alpha);
  float edge=sqrt(max(0.,1.-r*r));
  vec3 n=q-ray*edge;
  float lat=dot(n,axis)+.044*fbm(q.xy*6.)+.008*sin(q.x*21.);
  float band=fbm(vec2(q.x*2.,lat*32.))+.06*sin(lat*210.);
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
  vec3 day=mix(vec3(.012,.149,.49),vec3(1.22,.43,.17),haze);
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
    float r=distance(d,normalize(sun+vec3(b*.116,-b*.048,0.)));
    float size=.036-b*.018;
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
  vec3 p=pos/vec3(18.,13.8,18.);
  vec3 n=normalize(p/vec3(18.,13.8,18.));
  float rim=pow(1.-abs(dot(n,normalize(cameraPosition-pos))),3.);
  vec2 grid=vec2(atan(p.x,p.z)*16.552,asin(min(.9999,p.y))*15.);
  float h=hex(grid);
  float line=1.-smoothstep(.006,.013+min(.095,fwidth(h)),h);
  float tick=exp(-37.*abs(fract(pos.y*.071-time*.066)-.5));
  float impact=0.;
  for(int i=0;i<3;i++){
    float t=time*.71+float(i)*.33333;
    float a=sin(floor(t)*34.+float(i)*5.)*1.21;
    float radius=distance(p,vec3(.8*sin(a),.6,.8*cos(a)));
    impact+=exp(-21.*abs(radius-fract(t)*.72))*(1.-fract(t));
  }
  float local=exp(-2.*abs(distance(pos,hit)-age*7.))*(1.-smoothstep(.1,1.46,age));
  float shock=local+storm*impact*1.69+pulse*exp(-1.8*abs(pos.y-14.*(1.-pulse)));
  float energy=.003+.094*rim+.017*tick+line*(.027+.16*rim+.08*tick)+shock*(.18+line*1.37);
  gl_FragColor=vec4(vec3(.047,.76,1.37)*energy,1.);
}`,
  })
}

export function waterShader() {
  return new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader:
      common +
      `
void main(){
  vec2 v=pos.xz-vec2(6.75,5.65);
  float d=length(v);
  float a=fbm(v*2.+time*.24);
  float b=fbm(v*5.+a-time*.17);
  float r=sin(15.*d-time*3.5+1.4*b);
  r+=exp(-4.*abs(distance(pos,hit)-age*2.8))*(1.-smoothstep(.3,2.,age));
  vec3 n=normalize(vec3((a-.5)*.68,1.,(b-.5)*.78)+.14*vec3(v.x,0.,v.y)*r);
  float f=1.-abs(dot(n,normalize(cameraPosition-pos)));
  float reflectance=pow(max(0.,dot(reflect(normalize(pos-cameraPosition),n),normalize(vec3(.24,.58,-.8)))),32.);
  vec3 color=mix(vec3(.001,.028,.11),vec3(.009,.38,.55),a*b*1.73+.14*r);
  color+=vec3(.065,.026,.21)*f*f+vec3(.16,1.,1.14)*(1.-smoothstep(.0,.045,abs(r-.85)))*a*.43;
  color+=vec3(.093,.52,.89)*(.43*reflectance+.47*exp(-2.*d)+.37*exp(-7.*abs(d-3.5)));
  gl_FragColor=vec4(color*(.39+.49*power),1.);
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
  vec2 layers=vec2(pos.x+.19*pos.z,pos.y*4.+.27*pos.z);
  float inclusion=fbm(layers*2.9);
  float band=sin(layers.y*.74+pos.x*2.+time*.57+inclusion*2.);
  float scan=exp(-5.*abs(length(pos-hit)-age*5.))*(1.-smoothstep(.38,1.57,age));
  vec3 tint=mix(vec3(.064,.008,.21),vec3(.59,.032,.86),.5+.45*band);
  tint=mix(tint,vec3(.024,.51,.94),smoothstep(.06,.76,edge)*.72);
  tint+=vec3(.22,.37,.95)*pow(inclusion,4.)+vec3(.17,.76,1.34)*scan;
  gl_FragColor=vec4(tint*(.28+.61*power),1.);
}`,
  })
}
