// Opalizująca bryła pogody (WebGL, ray marching kilku zlewających się kul). BRYLA.ustaw("chmura")
// Bez WebGL strona działa dalej, tylko bez bryły.
{
const c = document.getElementById("bryla"), g = c.getContext("webgl", { premultipliedAlpha: true, antialias: false });
// Każdy kształt to 8 kul: x, y, z, promień. Kształty płynnie przechodzą jeden w drugi.
const KS = {
  slonce: [[0, 0, 0, .66], [.05, .05, 0, .5], [-.05, 0, 0, .5], [0, 0, 0, .4], [0, 0, 0, .4], [0, 0, 0, .3], [0, 0, 0, .3], [0, 0, 0, .3]],
  ksiezyc: [[0, .05, 0, .54], [0, .05, 0, .4], [0, .05, 0, .4], [.72, .5, 0, .09], [-.68, -.42, 0, .07], [0, 0, 0, .3], [0, 0, 0, .3], [0, 0, 0, .3]],
  przejasnienia: [[.36, .34, -.35, .42], [-.42, -.12, .1, .34], [.02, .02, .12, .42], [.45, -.16, .15, .32], [0, -.26, .1, .3], [-.2, -.25, .1, .28], [.25, -.27, .1, .28], [0, 0, 0, .3]],
  chmura: [[-.5, -.08, 0, .34], [-.12, .2, 0, .44], [.34, .08, .05, .4], [.62, -.14, 0, .26], [0, -.2, .1, .34], [-.3, -.22, .1, .28], [.32, -.22, .1, .28], [0, 0, 0, .3]],
  deszcz: [[-.46, .26, 0, .31], [-.1, .46, 0, .39], [.32, .36, 0, .36], [.55, .2, 0, .23], [0, .18, .08, .3], [-.36, -.4, .1, .095], [.02, -.5, .1, .115], [.4, -.36, .1, .09]],
  burza: [[-.5, .24, 0, .36], [-.08, .48, 0, .44], [.38, .34, 0, .4], [.58, .1, .1, .24], [-.05, .02, .15, .28], [.06, -.24, .12, .17], [-.08, -.48, .1, .12], [.03, -.7, .08, .07]]
};
let cel = KS.chmura, typ = "chmura", b = cel.map(x => [...x]), ton = [0, 0], tonC = [0, 0], prog, U = {}, ost = 0, raz = false;
const TON = { slonce: [1, 0], ksiezyc: [-.6, .1], przejasnienia: [.4, 0], chmura: [0, 0], deszcz: [-.5, .15], burza: [-.1, .5] };
const FS = `precision highp float;uniform vec2 r;uniform float t;uniform vec4 b[8];uniform vec2 q;
float sm(float a,float c,float k){float h=max(k-abs(a-c),0.)/k;return min(a,c)-h*h*k*.25;}
float f(vec3 p){float d=9.;for(int i=0;i<8;i++)d=sm(d,length(p-b[i].xyz)-b[i].w,.2);return d+.012*sin(5.*p.x+t)*sin(5.*p.y-t*.7)*sin(4.*p.z+t*.5);}
void main(){vec2 u=(gl_FragCoord.xy*2.-r)/r.y*1.12;float w=.35*sin(t*.35);mat2 m=mat2(cos(w),-sin(w),sin(w),cos(w));
vec3 o=vec3(u,2.2),d=vec3(0,0,-1);float s=0.,e=9.;for(int i=0;i<64;i++){vec3 p=o+d*s;p.xz*=m;float h=f(p);e=min(e,h);if(h<.0006||s>4.)break;s+=h*.92;}
float a=1.-smoothstep(0.,.016,e);if(a<=0.){gl_FragColor=vec4(0);return;}
vec3 p=o+d*s;p.xz*=m;vec2 h=vec2(.012,0);vec3 n=normalize(vec3(f(p+h.xyy)-f(p-h.xyy),f(p+h.yxy)-f(p-h.yxy),f(p+h.yyx)-f(p-h.yyx)));vec3 v=n;v.xz=m*v.xz;n=normalize(vec3(v.x,v.y,max(v.z,.02)));
float z=1.-n.z,k=n.y*.75-n.x*.35+.3*sin(3.2*n.x+2.4*n.y+t*.5)+q.x*.45;
vec3 B=vec3(.36,.6,1.),L=vec3(.71,.6,1.),P=vec3(1.,.55,.74),O=vec3(1.,.76,.5),C=vec3(.62,.07,.3);
vec3 c=mix(B,L,smoothstep(-.8,-.15,k));c=mix(c,P,smoothstep(-.2,.35,k));c=mix(c,O,smoothstep(.35,.95,k));
float rim=smoothstep(.35,.8,z);c=mix(c,mix(C,B*.8,smoothstep(-.3,.4,n.x)),rim*.5);c=mix(c,vec3(1.),smoothstep(.86,1.,z)*.55);
c+=.55*pow(max(dot(n,normalize(vec3(-.45,.75,.6))),0.),26.)+.22*pow(max(dot(n,normalize(vec3(.7,-.35,.55))),0.),10.);
c=mix(c,c*vec3(.45,.36,.62),q.y);c*=.9+.16*n.y;gl_FragColor=vec4(clamp(c,0.,1.)*a,a);}`;
if (g) {
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); g.attachShader(prog, x); };
  prog = g.createProgram(); sh(g.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}"); sh(g.FRAGMENT_SHADER, FS); g.linkProgram(prog);
  if (g.getProgramParameter(prog, g.LINK_STATUS)) {
    g.useProgram(prog); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.bindAttribLocation(prog, 0, "a"); g.vertexAttribPointer(g.getAttribLocation(prog, "a"), 2, g.FLOAT, false, 0, 0);
    for (const n of ["r", "t", "b", "q"]) U[n] = g.getUniformLocation(prog, n);
  } else prog = null;
}
const spokoj = matchMedia("(prefers-reduced-motion:reduce)").matches;
function klatka(ms) {
  if (!spokoj) requestAnimationFrame(klatka);
  if (!raz && ms - ost < 32) return;                    // ok. 30 klatek, żeby nie grzać telefonu
  const w = c.clientWidth; if (!w || document.hidden || scrollY > w + 200) return;
  const dt = Math.min(.1, (ms - ost) / 1000), s = Math.round(w * Math.min(1.75, devicePixelRatio || 1)), t = ms / 1000, l = raz ? 1 : 1 - Math.exp(-dt * 3.2);
  ost = ms; raz = false; if (c.width !== s) { c.width = c.height = s; g.viewport(0, 0, s, s); }
  cel.forEach((k, i) => k.forEach((x, j) => b[i][j] += (x - b[i][j]) * l)); ton = ton.map((x, i) => x + (tonC[i] - x) * l);
  const d = new Float32Array(32); b.forEach((k, i) => { d.set(k, i * 4); d[i * 4 + 1] += .025 * Math.sin(t * .9 + i * 1.7); });
  if (typ === "deszcz") for (const i of [5, 6, 7]) { const f = (t * .55 + i * .37) % 1; d[i * 4 + 1] = .1 - f * 1.02; d[i * 4 + 3] = b[i][3] * Math.sin(Math.PI * Math.min(1, f * 1.15 + .08)); }
  g.uniform2f(U.r, s, s); g.uniform1f(U.t, t); g.uniform4fv(U.b, d); g.uniform2f(U.q, ...ton); g.drawArrays(g.TRIANGLES, 0, 3);
}
window.BRYLA = { ustaw(n) { if (!KS[n]) n = "chmura"; typ = n; cel = KS[n]; tonC = TON[n]; if (spokoj && prog) { raz = true; requestAnimationFrame(klatka); } } };
if (prog) { raz = true; requestAnimationFrame(klatka); } else c.remove();
}
