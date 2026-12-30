// Escenario: vagones, túnel, estación y cabina.
import * as T from './lib/three.module.min.js';
import { tex, lerp, clamp } from './gente.js';
import { luz, G_GLSL, dinamico, PASO } from './luz.js';

const HL = 7.9, WX = 1.30, PI = Math.PI;
export const PUERTAS = [-5, 0, 5], DW = .66;
// ---------- mallas horneadas ----------
async function malla(n) {
  const r = await fetch('mapa/' + n + '.json'); if (!r.ok) throw Error('No se pudo cargar ' + n);
  const h = await r.json(), bin = atob(h.data), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); delete h.data;
  const A = (C, [o, c]) => new C(b.buffer, o, c);
  h.geos = {}; for (const p of h.parts) {
    const g = new T.BufferGeometry(), q = A(Uint16Array, p.p), P = new Float32Array(p.c * 3); for (let i = 0; i < P.length; i++) P[i] = q[i] / 65535 * p.sc[i % 3] + p.lo[i % 3];
    const uq = A(Uint16Array, p.u), U = new Float32Array(p.c * 2); for (let i = 0; i < U.length; i++) U[i] = uq[i] / 65535 * p.usc[i % 2] + p.ulo[i % 2];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(A(Int8Array, p.n)), 3, true));
    g.setAttribute('uv1', new T.BufferAttribute(new Uint16Array(A(Uint16Array, p.l)), 2, true)); g.setIndex(new T.BufferAttribute(p.w ? new Uint32Array(A(Uint32Array, p.i)) : new Uint16Array(A(Uint16Array, p.i)), 1)); h.geos[p.m] = g;
  } return h;
}
// material: textura, repeticiones por metro, relieve, metal, color
const MAT = {
  suelo: ['suelo', .55, 1, 0], panel: ['panel', .8, 1, 0], techo: ['techo', .4, .8, 0], alu: ['alu', 2.2, .5, .92], skai: ['skai', 2.6, 1.1, 0], negro: ['metal', 3, .4, 0, 0x2a2a2a], metal: ['metal', 1.4, .8, .35],
  borde: ['metal', 2, .5, 0, [5.2, 3.7, .35]], publi: ['panel', .7, .3, 0, 0x777770], hormigon: ['hormigon', .42, 1.2, 0], azulejo: ['azulejo', 1, 1, 0], zocalo: ['zocalo', 1, 1, 0], anden: ['anden', .55, .8, 0], ladrillo: ['ladrillo', 1.7, 1.4, 0], madera: ['madera', 1.1, 1, 0], via: ['hormigon', .6, 1, 0, 0x55504a], puerta: ['puerta', .9, .8, 0]
};
const NM = `vec3 mapN; mapN.xy=texture2D(normalMap,vNormalMapUv).xy*2.-1.; mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy))); mapN.xy*=normalScale; normal=normalize(tbn*mapN);`;
const RM = `float roughnessFactor=texture2D(normalMap,vNormalMapUv).b;`;
function base(n) {
  const [t, rep, rel, met, col] = MAT[n], m = new T.MeshStandardMaterial({ map: rtex(t, rep), normalMap: rtex(t + '_n', rep, false), normalScale: new T.Vector2(rel, rel), metalness: met, roughness: 1 });
  if (Array.isArray(col)) m.color.setRGB(...col); else if (col !== undefined) m.color.set(col); m.name = n; return m;
}
const rc = new Map();
function rtex(n, rep, srgb = true) { const k = n + rep; if (!rc.has(k)) { const t = tex(n, srgb, true).clone(); t.repeat.set(rep, rep); t.anisotropy = 8; const s = tex(n, srgb, true); const w = () => { t.image = s.image; t.needsUpdate = true; }; if (s.image?.complete) w(); else { const id = setInterval(() => { if (s.image?.complete) { clearInterval(id); w(); } }, 30); } rc.set(k, t); } return rc.get(k); }
// objetos móviles con la misma textura pero luz analítica
const dc = new Map();
export function matDin(n, extra = {}) { const k = n + JSON.stringify(extra); if (!dc.has(k)) { const m = base(n); Object.assign(m, extra); dinamico(m, 'env', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', NM).replace('#include <roughnessmap_fragment>', RM); }); dc.set(k, m); } return dc.get(k); }
export const matLiso = (o, extra) => dinamico(new T.MeshStandardMaterial(o), 'liso' + (o.map ? 'm' : '') + (extra ? 'x' : ''), extra);
function horneado(n, la, lb, esc, tipo) { // tipo: 0 vagón, 1 estación, 2 cabina
  const m = base(n);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, luz, { uLA: { value: la }, uLB: { value: lb } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1; varying vec2 vL; varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\n vL=uv1; vW=(modelMatrix*vec4(transformed,1.)).xyz;');
    const comb = [`vec3 lb=texture2D(uLB,vL).rgb; ao=lb.b*lb.b; lb*=lb*vec3(5.,5.,1.); vec4 g=grupo(vW.z); lm=uCF*(la.r*g.x+la.g*g.y)+uCE*la.b*g.z+uCX*(lb.r*uX.x+lb.g*uX.y)*barrido(vW.z);`,
      `ao=texture2D(uLB,vL).r; ao*=ao; lm=uCF*la.r*uE.x+uCE*la.g*uE.y+uCK*la.b*uE.z;`, `ao=texture2D(uLB,vL).r; ao*=ao; lm=uCF*la.r*uC.x+vec3(.5,.9,.7)*la.g*uC.y+uCX*la.b*uC.z;`][tipo];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLA,uLB; varying vec2 vL;\n' + G_GLSL)
      .replace('#include <normal_fragment_maps>', NM).replace('#include <roughnessmap_fragment>', RM)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 la=texture2D(uLA,vL).rgb; la*=la*vec3(${esc.map(x => x.toFixed(2)).join(',')}); vec3 lm; float ao; ${comb}
        diffuseColor.rgb*=mix(vec3(.42,.37,.30),vec3(1.),smoothstep(.02,.42,ao));`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        iblIrradiance*=0.; irradiance+=(lm+uMin*ao)*PI; radiance*=clamp(dot(lm,vec3(.55))+uMin,0.,1.)*mix(ao,1.,.3);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=mix(ao,1.,.5); reflectedLight.directSpecular*=mix(ao,1.,.4);');
  };
  m.customProgramCacheKey = () => 'hor' + tipo + esc.join(); return m;
}
// ---------- cristales: reflejo + suciedad + vaho ----------
export const cristal = { uR0: { value: null }, uR1: { value: null }, uR2: { value: null }, uM: { value: [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()] }, uK: { value: 0 }, uKF: { value: 0 }, uVaho: { value: null }, uVahoK: { value: 0 }, uPane: { value: new T.Vector4(9, 0, 1, 1) } };
const matCristal = new T.ShaderMaterial({
  uniforms: { ...luz, uR0: cristal.uR0, uR1: cristal.uR1, uR2: cristal.uR2, uMR: cristal.uM, uK: cristal.uK, uKF: cristal.uKF, uVaho: cristal.uVaho, uVahoK: cristal.uVahoK, uPane: cristal.uPane, uSuc: { value: null } },
  vertexShader: `varying vec3 vP; varying vec2 vU; varying vec3 vNn; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vU=uv; vNn=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform sampler2D uR0,uR1,uR2,uVaho,uSuc; uniform mat4 uMR[3]; uniform float uK,uKF,uVahoK; uniform vec4 uPane; varying vec3 vP; varying vec2 vU; varying vec3 vNn; ${G_GLSL.replace('varying vec3 vW;', '')}
    void main(){ int k=abs(vNn.z)>.6?2:(vP.x<0.?0:1); vec4 q=uMR[k]*vec4(vP,1.); vec3 V=normalize(cameraPosition-vP); float f=1.05+.5*pow(1.-abs(dot(V,vNn)),3.);
      vec4 s=texture2D(uSuc,vP.zy*.55+vP.xy*.55); float suc=s.r; vec3 r=vec3(0.); float kk=k==2?uKF:uK;
      if(kk>.001&&q.w>0.){ vec2 u=q.xy/q.w+(s.gb-.5)*.0012; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) r=k==0?texture2D(uR0,u).rgb:k==1?texture2D(uR1,u).rgb:texture2D(uR2,u).rgb; }
      r*=f*kk; vec4 g=grupo(vP.z); float zl=zloc(vP.z), I=mix(g.y,g.x,smoothstep(-1.,1.,zl)); vec3 L=uCF*I*.16+uCE*g.z*.05+uCX*(uX.x+uX.y)*barrido(vP.z)*.10; float a=.10+suc*.16;
      vec3 c=L*suc*suc*.55; vec2 pu=vec2((vP.z-uPane.y)/uPane.z,(vP.y-uPane.w+.37)/.74); 
      if(uVahoK>.001&&sign(vP.x)==sign(uPane.x)&&abs(vP.x)>1.2&&pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.){ float h=texture2D(uVaho,vec2(pu.x,pu.y)).r*uVahoK; r*=1.-h*.93; a=mix(a,.80,h); c=mix(c,(L*1.1+vec3(.0015))*(.8+.35*suc),h); }
      gl_FragColor=vec4(r+c,a); }`,
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, toneMapped: false
});
// ---------- asideros con vaivén ----------
function geoAsa() {
  const P = [], U = [], N = [], I = []; const add = g => { const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); I.push(...[...g.index.array].map(i => i + o)); };
  add(new T.BoxGeometry(.026, .15, .006).translate(0, -.075, 0)); const c = new T.CylinderGeometry(.007, .007, .11, 6).rotateZ(PI / 2).translate(0, -.262, 0); add(c);
  for (const s of [-1, 1]) add(new T.CylinderGeometry(.007, .007, .125, 6).rotateZ(-s * .42).translate(s * .031, -.205, 0));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const ASAS = []; for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { const z = -7.2 + i * .626; if (PUERTAS.some(d => Math.abs(z - d) < .5)) continue; ASAS.push([s * .80, 1.998, z]); }
export const VENT = []; // ventanas [lado, z, ancho]
for (const s of [-1, 1]) for (const [a, b] of [[-HL, -5 - DW], [-5 + DW, -DW], [DW, 5 - DW], [5 + DW, HL]]) { const L = b - a, c = (a + b) / 2; if (L < 2) VENT.push([s, c, L - .30]); else VENT.push([s, c - L / 4 + .02, L / 2 - .20], [s, c + L / 4 - .02, L / 2 - .20]); }
export const BANCOS = []; // [lado, z0, z1]
for (const s of [-1, 1]) for (const [a, b] of [[-HL, -5 - DW], [-5 + DW, -DW], [DW, 5 - DW], [5 + DW, HL]]) BANCOS.push([s, a + (Math.abs(a) > HL - .1 ? .30 : .06), b - (Math.abs(b) > HL - .1 ? .30 : .06)]);

const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
let gHoja, gGoma, gHojaT, gCrH, gCrT, gCrV, gAsa, gTubo, gManilla, gGuarnic;
function geos() {
  const hueco = (w, h, y, r, W, H, d) => { const s = rr(W, H, .012), o = rr(w, h, r); const p = new T.Path(o.getPoints(6).map(v => new T.Vector2(v.x, v.y + y))); s.holes.push(p); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -d / 2); };
  gHoja = hueco(.42, .86, .36, .08, .652, 1.95, .03); gHojaT = hueco(.50, .95, .32, .05, .85, 1.99, .035); gGoma = new T.BoxGeometry(.03, 1.93, .05);
  gCrH = new T.PlaneGeometry(.46, .90).translate(0, .36, 0); gCrT = new T.PlaneGeometry(.53, .98).translate(0, .32, 0); gCrV = new T.PlaneGeometry(1, .76); gAsa = geoAsa(); gTubo = new T.BoxGeometry(.31, .012, 2.36);
  const mk = (w, h, y, r) => { const s = rr(w + .05, h + .05, r + .02); s.holes.push(new T.Path(rr(w, h, r).getPoints(6))); return new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 6 }).translate(0, y, -.025); }; gGuarnic = { h: mk(.42, .86, .36, .08), t: mk(.50, .95, .32, .05) }; gManilla = new T.TorusGeometry(.055, .011, 8, 16, PI).rotateZ(-PI / 2);
}
const cTubo = new T.Color();
export class Vagon {
  constructor(v, idx) {
    this.i = idx; this.g = new T.Group(); this.rot = new T.Group(); this.g.add(this.rot); this.g.position.z = [PASO, 0, -PASO][idx]; const R = this.rot;
    this.piezas = Object.entries(v.geos).map(([n, g]) => { const m = new T.Mesh(g, v.mats[n]); m.receiveShadow = true; m.name = n; R.add(m); return m; });
    const asa = matDin('negro'); this.asas = new T.InstancedMesh(gAsa, v.matAsa, ASAS.length); const M = new T.Matrix4(); ASAS.forEach((p, i) => this.asas.setMatrixAt(i, M.makeRotationY(PI / 2).setPosition(...p))); this.asas.castShadow = false; R.add(this.asas);
    this.tubos = new T.InstancedMesh(gTubo, new T.MeshBasicMaterial({ toneMapped: false }), 12); for (let i = 0; i < 12; i++) { this.tubos.setMatrixAt(i, M.makeTranslation((i < 6 ? -1 : 1) * .515, 2.187, -HL + .35 + (i % 6) * 2.56 + 1.19)); this.tubos.setColorAt(i, cTubo.setRGB(1, 1, 1)); } R.add(this.tubos); this.muertos = {};
    // cristales
    this.cr = new T.Group(); R.add(this.cr); for (const [s, z, w] of VENT) { const m = new T.Mesh(gCrV, matCristal); m.scale.x = w; m.position.set(s * 1.33, 1.30, z); m.rotation.y = -s * PI / 2; m.renderOrder = 5; this.cr.add(m); }
    // puertas laterales
    this.hojas = []; const mp = matDin('puerta'), mg = matDin('negro'), ma = matDin('alu');
    for (const s of [-1, 1]) for (const z of PUERTAS) for (const e of [-1, 1]) {
      const h = new T.Group(); const p = new T.Mesh(gHoja, mp); p.castShadow = p.receiveShadow = true; const c = new T.Mesh(gCrH, matCristal); c.renderOrder = 5; const g = new T.Mesh(gGoma, mg); g.position.x = -e * .322 * s * -1; h.add(p, c, g, new T.Mesh(gGuarnic.h, mg)); h.rotation.y = -s * PI / 2; h.position.set(s * 1.325, .985, z + e * .327); h.userData = { s, z0: z + e * .327, e, z }; g.position.x = (e < 0 ? 1 : -1) * .325 * -s * -1; R.add(h); this.hojas.push(h);
    }
    // puertas de testero
    this.testero = {}; for (const e of [-1, 1]) { const h = new T.Group(); const p = new T.Mesh(gHojaT, mp); p.castShadow = p.receiveShadow = true; const c = new T.Mesh(gCrT, matCristal); c.renderOrder = 5; const a = new T.Mesh(gManilla, ma); a.position.set(-.35 * e, -.02, -e * .05); const a2 = a.clone(); a2.position.z = e * .05; h.add(p, c, new T.Mesh(gGuarnic.t, mg), a, a2); h.position.set(0, 1.0, e * (HL + .035)); R.add(h); this.testero[e] = h; h.userData.ab = 0; }
    // fuelle hacia el vagón siguiente (-z)
    if (v.matFuelle) { const f = new T.Mesh(v.gFuelle, v.matFuelle); f.position.set(0, 0, -PASO / 2); R.add(f); this.fuelle = f; }
    this.grupo = luz.uG.value[idx]; this.extra = new T.Group(); R.add(this.extra);
  }
  abrirTestero(e, a) { const h = this.testero[e]; h.userData.ab = a; h.position.x = -a * .80; }
  abrirLado(s, a, z) { for (const h of this.hojas) if (h.userData.s === s && (z === undefined || h.userData.z === z)) { h.position.z = h.userData.z0 + h.userData.e * a * .60; h.position.x = s * (1.325 + Math.min(1, a * 8) * .05); } }
  actualizar() { const g = this.grupo; for (let i = 0; i < 12; i++) { const z = (i % 6) < 3 ? g.y : g.x, k = this.muertos[i] !== undefined ? this.muertos[i] : 1; const b = z * k; this.tubos.setColorAt(i, cTubo.setRGB(4.4 * b + .004 + g.z * .012, 4.7 * b + .0045 + g.z * .001, 3.9 * b + .004)); } this.tubos.instanceColor.needsUpdate = true; }
}
// ---------- túnel ----------
export const tunel = { uPos: { value: 0 }, uVel: { value: 0 }, uLam: { value: 1 }, uVen: { value: 1 }, uEst: { value: 1e4 } };
function crearTunel() {
  const m = new T.ShaderMaterial({ uniforms: { ...luz, ...tunel, uH: { value: tex('hormigon', true, true) }, uSt: { value: 1 } }, side: T.BackSide,
    vertexShader: `varying vec3 vP; varying vec3 vN2; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN2=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `uniform float uPos,uVel,uLam,uVen,uEst; uniform sampler2D uH; varying vec3 vP; varying vec3 vN2; ${G_GLSL.replace('varying vec3 vW;', '')}
     void main(){ if(vP.x>-1.9&&abs(vP.z-uEst)<20.1) discard; float z=vP.z-uPos; vec2 u=abs(vN2.x)>.5?vec2(z,vP.y):vec2(z,vP.x); float bl=clamp(uVel*.5,0.,5.5); vec3 t=texture2D(uH,u*vec2(.3,.42),bl).rgb; vec3 t2=texture2D(uH,u*vec2(.02,.42)).rgb; t=mix(t,t2,clamp(uVel*.12,0.,.75));
      float rib=smoothstep(.42,.5,abs(fract(z/3.)-.5)); t*=mix(1.-.5*rib,.8,clamp(uVel*.1,0.,1.)); if(abs(vN2.x)>.5){ float c=smoothstep(.03,.0,abs(vP.y-1.95))+smoothstep(.03,.0,abs(vP.y-1.82))+smoothstep(.04,.0,abs(vP.y-1.70)); t*=1.-.75*c; }
      vec4 g=grupo(vP.z); float I=.5*(g.x+g.y); vec3 L=(uCF*I*.09+uCE*g.z*.02)*uVen*exp(-pow((vP.y-1.1)*.9,2.))*(abs(vN2.x)>.5?1.:.3);
      float P=22.; float d=mod(z+P*.5,P)-P*.5; float wd=.5+uVel*.05; L+=uCX*uLam*step(0.,-vP.x*sign(1.))*0.; L+=uCX*uLam*(.9/(1.+d*d/wd*1.2)*exp(-pow((vP.y-2.3),2.)*.7))*(vP.x<0.?1.:.12);
      gl_FragColor=vec4(t*t*L*2.2,1.); if(vP.x<-1.9&&abs(vP.y-2.35)<.06&&abs(d)<.22+uVel*.035) gl_FragColor.rgb+=uCX*uLam*2.4/(1.+uVel*.05); }` });
  const g = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(4.3, 5, 90), m); b.position.set(0, 1.1, 0); g.add(b); g.renderOrder = -1; return g;
}
// ---------- carteles ----------
export function cartel(atlas, x, y, w, h, W, H, rug = .5) { // recorte del atlas en px
  const g = new T.PlaneGeometry(W, H), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * w) / 2048, 1 - (y + (1 - u.getY(i)) * h) / 2048); const m = new T.Mesh(g, matCartel(atlas, rug)); m.receiveShadow = true; return m;
}
const cc = new Map(); const matCartel = (a, rug) => { if (!cc.has(a + rug)) { const t = tex(a); t.anisotropy = 8; cc.set(a + rug, matLiso({ map: t, roughness: rug, polygonOffset: true, polygonOffsetFactor: -1 })); } return cc.get(a + rug); };

