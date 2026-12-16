// 怪獸館的寫實巨獸「荒頸獸 RUDO」：用 WebGL 光線步進（SDF）即時算出立體造型，
// 皮膚有瘤狀起伏與龜裂（3D 雜訊位移），打光是「下方火光＋後方探照燈輪廓光＋環境遮蔽＋地面濃霧」，
// 沒有瞳孔的白眼在暗處發亮。尾巴是 12 節的立體鏈，可以真的繞著身體甩到鏡頭前。
// 造型為原創：直立駝背、粗頸、脖子一圈往外炸開的岩片（招牌），背上是參差的斷裂岩片。

const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FS = `
precision highp float;
uniform vec2 uRes; uniform vec2 uCen; uniform float uF; uniform vec3 uCam; uniform vec3 uOrg;
uniform float uT; uniform float uJaw; uniform float uHead; uniform float uBreathe; uniform float uFire; uniform float uScale;
uniform vec4 uTail[12]; uniform float uMode;
float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vnoise(p)*.5+vnoise(p*2.03)*.25+vnoise(p*4.01)*.125+vnoise(p*8.1)*.0625;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float sdE(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdRC(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a,pa=p-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(r1,r2,h);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// 岩片：由底部往 dir 方向尖起，截面扁
float shard(vec3 p,vec3 b,vec3 dir,float len,float w){vec3 q=p-b;float h=clamp(dot(q,dir)/len,0.,1.);vec3 r=q-dir*len*h;r.z*=2.4;return length(r)-w*(1.-h)*(1.-h*.15)-.004;}
float gMat;
float body(vec3 p){
 float br=uBreathe*.012;
 float d=sdRC(p,vec3(.3,1.25,0.),vec3(-.04,2.2,0.),.55+br,.5+br);
 d=smin(d,sdE(p-vec3(.08,1.58,0.),vec3(.52,.68,.47+br)),.25);
 d=smin(d,sdE(p-vec3(-.06,2.08,0.),vec3(.42,.4,.6)),.2);
 d=smin(d,sdRC(p,vec3(-.1,2.32,0.),vec3(-.42,2.9,0.),.4,.27),.18);
 // 腿、手（左右對稱）
 vec3 q=vec3(p.x,p.y,abs(p.z));
 d=smin(d,sdE(q-vec3(.36,1.05,.36),vec3(.44,.6,.33)),.14);
 d=smin(d,sdRC(q,vec3(.32,.72,.4),vec3(.42,.17,.43),.26,.18),.1);
 d=smin(d,sdE(q-vec3(.22,.08,.43),vec3(.42,.12,.25)),.08);
 d=smin(d,sdRC(q,vec3(-.2,2.0,.48),vec3(-.48,1.74,.56),.15,.11),.08);
 d=smin(d,sdRC(q,vec3(-.48,1.74,.56),vec3(-.74,1.62,.5),.11,.085),.05);
 return d;
}
float claws(vec3 p){vec3 q=vec3(p.x,p.y,abs(p.z));float d=1e3;
 for(int i=0;i<3;i++){float z=.34+float(i)*.09;d=min(d,sdRC(q,vec3(-.12,.06,z),vec3(-.3,.01,z+.02),.05,.006));}
 for(int i=0;i<3;i++){float z=.44+float(i)*.06;d=min(d,sdRC(q,vec3(-.8,1.6,z),vec3(-.9,1.43,z-.01),.03,.004));}
 return d;}
float head(vec3 p,out float m){
 vec3 h=(p-vec3(-.5,2.95,0.))/1.15;h.xy=rot(uHead)*h.xy;
 vec3 hz=vec3(h.x,h.y,abs(h.z));
 float d=sdE(h-vec3(-.16,.05,0.),vec3(.32,.19,.21));
 d=smin(d,sdRC(h,vec3(-.22,.03,0.),vec3(-.58,-.01,0.),.15,.095),.1);
 d=smin(d,sdE(hz-vec3(-.3,.12,.11),vec3(.15,.07,.085)),.05);
 d=smin(d,sdE(hz-vec3(-.02,0.,.13),vec3(.18,.14,.1)),.06);
 d=max(d,-(length(hz-vec3(-.33,.075,.165))-.045));
 // 下顎（以後方為軸張開）
 vec3 j=h-vec3(-.02,-.06,0.);j.xy=rot(uJaw*.55)*j.xy;
 float jd=sdRC(j,vec3(0.),vec3(-.5,-.06,0.),.13,.075);
 d=smin(d,jd,.05);
 m=0.;
 float eye=length(hz-vec3(-.335,.075,.155))-.028; if(eye<d){d=eye;m=2.;}
 // 牙：上排向下、下排向上（重複排列）
 float tx=clamp(h.x,-.58,-.14);float cx=floor(tx/.045+.5)*.045;
 float t1=sdRC(vec3(h.x,h.y,abs(h.z)),vec3(cx,-.06,.06),vec3(cx+.005,-.13-.03*uJaw,.06),.02,.003);
 float t2=sdRC(vec3(j.x,j.y,abs(j.z)),vec3(cx+.02,-.02,.05),vec3(cx+.02,.05,.05),.017,.003);
 float te=min(t1,t2); if(te<d){d=te;m=3.;}
 if(uJaw>.05){float mo=sdE(h-vec3(-.25,-.1,0.),vec3(.25,.05+uJaw*.06,.12)); if(mo<d){d=mo;m=4.;}}
 return d*1.15;}
float spines(vec3 p){
 float d=1e3;
 for(int i=0;i<7;i++){float t=float(i)/6.;
  vec3 dir=normalize(vec3(mix(.3,.95,t),mix(1.,.5,t),0.));
  vec3 b=vec3(mix(-.12,.72,t),mix(2.45,1.4,t),0.)+dir*mix(.3,.42,t);
  d=min(d,shard(p,b,dir,mix(.55,.24,t)+.07*sin(float(i)*2.7),mix(.12,.06,t)));}
 // 招牌：脖子一圈往外炸開的岩片（往上、往後、往兩側）
 vec3 c=vec3(-.2,2.62,0.);
 vec3 D[10];
 D[0]=vec3(.25,1.,0.);D[1]=vec3(-.25,1.,.05);D[2]=vec3(.75,.7,0.);D[3]=vec3(1.,.15,0.);D[4]=vec3(.15,.85,.62);
 D[5]=vec3(.15,.85,-.62);D[6]=vec3(.65,.45,.65);D[7]=vec3(.65,.45,-.65);D[8]=vec3(-.55,.75,.45);D[9]=vec3(-.55,.75,-.45);
 for(int i=0;i<10;i++){vec3 dir=normalize(D[i]);float L=.5+.22*fract(sin(float(i)*12.9)*43.7);
  d=min(d,shard(p,c+dir*.3,dir,L,.11));}
 return d;}
float tail(vec3 p){float d=1e3;for(int i=0;i<11;i++){d=smin(d,sdRC(p,uTail[i].xyz,uTail[i+1].xyz,uTail[i].w,uTail[i+1].w),.06);}
 // 尾錘
 d=smin(d,sdE(p-uTail[11].xyz,vec3(.16,.12,.12)),.05);return d;}
float tailFront(vec3 p){float d=1e3;for(int i=0;i<11;i++){if(uTail[i].z+uTail[i+1].z<2.4) continue;d=smin(d,sdRC(p,uTail[i].xyz,uTail[i+1].xyz,uTail[i].w,uTail[i+1].w),.06);}
 if(uTail[11].z>1.2) d=smin(d,sdE(p-uTail[11].xyz,vec3(.16,.12,.12)),.05);return d;}
float map(vec3 p,out float m){
 m=0.;
 float d=1e3;
 if(uMode>1.5){
  for(int i=0;i<11;i++){d=smin(d,sdRC(p,uTail[i].xyz,uTail[i+1].xyz,uTail[i].w,uTail[i+1].w),.12);}
  d=smin(d,sdE(p-uTail[11].xyz,vec3(1.5,1.1,1.1)*uTail[11].w*1.7),.1);
  float sd=1e3;
  for(int i=0;i<11;i++){vec3 a=uTail[i].xyz,b=uTail[i+1].xyz;vec3 mid=(a+b)*.5;float r=(uTail[i].w+uTail[i+1].w)*.5;
   vec3 dir=normalize(vec3(0.,1.,0.)+normalize(b-a)*.35);sd=min(sd,shard(p,mid+vec3(0.,r*.72,0.),dir,r*(.75+.25*fract(sin(float(i)*7.3)*91.)),r*.26));}
  if(sd<d){d=sd;m=1.;}
  if(d<.4){float n=fbm(p*5.);float r2=1.-abs(vnoise(p*9.)*2.-1.);d+=(.5-n)*.09+(.5-vnoise(p*2.2))*.08+pow(r2,6.)*.03+(.5-vnoise(p*21.))*.012;}
  return d;}
 if(uMode>.5){d=tailFront(p);if(d<.15){float n=fbm(p*7.);d+=(.5-n)*.05+(.5-vnoise(p*3.2))*.05;}return d;}
 if(length(p-vec3(.0,1.6,0.))<2.6){
  d=body(p);
  d=smin(d,tail(p),.2);
  float hm;float hd=head(p,hm);
  if(hm>1.5){if(hd<d){d=hd;m=hm;}}else{d=smin(d,hd,.08);}
  float c=claws(p);if(c<d){d=c;m=3.;}
  float s=spines(p);if(s<d+.01){d=min(d,s);m=1.;}
 } else d=tail(p);
 if(d<.15&&m<.5){float n=fbm(p*7.);float r=1.-abs(vnoise(p*13.)*2.-1.);d+=(.5-n)*.05+(.5-vnoise(p*3.2))*.05+pow(r,6.)*.014;}
 if(d<.15&&m>.5&&m<1.5){d+=(.5-vnoise(p*9.))*.022+(.5-vnoise(p*23.))*.008;}
 return d;}
float mapD(vec3 p){float m;return map(p,m);}
vec3 nrm(vec3 p){vec2 e=vec2(.004,-.004);return normalize(e.xyy*mapD(p+e.xyy)+e.yyx*mapD(p+e.yyx)+e.yxy*mapD(p+e.yxy)+e.xxx*mapD(p+e.xxx));}
float ao(vec3 p,vec3 n){float o=0.,s=1.;for(int i=1;i<5;i++){float h=.05*float(i);o+=(h-mapD(p+n*h))*s;s*=.6;}return clamp(1.-o*3.,0.,1.);}
void main(){
 vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
 vec3 rd=normalize(vec3((fc.x-uCen.x)/uF,-(fc.y-uCen.y)/uF,-1.));
 vec3 ro=uCam-uOrg;
 // 外框：整隻（含尾巴）大致的包圍球，沒打到就直接透明
 float t=0.;float m=0.;bool hit=false;
 for(int i=0;i<110;i++){vec3 p=ro+rd*t;float d=map(p,m);if(d<.0015*t){hit=true;break;}t+=d*.7;if(t>30.)break;}
 if(!hit){gl_FragColor=vec4(0.);return;}
 vec3 p=ro+rd*t;vec3 n=nrm(p);
 float a=ao(p,n);
 vec3 alb;
 float cr=1.-abs(vnoise(p*11.)*2.-1.);
 if(m<.5){alb=vec3(.15,.145,.13)*(.5+.9*fbm(p*3.5));alb*=1.-smoothstep(.82,1.,cr)*.7;}
 else if(m<1.5){alb=vec3(.24,.22,.2)*(.5+.7*vnoise(p*9.));alb*=1.-smoothstep(.8,1.,cr)*.6;}
 else if(m<2.5){gl_FragColor=vec4(vec3(1.,.99,.95)*1.15,1.);return;}
 else if(m<3.5){alb=vec3(.62,.58,.5);}
 else{gl_FragColor=vec4(vec3(.05,.012,.008)+vec3(.25,.06,.03)*uFire*max(dot(n,normalize(vec3(-.3,-.5,.8))),0.),1.);return;}
 vec3 L1=normalize(vec3(-.35,-.5,.8));   // 下方的火光
 vec3 L2=normalize(vec3(.55,.75,-.55));  // 後方探照燈
 float d1=max(dot(n,L1),0.),d2=max(dot(n,L2),0.);
 float fres=pow(clamp(1.+dot(n,rd),0.,1.),2.2);
 vec3 col=alb*(vec3(1.,.48,.2)*2.7*uFire*pow(d1,1.4)*(.3+.7*a)+vec3(.05,.05,.05)*(.3+.7*n.y)*a);
 col+=vec3(.6,.66,.78)*fres*(d2*1.4+.1)*(m<3.5?1.:.3);
 col+=vec3(1.,.6,.3)*pow(max(dot(reflect(rd,n),L1),0.),22.)*.14*uFire*(m<.5?smoothstep(.45,.7,fbm(p*6.)):.4);
 // 霧：距離＋貼地濃霧
 vec3 wp=p+uOrg;
 float fog=1.-exp(-.012*t);float hf=exp(-max(wp.y,0.)*1.8)*.6*clamp((t-3.)/6.,0.15,1.);
 col=mix(col,vec3(.24,.19,.15),clamp(fog+hf,0.,.85));
 gl_FragColor=vec4(col,1.);
}`

