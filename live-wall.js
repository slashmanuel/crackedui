/* Live wallpapers: one WebGL fragment shader per template, drawn over the template's still picture.
   Painted templates (midnight, cloud, lofi, ink) load their picture as a texture and bring parts of it to life
   (rain, mist, swaying plants, drifting clouds). 'dawn' (Study OS) and 'arena' (gamer) are drawn from scratch.
   setWallpaper() in app.js mounts a scene into the wallpaper layer; it stops by itself when that layer leaves.
   No WebGL, a shader error or a lost context: the canvas goes away and the still picture stays. */
(() => {
  const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const COMMON = `
precision highp float;
uniform vec2 R; uniform float T; uniform vec2 M; uniform sampler2D I; uniform vec2 IR; uniform float U1; uniform float U2;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}
// picture uv for this pixel, like background-size: cover, slightly zoomed so the pointer can move it a little
vec2 cover(){vec2 uv=gl_FragCoord.xy/R;uv.y=1.-uv.y;float ra=R.x/R.y,ia=IR.x/IR.y;
  vec2 s=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);return (uv-.5)*s/1.035+.5+M*vec2(.007,-.005);}
// slanted rain streaks in screen space
float rain(float speed){float r=0.;for(int i=0;i<3;i++){float fi=float(i);vec2 p=gl_FragCoord.xy/R.y;p.x+=p.y*.13;
  p*=vec2(70.+fi*55.,2.2+fi*.9);p.y+=T*speed*(1.+fi*.45)+fi*3.7;vec2 id=floor(p),f=fract(p);float h=h21(id+fi*7.3);
  float x=abs(f.x-.5-(h-.5)*.5);r+=step(.8,h)*smoothstep(.09,.0,x)*smoothstep(0.,.35,f.y)*smoothstep(1.,.75,f.y)*(.32-fi*.08);}return r;}
// a meteor now and then; a is the picture's aspect
float meteor(vec2 uv,float a,float every){float k=floor(T/every),ph=fract(T/every)*every;if(ph>1.1)return 0.;
  vec2 s=vec2(.25+h21(vec2(k,1.))*.6,.05+h21(vec2(k,2.))*.18),d=normalize(vec2(-1.,.42));vec2 hd=s+d*ph*.32;
  vec2 q=(uv-hd)*vec2(a,1.);vec2 dd=d*vec2(a,1.);float t=clamp(dot(-q,normalize(dd)),0.,.12);
  float dist=length(q+normalize(dd)*t);return smoothstep(.0025,0.,dist)*(1.-t/.12)*sin(ph/1.1*3.1416);}
`;

  const SCENES = {
    /* neon city in the rain: streaks, flickering signs, mist over the far towers, the odd lightning flash, wet roof */
    midnight: { tex: true, frag: `
void main(){vec2 uv=cover();
  float roof=smoothstep(.6,.75,uv.y)*smoothstep(.52,.72,uv.x);
  vec2 q=uv+vec2((n2(vec2(uv.x*70.,uv.y*120.-T*1.6))-.5)*.0035,0.)*roof;
  vec3 c=texture2D(I,q).rgb;
  float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=(mx-mn)/(mx+.001);
  float neon=smoothstep(.62,.92,mx)*smoothstep(.5,.75,sat);
  float h=n2(uv*vec2(26.,17.));float hq=floor(h*12.);
  float off=smoothstep(.7,.8,h)*step(.88,h21(vec2(floor(T*(6.+hq)),hq)));
  c*=1.-neon*off*.6;c+=c*neon*.16*sin(T*(1.3+hq*.15)+hq*2.3);
  float mist=fbm(vec2(uv.x*3.2-T*.025,uv.y*7.));
  c=mix(c,vec3(.32,.42,.58),smoothstep(.02,.2,uv.y)*smoothstep(.42,.18,uv.y)*smoothstep(.35,.75,mist)*.45);
  c+=vec3(.55,.7,.9)*rain(2.6)*.75;
  float lt=T/17.,li=floor(lt),lf=fract(lt)*17.;
  float flash=step(.55,h21(vec2(li,3.)))*(exp(-lf*7.)+.7*step(.35,lf)*exp(-(lf-.35)*9.));
  c+=vec3(.45,.55,.8)*flash*.32*(1.-uv.y*.7);
  gl_FragColor=vec4(c,1.);}` },

    /* pastel sky: clouds slowly breathing, light moving through them, the moon's glow, twinkling stars, a meteor */
    cloud: { tex: true, frag: `
void main(){vec2 uv=cover();float a=IR.x/IR.y;
  vec2 mo=vec2(.745,.19);float dm=length((uv-mo)*vec2(a,1.));
  vec2 w=vec2(fbm(uv*2.6+vec2(T*.018,0.)),fbm(uv*2.6+vec2(5.2,T*.014)))-.5;
  vec2 q=uv+w*.014*smoothstep(.05,.11,dm)*smoothstep(.12,.45,uv.y);
  vec3 c=texture2D(I,q).rgb;
  float lb=fbm(uv*vec2(1.6,2.4)+vec2(-T*.02,T*.004));
  c+=vec3(1.,.86,.8)*smoothstep(.56,.82,lb)*.07*smoothstep(.25,.7,uv.y);
  c+=vec3(1.,.95,.9)*exp(-dm*16.)*(.1+.035*sin(T*.7));
  vec2 sp=uv*vec2(a,1.)*48.;vec2 id=floor(sp);float h=h21(id);
  vec2 f=fract(sp)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.6;
  float tw=.5+.5*sin(T*(1.2+h*3.)+h*40.);
  c+=step(.972,h)*smoothstep(.07,0.,length(f))*tw*smoothstep(.42,.08,uv.y)*.8;
  c+=vec3(1.,.97,.95)*meteor(uv,a,13.)*.9;
  gl_FragColor=vec4(c,1.);}` },

    /* a sunset room: a breeze through the open window moves the plants, dust drifts in the beam, clouds pass,
       the record spins while music plays (U1) */
    lofi: { tex: true, frag: `
void main(){vec2 uv=cover();
  float wind=sin(T*.8)*.6+sin(T*1.9+1.3)*.4;
  float sL=smoothstep(.37,.3,uv.x)*smoothstep(.8,.3,uv.y)*smoothstep(.15,.3,uv.y);
  float sR=smoothstep(.85,.9,uv.x)*smoothstep(.97,.55,uv.y)*smoothstep(.5,.6,uv.y);
  vec2 q=uv;q.x+=(sL*(.78-uv.y)+sR*(.98-uv.y)*.7)*wind*.007;
  vec3 c=texture2D(I,q).rgb;
  float lum=dot(c,vec3(.299,.587,.114));
  float win=step(.43,uv.x)*step(uv.x,.86)*step(.1,uv.y)*step(uv.y,.42)*smoothstep(.6,.72,lum);
  float cl=fbm(vec2(uv.x*4.-T*.016,uv.y*11.));
  c=mix(c,c*1.03+vec3(.07,.04,.04),win*smoothstep(.5,.78,cl)*.65);
  // birds crossing the window now and then
  float bk=floor(T/26.),bp=fract(T/26.)*26.;
  for(int i=0;i<2;i++){float fi=float(i);vec2 b=vec2(.88-bp*.03-fi*.025,.2+h21(vec2(bk,fi))*.08+fi*.015+sin(bp*1.3+fi)*.004);
    vec2 d=(uv-b)*vec2(IR.x/IR.y,1.)*260.;float fl=sin(T*9.+fi*2.);d.x=abs(d.x);
    float wing=abs(d.y+fl*(d.x*.55-d.x*d.x*.18));c=mix(c,vec3(.25,.18,.17),step(d.x,1.8)*smoothstep(.5,.1,wing)*step(bp,12.)*win*.9);}
  vec2 bd=normalize(vec2(-1.,1.05));float perp=dot(uv-vec2(.5,.06),vec2(bd.y,-bd.x));
  float beam=smoothstep(-.02,.08,perp)*smoothstep(.3,.17,perp)*smoothstep(.95,.35,uv.y);
  c+=vec3(1.,.66,.36)*beam*(.6+.4*n2(vec2(perp*28.,T*.12)))*.06;
  float dust=0.;
  for(int i=0;i<3;i++){float fi=float(i);vec2 p=uv*vec2(IR.x/IR.y,1.)*(26.+fi*14.);
    p+=vec2(T*(.12+fi*.05),-T*(.07+fi*.03))+vec2(sin(T*.3+fi),cos(T*.25+fi*2.))*.4;
    vec2 id=floor(p),f=fract(p)-.5;float h=h21(id+fi*11.);f-=(vec2(h21(id+5.),h21(id+9.))-.5)*.7;
    dust+=step(.9,h)*smoothstep(.09-fi*.02,0.,length(f))*(.6+.4*sin(T*2.+h*30.));}
  c+=vec3(1.,.85,.6)*dust*(beam*3.+.08)*.35;
  vec2 rv=(uv-vec2(.551,.769))/vec2(.057,.021);float rr=length(rv);
  float ang=atan(rv.y,rv.x)-T*3.6*U1;
  float sheen=pow(abs(cos(ang)),14.)*smoothstep(1.,.86,rr)*smoothstep(.3,.42,rr);
  c+=sheen*.14;
  c*=1.+.02*sin(T*.45);
  gl_FragColor=vec4(c,1.);}` },

    /* ink and paper: mist drifts through the valleys, the pines sway a little, two birds cross the empty sky */
    ink: { tex: true, frag: `
void main(){vec2 uv=cover();
  float tr=smoothstep(.55,.63,uv.x)*smoothstep(.32,.45,uv.y)*smoothstep(.95,.72,uv.y);
  vec2 q=uv;q.x+=tr*sin(T*.6+uv.y*7.)*.0018*(.92-uv.y);
  vec3 c=texture2D(I,q).rgb;vec3 paper=vec3(.952,.945,.925);
  float m1=fbm(vec2(uv.x*2.4-T*.011,uv.y*6.5));
  float m2=fbm(vec2(uv.x*3.4+T*.008+4.,uv.y*9.));
  c=mix(c,paper,smoothstep(.45,.75,m1)*smoothstep(.3,.5,uv.y)*smoothstep(.76,.56,uv.y)*.8
              +smoothstep(.5,.8,m2)*smoothstep(.6,.75,uv.y)*smoothstep(1.02,.86,uv.y)*.55);
  float bk=floor(T/48.),bp=fract(T/48.)*48.;
  for(int i=0;i<2;i++){float fi=float(i);vec2 b=vec2(1.05-bp*.025-fi*.03,.2+h21(vec2(bk,4.))*.1+fi*.02+sin(bp*.7+fi)*.006);
    vec2 d=(uv-b)*vec2(IR.x/IR.y,1.)*190.;d.x=abs(d.x);float fl=sin(T*4.+fi*1.7)*.9+.3;
    float wing=abs(d.y+fl*(d.x*.6-d.x*d.x*.16));
    c=mix(c,vec3(.17,.17,.17),step(d.x,2.2)*smoothstep(.42,.08,wing*(1.+d.x*.2))*.85);}
  gl_FragColor=vec4(c,1.);}` },

    /* Study OS: a mountain lake whose time of day follows your focus session. U1 = 0 night (aurora), .6 dawn,
       1 morning; the sun clears the peaks as a session ends. U2 = the Rain sound: rain falls and rings the water. */
    dawn: { res: 1500, frag: `
vec3 pal(vec3 a,vec3 b,vec3 c,float d){return d<.6?mix(a,b,smoothstep(0.,.6,d)):mix(b,c,smoothstep(.6,1.,d));}
float ridged(float x,float s,float o){float v=0.,a=.5;for(int i=0;i<5;i++){float n=n2(vec2(x*s,o));v+=a*(1.-abs(n*2.-1.));s*=2.1;a*=.5;o+=11.;}return v;}
vec3 above(vec2 p,float hz,float d,vec3 top,vec3 mid,vec3 sunC,vec2 sun){
  float y=p.y;vec3 c=mix(mid,top,pow(smoothstep(hz,1.05,y),.8));
  float sd=length(p-sun);
  c+=sunC*(exp(-sd*4.)*.55+exp(-sd*22.)*.6)*smoothstep(.15,.6,d);
  c+=vec3(1.,.95,.85)*smoothstep(.034,.028,sd)*smoothstep(.45,.7,d);
  float night=1.-smoothstep(.22,.6,d);
  vec2 sp=p*110.;vec2 id=floor(sp);float h=h21(id);vec2 f=fract(sp)-.5-(vec2(h21(id+3.),h21(id+5.))-.5)*.7;
  c+=step(.972,h)*smoothstep(.07+.05*step(.995,h),0.,length(f))*1.3*(.55+.45*sin(T*(1.+h*4.)+h*50.))*night*smoothstep(hz+.05,hz+.3,y);
  float au=0.;vec3 ac=vec3(0.);
  for(int i=0;i<3;i++){float fi=float(i);float x=p.x*1.1+fi*.9;
    float base=.6+fi*.07+.09*sin(x*2.3+T*.05+fi*2.)+.05*sin(x*5.1-T*.07+fi)+.06*(fbm(vec2(x*1.7,T*.025+fi))-.5);
    float dy=y-base;float band=smoothstep(-.01,.0,dy)*exp(-max(dy,0.)*(9.-fi*2.))*smoothstep(.0,.4,sin(x*1.6+fi*1.3+T*.03)*.5+.5);
    float rays=.25+.75*pow(n2(vec2(x*30.+fi*5.,T*.12)),1.5);band*=rays*(.9-fi*.25);
    ac+=band*mix(vec3(.15,1.,.62),vec3(.55,.32,1.),smoothstep(0.,.22,dy));au+=band;}
  c+=ac*.6*(1.-smoothstep(.12,.45,d));
  vec3 haze=mix(mid,top,.15);
  float sx=p.x;
  float L0=hz+.07+.22*ridged(sx+3.,1.7,1.)*(1.-.45*exp(-pow((sx-sun.x)*3.,2.)));
  float L1=hz+.035+.16*ridged(sx+9.,1.7,5.);
  float L2=hz+.012+.08*ridged(sx+21.,2.6,9.);
  float tw=smoothstep(.15,-.35,sx)+smoothstep(.45,.85,sx);
  float cell=floor(sx*70.),fx=fract(sx*70.)-.5-(h21(vec2(cell,4.))-.5)*.4,th=(.3+.7*h21(vec2(cell,2.)))*.07*tw*step(.25,h21(vec2(cell,6.)));
  float L3=hz+.004+.02*n2(vec2(sx*6.,3.));float hf=(y-L3)/max(th,.0001);
  bool tree=hf>=0.&&hf<1.&&abs(fx)<(1.-hf)*.52*(.78+.22*abs(sin(hf*20.+cell)));
  vec3 dark=mix(vec3(.02,.03,.06),vec3(.08,.07,.1),d);
  float rim=smoothstep(.35,.8,d);
  if(y<L0){vec3 m=mix(dark,haze,.62);m+=sunC*exp(-(L0-y)*90.)*rim*.35;c=m;
}
  if(y<L1){c=mix(dark,haze,.4)+sunC*exp(-(L1-y)*120.)*rim*.18;}
  if(y<L2){c=mix(dark,haze,.2);}
  if(y<L3||tree){c=mix(dark,haze,.05);}
  float mist=fbm(vec2(p.x*3.-T*.02,y*30.));
  c=mix(c,mix(mid,vec3(1.),.15),smoothstep(.07,0.,abs(y-hz-.02))*smoothstep(.4,.8,mist)*(.25+.35*smoothstep(.3,.8,d)));
  return c;}
void main(){vec2 uv=gl_FragCoord.xy/R;float as=R.x/R.y;vec2 p=vec2((uv.x-.5)*as,uv.y)+M*vec2(.01,.006);
  float d=U1,hz=.34;
  vec3 top=pal(vec3(.012,.02,.06),vec3(.11,.13,.3),vec3(.33,.55,.85),d);
  vec3 mid=pal(vec3(.04,.08,.16),vec3(.95,.52,.38),vec3(1.,.86,.68),d);
  vec3 sunC=pal(vec3(1.,.5,.3),vec3(1.,.6,.32),vec3(1.,.85,.55),d);
  vec2 sun=vec2(.22,hz-.06+d*.36);
  vec3 c;
  if(p.y>=hz){c=above(p,hz,d,top,mid,sunC,sun);}
  else{float dep=hz-p.y;
    float rip=(n2(vec2(p.x*38.,p.y*260.-T*1.2))-.5)*(.004+dep*.02);
    vec2 r=vec2(p.x+rip,2.*hz-p.y+rip*.6);
    float rr=0.;
    if(U2>.01){vec2 g=vec2(p.x*20./(dep*3.+.2),p.y*60.);vec2 id=floor(g),f=fract(g)-.5;float h=h21(id);
      float tt=fract(T*.9+h);float ring=smoothstep(.05,0.,abs(length(f*vec2(1.,2.2))-tt*.5))*(1.-tt)*step(.5,h);rr=ring*U2;r.x+=rr*.004;}
    c=above(r,hz,d,top,mid,sunC,sun)*(.55+.25*smoothstep(0.,.25,dep));
    c=mix(c,top*.4,smoothstep(.0,.4,dep)*.5);
    float gl=pow(n2(vec2(p.x*90.,p.y*500.+T*1.5)),9.)*exp(-abs(p.x-sun.x)*(5.+dep*20.))*smoothstep(.3,.8,d);
    c+=sunC*gl*1.4+vec3(.6,.7,.8)*rr*.25;
    c+=mix(sunC,vec3(.6,.8,1.),.5)*exp(-dep*90.)*.06;}
  float night=1.-smoothstep(.2,.5,d);
  for(int i=0;i<9;i++){float fi=float(i);vec2 fp=vec2(-.15*as+sin(T*.11*(fi+1.)+fi*3.)*.35-fi*.04,hz+.012+.035*sin(T*.19*(fi+1.3)+fi));
    float fd=length(p-fp);c+=vec3(1.,.9,.45)*exp(-fd*340.)*(.5+.5*sin(T*2.3+fi*1.7))*night*.9;}
  c+=vec3(.6,.7,.85)*rain(2.2)*U2*.6;
  c*=1.-.25*length((uv-.5)*vec2(.9,1.2));
  c+=(h21(gl_FragCoord.xy+fract(T)*100.)-.5)*.022;
  gl_FragColor=vec4(c,1.);}` },

    /* gamer: a hex arena floor under a dark sky; a heartbeat pulse runs out from the centre, the tiles under the
       pointer light up, the edge colour sweeps through RGB around the accent (U1 = accent hue 0..1) */
    arena: { res: 1500, frag: `
vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
float hexd(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}
float ring(vec2 p,float r,float w){return exp(-abs(length(p)-r)/w);}
vec3 sky(vec2 uv,float hz,vec3 acc,float wide){
  vec3 c=mix(vec3(.008,.01,.018),vec3(.03,.018,.055),smoothstep(.55,hz,uv.y));
  vec2 rc=uv-vec2(0.,hz+.19);float r=length(rc),a=atan(rc.y,rc.x)/6.2832;
  float beat=.8+.2*exp(-fract(T*.35)*6.);
  c+=acc*(ring(rc,.27,.0028*wide)+ring(rc,.27,.022*wide)*.3)*beat;
  c+=acc*step(.5,fract(a*5.+T*.035))*ring(rc,.315,.0022*wide)*.6;
  c+=hue(U1+.08)*step(.88,fract(a*60.-T*.06))*smoothstep(.007*wide,0.,abs(r-.232))*.5;
  c+=acc*step(.96,fract(a*2.-T*.09))*ring(rc,.36,.003*wide)*.8;
  c+=acc*exp(-r*5.5)*.05+acc*exp(-abs(uv.y-hz)*11.)*.16;
  return c;}
void main(){float as=R.x/R.y;vec2 uv=(gl_FragCoord.xy-.5*R)/R.y+M*vec2(.012,.006);float hz=-.03;
  vec3 acc=hue(U1);vec3 c;
  if(uv.y>=hz){c=sky(uv,hz,acc,1.);}
  else{float dep=.28/(hz-uv.y);
    vec2 w=vec2(uv.x*dep,dep+T*.45)*1.3;
    vec2 r=vec2(1.,1.7320508),h=r*.5;vec2 a=mod(w,r)-h,b=mod(w-h,r)-h;vec2 gv=dot(a,a)<dot(b,b)?a:b;vec2 id=w-gv;
    float edge=.5-hexd(gv);
    float wave=fract(T*.35);
    float pulse=exp(-abs(length(vec2(uv.x*dep,dep-7.))-wave*10.)*1.4)*(1.-wave);
    vec2 m=M*vec2(.5*as,.5);float hover=0.;
    if(m.y<hz-.005){float md=.28/(hz-m.y);hover=exp(-length(id-vec2(m.x*md,md+T*.45)*1.3)*1.1);}
    float rnd=h21(id);float lit=step(.94,rnd)*(.5+.5*sin(T*2.+rnd*30.));
    vec3 ec=hue(U1+.05*sin(id.x*.21-T*.6)+.035*sin(id.y*.13+T*.4));
    float fog=exp(-dep*.085);
    float line=smoothstep(.05,0.,edge);
    c=vec3(.005,.006,.01)+ec*line*(.25+pulse*1.5+hover*1.8)*fog+ec*(lit*.1+hover*.2+pulse*.05)*smoothstep(0.,.3,edge)*fog;
    vec2 rf=vec2(uv.x+(n2(vec2(uv.x*30.,dep*3.))-.5)*.012,2.*hz-uv.y);
    c+=sky(rf,hz,acc,3.)*.3*smoothstep(-.5,hz,uv.y);}
  vec2 ep=uv*vec2(13.,7.)+vec2(0.,-T*.09);vec2 eid=floor(ep),ef=fract(ep)-.5;float eh=h21(eid);
  ef-=(vec2(h21(eid+3.),h21(eid+8.))-.5)*.7+vec2(sin(T*.6+eh*20.)*.08,0.);
  c+=acc*step(.82,eh)*smoothstep(.05,0.,length(ef))*(.5+.5*sin(T*3.+eh*40.))*smoothstep(.45,hz,uv.y)*.7;
  c*=1.-.3*length(uv*vec2(.6,1.1));
  c+=(h21(gl_FragCoord.xy+fract(T)*100.)-.5)*.02;
  gl_FragColor=vec4(c,1.);}` },
  };

  function mount(layer, kind, picture, opt = {}) {
    const def = SCENES[kind];
    if (!def) return;
    const cv = document.createElement('canvas');
    cv.className = 'live-wall';
    cv.style.opacity = '0';
    layer.append(cv);
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return cv.remove();
    const prog = build(gl, def.frag);
    if (!prog) return cv.remove();
    const loc = Object.fromEntries(['R', 'T', 'M', 'I', 'IR', 'U1', 'U2'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);

    let ready = !def.tex, imgW = 16, imgH = 9, raf = 0, last = 0, t0 = performance.now(), resizeT = 0, dead = false;
    const mouse = [0, 0], mt = [0, 0], u = [0, 0];
    if (def.tex) {
      const img = new Image();
      img.onload = () => {
        if (dead) return;
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        imgW = img.naturalWidth; imgH = img.naturalHeight; ready = true; draw(opt.t ?? 0); go();
      };
      img.onerror = () => stopAll(true);
      img.src = picture;
    }
    function size() {
      const W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 1, (def.res || 1920) / W);
      cv.width = Math.max(2, Math.round(W * k)); cv.height = Math.max(2, Math.round(H * k));
      gl.viewport(0, 0, cv.width, cv.height);
    }
    hueAt = 0; // the template sets its accent right after this mount: read it fresh on the first frame
    const targets = () => (opt.u ? opt.u : kind === 'dawn' ? dawnTargets() : kind === 'arena' ? [accentHue(), 0] : kind === 'lofi' ? [document.documentElement.dataset.playing ? 1 : 0, 0] : [0, 0]);
    function draw(t) {
      if (!ready || dead) return;
      gl.useProgram(prog);
      gl.uniform2f(loc.R, cv.width, cv.height); gl.uniform1f(loc.T, t);
      gl.uniform2f(loc.M, mouse[0], mouse[1]); gl.uniform2f(loc.IR, imgW, imgH);
      gl.uniform1i(loc.I, 0); gl.uniform1f(loc.U1, u[0]); gl.uniform1f(loc.U2, u[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (cv.style.opacity === '0') requestAnimationFrame(() => { cv.style.opacity = '1'; });
    }
    function frame(now) {
      raf = 0;
      if (!cv.isConnected && joined) return stopAll();
      if (document.hidden || RM() || opt.still) return;
      if (now - last >= 33) { // 30 fps keeps the GPU calm under the windows
        const k = last ? Math.min(1, (now - last) / 600) : 1;
        last = now;
        const tg = targets();
        u[0] += (tg[0] - u[0]) * (kind === 'arena' ? 1 : k * 0.35); u[1] += (tg[1] - u[1]) * k * 0.5;
        mouse[0] += (mt[0] - mouse[0]) * k * 0.6; mouse[1] += (mt[1] - mouse[1]) * k * 0.6;
        draw((now - t0) / 1000 + 40);
      }
      raf = requestAnimationFrame(frame);
    }
    const go = () => { if (!raf && ready && !dead && !document.hidden && !RM() && !opt.still) { last = 0; raf = requestAnimationFrame(frame); } };
    const onMove = (e) => { mt[0] = (e.clientX / innerWidth) * 2 - 1; mt[1] = 1 - (e.clientY / innerHeight) * 2; };
    const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (!dead) { size(); draw(opt.t ?? 40); } }, 150); };
    const onLost = (e) => { e.preventDefault(); stopAll(true); };
    function stopAll(removeCanvas) {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf); raf = 0; clearTimeout(resizeT);
      document.removeEventListener('visibilitychange', go);
      removeEventListener('resize', onResize); removeEventListener('pointermove', onMove);
      cv.removeEventListener('webglcontextlost', onLost);
      gone.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext(); // browsers cap live contexts; give this one back
      if (removeCanvas) cv.remove();
    }
    // clean up as soon as the layer leaves the page, even when no frame is running (hidden tab, reduced motion)
    let joined = false;
    const gone = new MutationObserver(() => { if (cv.isConnected) joined = true; else if (joined) stopAll(); });
    gone.observe(document.getElementById('wallpaper') || document.body, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', go);
    addEventListener('resize', onResize);
    addEventListener('pointermove', onMove, { passive: true });
    cv.addEventListener('webglcontextlost', onLost);
    size();
    const first = targets(); u[0] = first[0]; u[1] = first[1];
    draw(opt.t ?? 40);
    go();
  }

  function build(gl, frag) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('live wallpaper:', gl.getShaderInfoLog(s)); return null; } return s; };
    const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, COMMON + frag);
    if (!v || !f) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  // Study OS: idle is night; a work session walks the sky to sunrise; a break is morning
  function dawnTargets() {
    const F = window.CrackedFocus?.state, p = window.CrackedFocus?.progress?.() || 0;
    const day = !F || F.phase === 'idle' ? 0.08 : F.phase === 'break' ? 1 : 0.14 + p * 0.78;
    return [day, window.CrackedDesk?.raining?.() || 0];
  }
  let hueAt = 0, hueV = 0.25;
  function accentHue() { // read the accent at most 4 times a second; it is a hex or, once eased by CSS, rgb()
    if (performance.now() - hueAt < 250) return hueV;
    hueAt = performance.now();
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const hx = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(v), rg = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(v);
    const c = hx ? hx.slice(1).map((x) => parseInt(x, 16)) : rg ? rg.slice(1).map(Number) : null;
    if (!c) return hueV;
    const [r, g, b] = c.map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return hueV;
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (hueV = ((h / 6) + 1) % 1);
  }

  window.CrackedLive = { mount };
})();