export async function crearMundo(escena, onProg = () => { }) {
  geos(); const [v, e, c] = await Promise.all([malla('vagon'), malla('estacion'), malla('cabina')].map(p => p.then(x => (onProg(), x))));
  const L = n => { const t = tex(n, false); t.channel = 0; t.anisotropy = 1; return t; };
  const mk = (h, a, b, esc, t) => { h.mats = {}; for (const n in h.geos) h.mats[n] = horneado(n, L(a), L(b), esc, t); };
  mk(v, 'vagon_a', 'vagon_b', [4, 4, 1.2], 0); mk(e, 'estacion_a', 'estacion_b', [3, 1.5, 3], 1); mk(c, 'cabina_a', 'cabina_b', [3, 1.5, 3], 2);
  matCristal.uniforms.uSuc.value = tex('suciedad', false, true);
  v.matAsa = matLiso({ color: 0x9a9a92, roughness: .35, metalness: .3 }, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVaiven,uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
     { float ph=instanceMatrix[3].z*1.7+instanceMatrix[3].x*2.; float a=uVaiven*(1.+.25*sin(ph))+.05*sin(uT*3.1+ph)*min(1.,abs(uVaiven)*6.+.15); float cs=cos(a),sn=sin(a); float yy=transformed.y; transformed.z+=-yy*sn*0.; transformed.x+=-yy*sn*0.; transformed.z+=yy*sn; transformed.y=yy*cs; }`); });
  { // fuelle de goma entre vagones
    const g = new T.BufferGeometry(), P = [], I = [], n = 13, W = .52, HH = 2.06; for (let i = 0; i < n; i++) { const z = -.47 + i * .94 / (n - 1), k = i % 2 ? .045 : 0; for (const [x, y] of [[-W - k, 0], [-W - k, HH + k], [W + k, HH + k], [W + k, 0]]) P.push(x, y, z); } for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; I.push(a, b, b + 4, a, b + 4, a + 4); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); q.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2).map((_, i) => i % 7 * .13), 2)); v.gFuelle = q; v.matFuelle = matLiso({ color: 0x17181a, roughness: .7, side: T.DoubleSide });
  }
  const m = { vagones: [0, 1, 2].map(i => new Vagon(v, i)), tunel: crearTunel(), estacion: new T.Group(), cabina: new T.Group(), infoEst: e };
  for (const x of m.vagones) escena.add(x.g); escena.add(m.tunel, m.estacion, m.cabina);
  for (const [n, g] of Object.entries(e.geos)) { const o = new T.Mesh(g, e.mats[n]); o.receiveShadow = true; m.estacion.add(o); } m.estacion.visible = false;
  m.lamp = new T.InstancedMesh(new T.CylinderGeometry(.028, .028, 1.35, 8).rotateX(PI / 2), new T.MeshBasicMaterial({ toneMapped: false }), e.lamparas.length); const Q = new T.Matrix4(); e.lamparas.forEach((z, i) => { m.lamp.setMatrixAt(i, Q.makeTranslation(2.67, 3.19, z)); m.lamp.setColorAt(i, cTubo.setRGB(1, 1, 1)); }); m.estacion.add(m.lamp); m.lampRota = {};
  for (const [n, g] of Object.entries(c.geos)) { const o = new T.Mesh(g, c.mats[n]); o.receiveShadow = true; m.cabina.add(o); } m.cabina.visible = false; m.gCrV = gCrV; m.matCristal = matCristal;
  for (const s of [-1, 1]) { const o = new T.Mesh(new T.PlaneGeometry(1.04, .9), matCristal); o.position.set(s * .62, 1.48, -10.33); o.renderOrder = 5; m.cabina.add(o); }
  m.actualizar = () => { for (const x of m.vagones) if (x.g.visible) x.actualizar(); if (m.estacion.visible) { const k = luz.uE.value.x; for (let i = 0; i < e.lamparas.length; i++) { const b = k * (m.lampRota[i] ?? 1); m.lamp.setColorAt(i, cTubo.setRGB(5 * b + .02, 5.2 * b + .02, 4.4 * b + .02)); } m.lamp.instanceColor.needsUpdate = true; } };
  return m;
}