export interface KaijuPose { t: number; jaw: number; head: number; breathe: number; fire: number }
export interface Kaiju3D {
  canvas: HTMLCanvasElement
  /** 依畫面位置（腳底中心 kx, kb；高度 heightPx）畫一張，tail 為 12 節（局部座標 x,y,z,r） */
  render(w: number, h: number, kx: number, kb: number, heightPx: number, pose: KaijuPose, tail: Float32Array, res?: number, frontOnly?: boolean): boolean
  /** 局部座標 → 畫面座標（CSS px），回傳 s = 透視放大倍率 */
  project(x: number, y: number, z: number): { x: number; y: number; s: number }
  eye(): { x: number; y: number; s: number }
  /** 特寫：只畫尾巴（世界座標，鏡頭在 (0, 0.75, 0) 往 -z 看），fov 約 60° */
  renderTail(w: number, h: number, tail: Float32Array, fire: number, res?: number): void
}

const D = 9, CAMY = 0.75, KH = 3.3

export function createKaiju3D(): Kaiju3D | null {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false, preserveDrawingBuffer: true })
  if (!gl) return null
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null } return s }
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS)
  if (!vs || !fs) return null
  const pr = gl.createProgram()!; gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null
  gl.useProgram(pr)
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const U = (n: string) => gl.getUniformLocation(pr, n)
  const u = { mode: U('uMode'), res: U('uRes'), cen: U('uCen'), f: U('uF'), cam: U('uCam'), org: U('uOrg'), t: U('uT'), jaw: U('uJaw'), head: U('uHead'), br: U('uBreathe'), fire: U('uFire'), tail: U('uTail') }
  // 目前的投影參數（CSS px）
  let cx = 0, cy = 0, f = 1, ox = 0, oy = 0, oz = -D, headA = 0
  const project = (x: number, y: number, z: number) => {
    const wx = ox + x, wy = oy + y, wz = oz + z, depth = Math.max(0.3, 0 - wz)
    return { x: cx + (f * wx) / depth, y: cy - (f * (wy - CAMY)) / depth, s: D / depth }
  }
  return {
    canvas,
    project,
    eye: () => { const hx = -0.5, hy = 2.95, ex = -0.335 * 1.15, ey = 0.075 * 1.15, c = Math.cos(headA), s = Math.sin(headA); return project(hx + ex * c - ey * s, hy + ex * s + ey * c, 0.18) },
    renderTail(w, h, tail, fire, res = 0.5) {
      const rw = Math.max(64, Math.round(w * res)), rh = Math.max(64, Math.round(h * res))
      if (canvas.width !== rw || canvas.height !== rh) { canvas.width = rw; canvas.height = rh }
      const ff = w * 0.87
      gl.viewport(0, 0, rw, rh)
      gl.uniform2f(u.res, rw, rh); gl.uniform2f(u.cen, (w / 2) * res, (h / 2) * res); gl.uniform1f(u.f, ff * res)
      gl.uniform3f(u.cam, 0, CAMY, 0); gl.uniform3f(u.org, 0, 0, 0)
      gl.uniform1f(u.jaw, 0); gl.uniform1f(u.head, 0); gl.uniform1f(u.br, 0); gl.uniform1f(u.fire, fire)
      gl.uniform4fv(u.tail, tail); gl.uniform1f(u.mode, 2)
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    render(w, h, kx, kb, heightPx, pose, tail, res = 0.5, frontOnly = false) {
      const rw = Math.max(64, Math.round(w * res)), rh = Math.max(64, Math.round(h * res))
      if (canvas.width !== rw || canvas.height !== rh) { canvas.width = rw; canvas.height = rh }
      cx = w / 2; cy = h * 0.42; f = (heightPx * D) / KH
      ox = ((kx - cx) * D) / f; oy = CAMY - ((kb - cy) * D) / f; oz = -D; headA = pose.head
      gl.viewport(0, 0, rw, rh)
      gl.uniform2f(u.res, rw, rh); gl.uniform2f(u.cen, cx * res, cy * res); gl.uniform1f(u.f, f * res)
      gl.uniform3f(u.cam, 0, CAMY, 0); gl.uniform3f(u.org, ox, oy, oz)
      gl.uniform1f(u.t, pose.t / 1000); gl.uniform1f(u.jaw, pose.jaw); gl.uniform1f(u.head, pose.head); gl.uniform1f(u.br, pose.breathe); gl.uniform1f(u.fire, pose.fire)
      gl.uniform4fv(u.tail, tail); gl.uniform1f(u.mode, frontOnly ? 1 : 0)
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return true
    },
  }
}

/**
 * 尾巴 12 節（局部座標）：yawAt(u) 給第 u（0～1）節的水平角度（0 = 往後、π/2 = 朝鏡頭、π = 往前），
 * 尾巴往下垂到貼地後沿地面延伸。
 */
export function tailChain(yawAt: (u: number) => number, out = new Float32Array(48), lift = 0) {
  let x = 0.78, y = 1.2, z = 0
  const LEN = 5.6
  for (let i = 0; i < 12; i++) {
    const u = i / 11, r = 0.42 * Math.pow(1 - u, 1.1) + 0.06
    out[i * 4] = x; out[i * 4 + 1] = Math.max(r * 0.8, y); out[i * 4 + 2] = z; out[i * 4 + 3] = r
    const a = yawAt(u), seg = LEN / 11, pitch = (0.42 - u * 0.25) * (1 - lift) + (0.06 - u * 0.1) * lift
    x += Math.cos(a) * Math.cos(pitch) * seg; z += Math.sin(a) * Math.cos(pitch) * seg; y -= Math.sin(pitch) * seg
  }
  return out
}
