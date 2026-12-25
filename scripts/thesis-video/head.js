// The head, as one GLSL volume. The points of light and every MRI slice are
// read from these same functions, so they always line up. All of it is invented:
// no patient's images are used.
// Head space: x to the side, y up, z to the front. The skull is about 1.3 wide.
window.HEAD = /* glsl */ `
uniform vec4 uTum;    // tumour: centre and radius
uniform vec4 uVar;    // width, length, noise seed, contrast

float h13(vec3 p){ uvec3 q=uvec3(ivec3(floor(p))+4096); q=q*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*vn(p)+.27*vn(p*2.1+7.)+.15*vn(p*4.3+3.)+.08*vn(p*8.7+1.); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ell(vec3 p,vec3 c,vec3 r){ vec3 q=(p-c)/r; float a=length(q),b=length(q/r); return a*(a-1.)/max(b,1e-4); }
float cap(vec3 p,vec3 a,vec3 b,float r0,float r1){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r0,r1,h); }

const vec3 CC=vec3(0,.22,-.08), CR=vec3(.625,.63,.82);

float scalp(vec3 p){ vec3 q=vec3(abs(p.x),p.yz);
  float d=ell(p,CC,CR+vec3(.13,.13,.12));
  d=smin(d,ell(p,vec3(0,-.42,.34),vec3(.50,.66,.52)),.16);
  d=smin(d,ell(q,vec3(.27,-.15,.42),vec3(.37,.40,.42)),.14);
  d=smin(d,ell(q,vec3(.24,-.13,.66),vec3(.21,.20,.21)),.12);
  d=smin(d,ell(p,vec3(0,-.30,.90),vec3(.085,.17,.15)),.10);
  d=smin(d,ell(p,vec3(0,-.90,.62),vec3(.20,.15,.18)),.14);
  d=smin(d,cap(p,vec3(0,-.45,-.22),vec3(0,-1.6,-.34),.38,.40),.18);
  d=smin(d,ell(q,vec3(.76,-.16,-.12),vec3(.05,.17,.10)),.05);
  return d; }

// The floor of the skull: three steps, high at the front and low at the back.
float floorY(vec3 p){ float w=.03*(vn(p*6.+2.)-.5);
  float y=mix(-.02,-.31,smoothstep(1.12,.80,length((vec2(abs(p.x),p.z)-vec2(.37,.05))/vec2(.29,.31))+w));
  y=mix(y,-.07,smoothstep(.17,.10,abs(p.x))*smoothstep(.32,.2,p.z));
  return mix(y,-.47,1.-smoothstep(-.24,-.06,p.z+w)); }
float petrous(vec3 p){ vec3 q=vec3(abs(p.x),p.yz);
  float d=cap(q,vec3(.60,-.21,-.24),vec3(.17,-.17,.03),.135,.055);
  return smin(d,ell(q,vec3(.60,-.36,-.24),vec3(.085,.16,.11)),.06); }
float cavity(vec3 p){ return smax(smax(ell(p,CC,CR),(floorY(p)-p.y)*.75,.06),-petrous(p),.04); }
float orbit(vec3 p){ vec3 q=vec3(abs(p.x),p.yz); q.x-=.30*(p.z-.62); return ell(q,vec3(.225,-.12,.60),vec3(.140,.128,.27)); }
float nasal(vec3 p){ return ell(p,vec3(0,-.33,.76),vec3(.10-.10*(p.y+.33),.135,.17)); }

float bone(vec3 p){ vec3 q=vec3(abs(p.x),p.yz);
  float c=cavity(p), v=max(-c,c-.055);
  v=max(v,-cap(p,vec3(0,-.3,-.24),vec3(0,-.8,-.26),.13,.13));          // the opening for the spine
  float f=ell(q,vec3(.0,-.42,.55),vec3(.225,.245,.205));                    // upper jaw
  f=smin(f,ell(q,vec3(.32,-.29,.58),vec3(.105,.085,.11)),.07);            // cheek
  f=smin(f,cap(q,vec3(.29,-.32,.60),vec3(.20,-.56,.60),.05,.045),.07);
  f=smin(f,cap(q,vec3(.38,-.27,.55),vec3(.63,-.23,.06),.036,.032),.04);  // cheek arch
  f=smin(f,cap(q,vec3(.40,.02,.60),vec3(.37,-.24,.62),.036,.04),.04);    // side of the eye socket
  f=smin(f,cap(q,vec3(.08,.02,.74),vec3(.38,.02,.62),.05,.04),.05);      // brow
  f=smin(f,cap(q,vec3(.0,-.02,.76),vec3(.0,-.19,.86),.05,.030),.04);     // nose
  float o=orbit(p); f=max(f,-o); v=max(v,-o);
  f=max(f,-nasal(p));
  float j=smin(cap(q,vec3(0,-.90,.66),vec3(.24,-.86,.50),.068,.062),cap(q,vec3(.24,-.86,.50),vec3(.44,-.72,.10),.062,.05),.05);
  j=smin(j,cap(q,vec3(.44,-.72,.10),vec3(.50,-.30,.02),.052,.036),.05);
  j=smin(j,cap(q,vec3(.0,-.80,.70),vec3(.21,-.78,.54),.05,.05),.05);
  float a=atan(q.x,q.z-.42), k=(fract(a*5.6)-.5)/5.6*.28;                 // teeth
  float t=max(length(vec2(length(q.xz-vec2(0,.42))-.275,k*.9))-.021,abs(abs(p.y+.665)-.048)-.042);
  t=max(t,.46-p.z);
  float s=1e3; { float y=(p.y+.62)/.135; float n=clamp(floor(y+.5),-6.,0.); vec3 r=p-vec3(0,-.62+n*.135,-.24+.012*n);
    s=max(length(r.xz)-.125,abs(r.y)-.045); s=min(s,cap(r,vec3(0,0,-.1),vec3(0,-.05,-.26),.035,.02)); s=min(s,cap(vec3(abs(r.x),r.yz),vec3(.1,0,-.06),vec3(.21,0,-.08),.035,.028)); }
  return min(min(min(v,f),min(j,t)),min(s,petrous(p))); }

float tentY(vec3 p){ return -.02+.10*smoothstep(-.2,-.75,p.z)-.12*smoothstep(.2,.55,abs(p.x)); }
float brainstem(vec3 p){ return smin(cap(p,vec3(0,.04,-.10),vec3(0,-.75,-.25),.105,.075),ell(p,vec3(0,-.13,-.10),vec3(.155,.13,.115)),.05); }
float cerebellum(vec3 p){ float d=ell(vec3(abs(p.x),p.yz),vec3(.18,-.21,-.50),vec3(.33,.20,.27));
  d=smax(d,cavity(p)+.03,.03); return d+.012*(.5+.5*sin(p.y*95.+vn(p*7.)*5.)); }
float gyri(vec3 p){ vec3 w=p+.09*(vec3(vn(p*5.+uVar.z),vn(p*5.+9.),vn(p*5.+21.))-.5);
  return min(abs(vn(w*8.5+uVar.z)-.5),abs(vn(w*8.5+31.)-.5)*1.25); }
float cerebrum(vec3 p){ float d=cavity(p)+.028;
  d=smax(d,.013-abs(p.x),.03);
  d=max(d,mix(-1.,tentY(p)-p.y,1.-smoothstep(-.26,-.12,p.z)));
  return d+.055*(1.-smoothstep(.0,.13,gyri(p))); }
float tumour(vec3 p){ return length(p-uTum.xyz)-uTum.w*(.80+.42*fbm(p*7.+uVar.z)); }

// What an MRI after contrast would show at a point.
float mri(vec3 p){
  p.xz*=uVar.xy; p.xz+=.035*(vec2(vn(p*3.+uVar.z),vn(p*3.+uVar.z+40.))-.5); float s=scalp(p); if(s>0.) return 0.;
  vec3 q=vec3(abs(p.x),p.yz); float n=fbm(p*9.+uVar.z), fine=vn(p*60.+uVar.z);
  float I=mix(.24+.22*n,.66+.25*n,smoothstep(-.085,-.02,s));
  I=mix(I,.42,smoothstep(-.016,-.004,s));
  float o=orbit(p);
  if(o<0.){ I=.72+.12*n; I=mix(I,.30,1.-smoothstep(.012,.022,abs(q.x-.10-.30*(q.z-.36))));
    float e=length(q-vec3(.245,-.12,.70)); I=mix(I,.46,1.-smoothstep(.112,.120,e)); I=mix(I,.09,1.-smoothstep(.096,.104,e));
    I=mix(I,.36,1.-smoothstep(.035,.045,length((q-vec3(.25,-.12,.775))*vec3(1,1,1.8)))); }
  float nose=ell(p,vec3(0,-.25,.56),vec3(.135,.30,.33));
  if(nose<0.){ float tb=smoothstep(.45,.75,fbm(vec3(q.x*16.,p.y*6.,p.z*5.)+2.)); I=.03+.5*tb; I=mix(I,.42,1.-smoothstep(.006,.013,abs(p.x))); }
  float c=cavity(p), b=bone(p);
  if(b<0.){ I=.05; I+=.38*smoothstep(-.018,-.034,b)*step(0.,c); }
  float pt=petrous(p); if(pt<0.) I=.05+.30*smoothstep(.62,.80,vn(p*26.+4.))*smoothstep(.38,.5,q.x)+.16*(1.-smoothstep(.015,.03,length(q.xz-vec2(.36,-.09))));
  if(c<0.){
    I=.12;
    float cb=cerebrum(p), ce=cerebellum(p), st=brainstem(p);
    if(cb<0.) I=mix(.36,.50,smoothstep(-.035,-.075,cb))+.05*(n-.5);
    if(ce<0.) I=.41+.040*sin(length((p-vec3(sign(p.x)*.12,-.2,-.30))*vec3(1.,1.,1.3))*120.+n*16.)*smoothstep(-.01,-.05,ce)+.16*(n-.5);
    if(st<0.) I=.47+.06*(n-.5);
    float ve=min(ell(q,vec3(.09,.24,-.02),vec3(.055,.10,.30)),ell(p,vec3(0,-.17,-.27),vec3(.055,.07,.035)));
    I=mix(I,.10,1.-smoothstep(-.01,.01,ve));
    I=mix(I,.62,.6*(1.-smoothstep(.0,.012,-c)));
    I=mix(I,.74,(1.-smoothstep(.0,.012,abs(p.x)))*step(p.z,-.62)*.8);
  }
  float ves=min(length(q.xz-vec2(.125,.115))-.020,min(length(p.xz-vec2(.012,.055))-.014,length((q.xz-vec2(.50,-.40))*vec2(1.,.6))-.026));
  I=mix(I,.95,1.-smoothstep(-.004,.006,ves));
  if(uTum.w>0.){ float t=tumour(p);
    I=mix(I,.16,(1.-smoothstep(.0,.022,t))*step(0.,t)*.6);
    I=mix(I,.80+.30*(fbm(p*17.+uVar.z)-.45),1.-smoothstep(-.012,.004,t)); }
  I*=uVar.w*(1.06-.22*length(p.xz)); I+=.05*(fine-.5)+.05*(h13(p*900.+uVar.z)-.5);
  return clamp(I,0.,1.); }
`;
