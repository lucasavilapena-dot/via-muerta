// Personajes: carga de mallas, materiales de piel/pelo/ojos, esqueleto y animación.
import * as T from './lib/three.module.min.js';
import { dinamico } from './luz.js';

const TL = new T.TextureLoader(), texCache = new Map();
export function tex(name, srgb = true, wrap = false) {
  const k = name + srgb + wrap;
  if (!texCache.has(k)) {
    const t = TL.load('tex/' + name + '.webp');
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4;
    if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping;
    texCache.set(k, t);
  }
  return texCache.get(k);
}


const AO_V = `attribute float aAo; varying float vAo;`;
function conAO(m, { piel = 0, pelo = 0 } = {}) {
  return dinamico(m, 'ao' + piel + pelo, s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + AO_V).replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo=aAo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;')
      .replace('#include <aomap_fragment>', `float ao=mix(vAo,1.,.08);
        reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao;
        reflectedLight.directDiffuse*=mix(ao,1.,.45); reflectedLight.directSpecular*=mix(ao,1.,.3);`);
    if (piel) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>',
      T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        `{ float nl=dot(geometryNormal,directLight.direction); vec3 w=vec3(.42,.16,.10);
           vec3 sss=clamp((vec3(nl)+w)/((1.+w)*(1.+w)),0.,1.); sss=mix(sss,sss*sss*(3.-2.*sss),.35);
           reflectedLight.directDiffuse += sss*directLight.color*BRDF_Lambert(material.diffuseColor); }`));
    if (piel) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `vec3 mapN; mapN.xy=texture2D(normalMap,vNormalMapUv).xy*2.-1.; mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy))); mapN.xy*=normalScale; normal=normalize(tbn*mapN);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=texture2D(normalMap,vNormalMapUv).b;');
    if (pelo) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.95,roughnessFactor,smoothstep(.02,.2,dot(diffuseColor.rgb,vec3(.33))));');
  });
}
const S = o => new T.MeshStandardMaterial(o);
const matCache = new Map();
function material(id, cfg, tipo, nombre) {
  const c = { ...cfg }, k = id + '|' + tipo + '|' + nombre; if (matCache.has(k)) return matCache.get(k);
  let m;
  const pielTex = c.piel || id;
  if (tipo === 'piel') m = conAO(S({ map: tex('piel_' + pielTex), normalMap: tex('rel_' + pielTex, false), normalScale: new T.Vector2(c.relieve ?? 1, c.relieve ?? 1), roughness: 1, metalness: 0, envMapIntensity: .9 }), { piel: 1 });
  else if (tipo === 'ojos') m = conAO(new T.MeshPhysicalMaterial({ map: tex('ojo_' + (c.ojo || 'brown')), color: c.ojoColor ?? 0xe9e4e0, roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6, transparent: false, alphaTest: .4 }));
  else if (tipo === 'dientes') m = conAO(S({ map: tex('dientes'), color: c.diente ?? 0xd8cdb8, roughness: .22, envMapIntensity: .6 }));
  else if (tipo === 'pelo') m = conAO(S({ map: tex('pelo_' + (c.pelo || id)), color: c.peloColor ?? 0xffffff, roughness: c.peloRug ?? .48, alphaTest: .42, alphaToCoverage: true, side: T.DoubleSide, envMapIntensity: .7 }), { pelo: 1 });
  else if (tipo === 'cejas') m = conAO(S({ map: tex(c.ceja), color: c.cejaColor ?? 0xffffff, roughness: .9, transparent: true, alphaTest: .05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  else if (tipo === 'pest') m = conAO(S({ map: tex('pest'), color: 0x0a0806, roughness: .9, transparent: true, alphaTest: .08, depthWrite: false, side: T.DoubleSide }));
  else if (tipo === 'camison') m = conAO(S({ color: c.tela ?? 0x6d7472, roughness: .5, normalMap: tex('tela_n', false, true), normalScale: new T.Vector2(1.3, 1.3), map: tex('tela', true, true), side: T.DoubleSide, envMapIntensity: .6 }));
  else if (tipo === 'vestido') m = conAO(S({ map: tex('vestido', true, true), roughness: .88, normalMap: tex('tela_n', false, true), normalScale: new T.Vector2(.6, .6), side: T.DoubleSide, envMapIntensity: .5 }));
  else if (tipo === 'toquilla') m = conAO(S({ map: tex('punto', true, true), color: 0xffffff, roughness: .95, bumpMap: tex('punto', true, true), bumpScale: 3, side: T.DoubleSide, envMapIntensity: .4 }));
  else if (tipo === 'abrigo') m = conAO(S({ color: 0x0b0e17, roughness: .82, normalMap: tex('tela_n', false, true), normalScale: new T.Vector2(.5, .5), side: T.DoubleSide }));
  else if (tipo === 'gorra') m = conAO(S({ map: tex('gorra'), roughness: .42, side: T.DoubleSide }));
  else { const t = c[tipo] || tipo; m = conAO(S({ map: tex(t), color: c[tipo + 'Color'] ?? 0xffffff, bumpMap: tex(t), bumpScale: 1.2, roughness: tipo === 'zapato' ? .45 : .86, side: T.DoubleSide, envMapIntensity: .7 })); }
  if (tipo === 'piel' && c.pielColor) m.color.set(c.pielColor);
  if (c.brillo && (tipo === 'piel' || tipo === 'ojos')) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = tipo === 'ojos' ? c.brillo * 2 : c.brillo; }
  m.name = k; matCache.set(k, m); return m;
}

const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const plantillas = new Map(), crudos = new Map();
export async function cargar(id, cfg = {}, alias = id) {
  if (plantillas.has(alias)) return plantillas.get(alias);
  if (!crudos.has(id)) crudos.set(id, leer(id)); const c = await crudos.get(id), pl = { ...c, alias, cfg: { ...c.mats, ...cfg } }; plantillas.set(alias, pl); return pl;
}
async function leer(id) {
  const r = await fetch('gente/' + id + '.json'); if (!r.ok) throw Error('No se pudo cargar ' + id);
  const h = await r.json(), bin = atob(h.data), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete h.data;
  const A = (C, [o, n]) => new C(buf.buffer, o, n);
  const partes = h.parts.map(p => {
    const g = new T.BufferGeometry(), c = p.c, q = A(Uint16Array, p.p), pos = new Float32Array(c * 3); for (let i = 0; i < c * 3; i++) pos[i] = q[i] / 65535 * p.sc[i % 3] + p.lo[i % 3];
    const uq = A(Uint16Array, p.uv), uv = new Float32Array(c * 2); for (let i = 0; i < c * 2; i++) uv[i] = uq[i] / 65535 * p.usc[i % 2] + p.ulo[i % 2];
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(A(Int8Array, p.nm)), 3, true));
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(A(Uint8Array, p.si)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(A(Uint8Array, p.sw)), 4, true));
    g.setAttribute('aAo', new T.BufferAttribute(new Uint8Array(A(Uint8Array, p.ao)), 1, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(A(Uint16Array, p.ix)), 1));
    const mo = Object.keys(p.mo);
    if (mo.length) {
      g.morphTargetsRelative = true; g.morphAttributes.position = []; g.morphAttributes.normal = [];
      for (const m of mo) {
        const e = p.mo[m], I = A(Uint16Array, e.i), d = A(Int16Array, e.d), n = A(Int8Array, e.n), P = new Float32Array(c * 3), N = new Float32Array(c * 3);
        for (let i = 0; i < I.length; i++) for (let k = 0; k < 3; k++) { P[I[i] * 3 + k] = d[i * 3 + k] / 32767 * e.s; N[I[i] * 3 + k] = n[i * 3 + k] / 127 * 2; }
        g.morphAttributes.position.push(new T.BufferAttribute(P, 3)); g.morphAttributes.normal.push(new T.BufferAttribute(N, 3));
      }
    }
    g.boundingSphere = new T.Sphere(V3(0, .9, 0), 1.6); return { g, tipo: p.m, nombre: p.n, mo };
  });
  return { id, mats: h.mats, partes, huesos: h.bones, alto: h.h };
}
const texSombra = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.45, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return t = new T.CanvasTexture(c); }; })();
let gSom, mSom;

const Q = () => new T.Quaternion(), q1 = Q(), q2 = Q(), v1 = V3(), v2 = V3(), v3 = V3(), e1 = new T.Euler();
const rad = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const tabla = (t, a) => { t = ((t % 1) + 1) % 1 * (a.length - 1); const i = Math.floor(t); return lerp(a[i], a[i + 1] ?? a[i], t - i); };
const CADERA = [30, 25, 15, 5, -5, -10, -4, 14, 27, 32, 30], RODILLA = [5, 15, 15, 8, 4, 9, 36, 60, 48, 18, 5], TOBILLO = [0, -6, 3, 7, 10, 4, -16, -8, 0, 2, 0];
const DEDOS = ['index', 'middle', 'ring', 'pinky'];

export class Persona {
  constructor(pl) {
    this.pl = pl; this.g = new T.Group(); this.cuerpo = new T.Group(); this.g.add(this.cuerpo);
    this.rest = pl.huesos.map(b => V3(...b[2])); this.fin = pl.huesos.map(b => V3(...b[3])); this.pad = pl.huesos.map(b => b[1]);
    this.dir = this.rest.map((r, i) => this.fin[i].clone().sub(r).normalize());
    this.idx = {}; this.h = pl.huesos.map((b, i) => { const o = new T.Bone(); o.name = b[0]; this.idx[b[0]] = i; return o; });
    this.h.forEach((o, i) => { const p = this.pad[i]; if (p >= 0) { this.h[p].add(o); o.position.copy(this.rest[i]).sub(this.rest[p]); } else { this.cuerpo.add(o); o.position.copy(this.rest[i]); } });
    this.g.updateMatrixWorld(true);
    this.sk = new T.Skeleton(this.h, this.rest.map(r => new T.Matrix4().makeTranslation(-r.x, -r.y, -r.z)));
    this.mallas = pl.partes.map(p => { const m = new T.SkinnedMesh(p.g, material(pl.alias, pl.cfg, p.tipo, p.nombre)); m.bind(this.sk, new T.Matrix4()); m.castShadow = !['pest', 'cejas', 'dientes', 'ojos'].includes(p.tipo); m.receiveShadow = true; m.frustumCulled = true; m.boundingSphere = new T.Sphere(V3(0, .9, 0), 1.7); m.tipo = p.tipo; m.mo = p.mo; if (p.tipo === 'pest' || p.tipo === 'cejas') m.renderOrder = 2; this.cuerpo.add(m); return m; });
    gSom ||= new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); mSom ||= new T.MeshBasicMaterial({ map: texSombra(), transparent: true, depthWrite: false, opacity: .8, color: 0, polygonOffset: true, polygonOffsetFactor: -3 });
    this.som = new T.Mesh(gSom, mSom); this.som.position.y = .006; this.som.scale.set(.85, 1, .75); this.som.renderOrder = 1; this.g.add(this.som); this.som2 = new T.Mesh(gSom, mSom); this.som2.position.set(0, .47, -.02); this.som2.scale.set(.62, 1, .6); this.som2.visible = false; this.g.add(this.som2);
    this.L1 = this.rest[this.idx.lowerarm_r].distanceTo(this.rest[this.idx.upperarm_r]); this.L2 = this.rest[this.idx.hand_r].distanceTo(this.rest[this.idx.lowerarm_r]);
    this.loc = this.h.map(Q); this.meta = this.h.map(Q); this.glob = this.h.map(Q); this.pos = this.h.map(() => V3());
    this.cadera = 0; this.metaCadera = 0; this.cara = { blink: 0, jaw: 0, grin: 0, smile: 0, wide: 0, anger: 0, pucker: 0 }; this.caraMeta = {};
    this.t = Math.random() * 100; this.pose = 'pie'; this.vel = 0; this.fase = Math.random(); this.suave = 8; this.parpadeo = 2 + Math.random() * 4; this.dormido = false; this.habla = 0; this.mira = null; this.cab = { x: 0, y: 0, z: 0 }; this.ojo = { x: 0, y: 0 }; this.op = {}; this.tiembla = 0; this.balanceo = 1;
    this.pierna = this.rest[this.idx.thigh_l].y; this.tob = this.rest[this.idx.calf_l].y; this.altOjos = this.rest[this.idx.eye_l].y;
  }
  capa(n, on = true) { this.g.traverse(o => { if (on) o.layers.enable(n); else o.layers.disable(n); }); }
  soloCapa(n) { this.g.traverse(o => o.layers.set(n)); }
  visible(v) { this.g.visible = v; return this; }
  // --- construcción de poses en el espacio del personaje (mira a +z) ---
  eul(n, x, y = 0, z = 0) { this.meta[this.idx[n]].setFromEuler(e1.set(x * rad, y * rad, z * rad, 'YXZ')); }
  apunta(n, x, y, z, giro = 0) { // orienta el hueso hacia (x,y,z) con el giro heredado del padre
    const i = this.idx[n], p = this.pad[i], gp = this.glob[p]; v1.copy(this.dir[i]).applyQuaternion(gp); v2.set(x, y, z).normalize(); q1.setFromUnitVectors(v1, v2);
    if (giro) q1.premultiply(q2.setFromAxisAngle(v2, giro * rad)); this.glob[i].copy(q1).multiply(gp); this.meta[i].copy(gp).invert().multiply(this.glob[i]);
  }
  brazoA(s, meta, polo = [0, -1, -.25], mano) { // cinemática inversa: lleva la mano a un punto del mundo
    const I = this.idx, S0 = this.pos[I['upperarm_' + s]]; const t = v3.copy(meta); this.cuerpo.updateWorldMatrix(true, false); this.cuerpo.worldToLocal(t); t.y -= this.cadera; t.sub(S0);
    const d = clamp(t.length(), .12, (this.L1 + this.L2) * .985); t.normalize(); const a = Math.acos(clamp((this.L1 * this.L1 + d * d - this.L2 * this.L2) / (2 * this.L1 * d), -1, 1)); const p = V3(polo[0] * (s === 'l' ? 1 : -1), polo[1], polo[2]); p.addScaledVector(t, -p.dot(t)).normalize();
    const b = V3().copy(t).multiplyScalar(Math.cos(a)).addScaledVector(p, Math.sin(a)); const c = V3().copy(t).multiplyScalar(d).addScaledVector(b, -this.L1).normalize(); this.apunta('upperarm_' + s, b.x, b.y, b.z); this.apunta('lowerarm_' + s, c.x, c.y, c.z, this.op['giro_' + s] ?? 0); const m = mano || [c.x, c.y, c.z]; this.apunta('hand_' + s, m[0], m[1], m[2], this.op['giroM_' + s] ?? 0);
  }
  cadena(...ns) { for (const n of ns) { const i = this.idx[n], p = this.pad[i]; if (p >= 0) this.glob[i].copy(this.glob[p]).multiply(this.meta[i]); else this.glob[i].copy(this.meta[i]); } }
  dedos(l, r = l, pulgar = 14) { for (const [s, a] of [['l', l], ['r', r]]) { const sg = s === 'l' ? -1 : 1; for (const d of DEDOS) for (let k = 1; k < 4; k++) { const i = this.idx[`${d}_0${k}_${s}`], b = this.dir[i]; v1.set(b.z, 0, -b.x).cross(b).cross(b); /* eje perpendicular */ this.ejeDedo(i, s, a * (k === 1 ? .7 : 1)); } this.ejeDedo(this.idx['thumb_02_' + s], s, pulgar * .6); } }
  ejeDedo(i, s, g) { // flexiona hacia la palma: eje = dirección del dedo × normal de la palma
    const m = this.idx['middle_01_' + s], h = this.idx['hand_' + s], ix = this.idx['index_01_' + s], pk = this.idx['pinky_01_' + s];
    v1.copy(this.rest[m]).sub(this.rest[h]); v2.copy(this.rest[ix]).sub(this.rest[pk]); v3.crossVectors(v1, v2).normalize(); if (s === 'r') v3.negate(); // v3 = dorso
    v1.crossVectors(this.dir[i], v3).normalize(); this.meta[i].setFromAxisAngle(v1, -g * rad);
  }
  montar(dt) {
    const o = this.op, t = this.t, I = this.idx; for (const m of this.meta) m.identity();
    const res = Math.sin(t * (this.dormido ? 1.1 : 1.6)), vai = this.balanceo * (Math.sin(t * 1.13) * .6 + Math.sin(t * 2.31 + 1) * .4);
    let tx = o.torso ?? 0, ty = o.giroTorso ?? 0, tz = (o.ladeo ?? 0) + vai * .9;
    let cad = 0;
    if (this.pose === 'sentado') {
      this.eul('pelvis', -8 + tx * .3, 0, tz * .3); this.eul('spine_01', 6 + tx * .25 + res * .4, ty * .3, tz * .3); this.eul('spine_02', 7 + tx * .25 + res * .7, ty * .35, tz * .4); this.eul('spine_03', 4 + tx * .2 - res * .6, ty * .35, tz * .3);
      this.cadena('Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r');
      const ab = o.abre ?? .16; for (const [s, k] of [['l', 1], ['r', -1]]) { this.apunta('thigh_' + s, k * ab, -.08, 1); this.apunta('calf_' + s, k * (o.pies ?? .02), -1, o.pieZ ?? -.06); this.apunta('foot_' + s, k * .16, -.42, 1); }
      if (o.brazos === 'cruz') for (const [s, k] of [['l', 1], ['r', -1]]) { this.apunta('upperarm_' + s, k * .42, -1, .28); this.apunta('lowerarm_' + s, -k * .95, .02 + k * .1, .62, k * 40); this.apunta('hand_' + s, -k * .9, .1, .3); }
      else if (o.brazos === 'movil') for (const [s, k] of [['l', 1], ['r', -1]]) { this.apunta('upperarm_' + s, k * .22, -1, .32); this.apunta('lowerarm_' + s, -k * .42, .38, .9, k * 60); this.apunta('hand_' + s, -k * .3, .6, .7); }
      else if (o.brazos === 'regazo') for (const [s, k] of [['l', 1], ['r', -1]]) { this.apunta('upperarm_' + s, k * .30, -1, .16); this.apunta('lowerarm_' + s, -k * .62, -.38, .75, k * 50); this.apunta('hand_' + s, -k * .7, -.3, .6); }
      else for (const [s, k] of [['l', 1], ['r', -1]]) { this.apunta('upperarm_' + s, k * .26, -1, .10); this.apunta('lowerarm_' + s, -k * .12, -.55, .85, k * 60); this.apunta('hand_' + s, -k * .05, -.35, 1); }
      this.dedos(16, 20); cad = (o.asiento ?? .46) + .10 - this.rest[I.pelvis].y;
    } else if (this.pose === 'gatas') { // a cuatro patas, con codos y rodillas por encima del lomo
      const w = clamp(this.vel / .4), f = this.fase * 6.283, m = Math.sin(f);
      this.eul('pelvis', 76 + Math.sin(f * 2) * 4 * w, m * 9 * w, 0); this.eul('spine_01', 3, -m * 7 * w, 0); this.eul('spine_02', -4, -m * 7 * w, 0); this.eul('spine_03', -9, 0, 0); this.cadena('Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r');
      for (const [s, k] of [['l', 1], ['r', -1]]) {
        const a = m * k * w, b = Math.max(0, Math.cos(f) * k) * w;
        this.apunta('thigh_' + s, k * .95, .10 + b * .25, .42 + a * .60); this.apunta('calf_' + s, k * .16, -1, -.12 + a * .35); this.apunta('foot_' + s, k * .30, -.45, 1);
        this.apunta('upperarm_' + s, k * 1, .02 - b * .10, .40 - a * .62); this.apunta('lowerarm_' + s, k * .04, -1, .16 - a * .40); this.apunta('hand_' + s, k * .25, -.30, 1);
      }
      this.dedos(-6, -6, -4); cad = null;
    } else {
      const v = this.vel, w = clamp(v / .35), run = clamp((v - 1.8) / 1.6), f = this.fase, rig = o.rigido ?? 0;
      const A = (.62 + run * .55 + clamp(v / 1.3) * .25) * w, pel = Math.sin(f * 6.283 * 2) * 1.2 * w;
      this.eul('pelvis', 2 * w + run * 9 + tx * .3, (tabla(f, CADERA) - 10) * .10 * A, pel + tz * .2);
      this.eul('spine_01', 1 + tx * .25 + run * 5 + res * .3, -(tabla(f, CADERA) - 10) * .12 * A + ty * .3, -pel * .6 + tz * .3); this.eul('spine_02', 2 + tx * .25 + run * 4 + res * .8, ty * .35, tz * .3); this.eul('spine_03', 1 + tx * .2 - res * .7, ty * .35, tz * .2);
      this.cadena('Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03'); for (const s of ['l', 'r']) this.eul('clavicle_' + s, 0, 0, (s === 'l' ? 1 : -1) * (o.hombros ?? -9)); this.cadena('clavicle_l', 'clavicle_r');
      for (const [s, k, d] of [['l', 1, 0], ['r', -1, .5]]) {
        const h = tabla(f + d, CADERA) * A * rad, kn = (tabla(f + d, RODILLA) * (.75 + run * .7) * w + 3 + (o.flexion ?? 0)) * rad, th = h + (o.flexion ?? 0) * .5 * rad;
        this.apunta('thigh_' + s, k * (.05 + (o.piernas ?? 0)), -Math.cos(th), Math.sin(th)); this.apunta('calf_' + s, k * .02, -Math.cos(th - kn), Math.sin(th - kn));
        const an = tabla(f + d, TOBILLO) * w * rad; this.apunta('foot_' + s, k * .14, -.62 + Math.sin(an) * 1.2, 1);
      }
      for (const [s, k, d] of [['l', 1, .5], ['r', -1, 0]]) {
        const sw = (tabla(f + d, CADERA) - 10) * (1 - rig) * (.7 + run * 1.1) * w * rad, cd = (12 + run * 62 + Math.max(0, sw) * 25) * rad * (1 - rig * .8);
        const b = o['brazo_' + s];
        if (b) { this.apunta('upperarm_' + s, ...b[0]); this.apunta('lowerarm_' + s, ...b[1]); this.apunta('hand_' + s, ...(b[2] || b[1])); }
        else { this.apunta('upperarm_' + s, k * (.13 + (o.brazosFuera ?? 0)), -Math.cos(sw), Math.sin(sw)); this.apunta('lowerarm_' + s, k * .02, -Math.cos(sw + cd), Math.sin(sw + cd), k * (o.giroMano ?? -14)); this.apunta('hand_' + s, 0, -Math.cos(sw + cd * 1.1), Math.sin(sw + cd * 1.1)); }
      }
      this.dedos(o.dedos_l ?? o.dedos ?? 22, o.dedos_r ?? o.dedos ?? 24); cad = null;
    }
    if (o.agarra) { if (o.agarra_l !== false) this.brazoA('l', o.agarra); if (o.agarra_r !== false) this.brazoA('r', o.agarra); this.dedos(-6, 4, -8); }
    if (o.tapa) { this.brazoA('l', o.tapa[0], o.poloT, o.dirT?.[0]); this.brazoA('r', o.tapa[1], o.poloT, o.dirT?.[1]); this.dedos(9, 9, 6); }
    if (o.ik_r) { this.brazoA('r', o.ik_r, o.polo_r, o.dir_r); this.dedos(o.dedos ?? 22, o.dedos_r ?? 40, o.pulgar ?? 20); }
    this.som2.visible = this.pose === 'sentado' && !o.sinSombra;
    // cuello y cabeza
    const c = this.cab; let hx = o.cabX ?? 0, hy = o.cabY ?? 0, hz = o.cabZ ?? 0;
    if (this.dormido) { hx += 20 + res * 1.4; hz += o.cabSueño ?? 8; hy += vai * 2; }
    if (this.mira) {
      this.cuerpo.updateWorldMatrix(true, false); v1.copy(this.mira); this.cuerpo.worldToLocal(v1); v2.copy(this.pos[I.head]); v2.y += this.cadera + (o.sube ?? 0); v1.sub(v2); v1.y -= .08;
      let gy = Math.atan2(v1.x, v1.z) / rad, gx = -Math.atan2(v1.y, Math.hypot(v1.x, v1.z)) / rad; const mx = o.maxCuello ?? 75; const cy = clamp(gy, -mx, mx), cx = clamp(gx, -38, 45);
      hy = cy - ty * .9; hx = cx - tx * .8 + (o.alza ?? 0); this.ojo.y = damp(this.ojo.y, clamp(gy - this.cabReal?.y || 0, -28, 28), 18, dt); this.ojo.x = damp(this.ojo.x, clamp(gx - this.cabReal?.x || 0, -18, 18), 18, dt);
    } else { this.ojo.x = damp(this.ojo.x, o.ojoX ?? 0, 6, dt); this.ojo.y = damp(this.ojo.y, o.ojoY ?? Math.sin(t * .7) * 3 * (this.dormido ? 0 : 1), 6, dt); }
    const lc = o.velCabeza ?? 5; c.x = damp(c.x, hx, lc, dt); c.y = damp(c.y, hy, lc, dt); c.z = damp(c.z, hz, lc, dt); this.cabReal = { x: c.x + (o.torso ?? 0) * .8, y: c.y + ty * .9 };
    const tm = this.tiembla ? (Math.random() - .5) * this.tiembla : 0;
    this.eul('neck_01', c.x * .4 + tm, c.y * .42, c.z * .45); this.eul('head', c.x * .6 - res * .3 + tm, c.y * .58 + tm * 2, c.z * .55 + tm);
    this.eul('eye_l', this.ojo.x, this.ojo.y); this.eul('eye_r', this.ojo.x, this.ojo.y); return cad;
  }
  actualizar(dt) {
    this.t += dt; this.fase = (this.fase + dt * this.vel / (this.op.zancada ?? (1.12 + Math.max(0, this.vel - 1) * .34))) % 1;
    const cad = this.montar(dt), k = this.duro ? 1 : 1 - Math.exp(-this.suave * dt); this.duro = false;
    // mezcla en local y reconstrucción de globales
    for (let i = 0; i < this.h.length; i++) { const l = this.loc[i], n = this.h[i].name; if (n === 'neck_01' || n === 'head' || n.startsWith('eye')) l.copy(this.meta[i]); else l.slerp(this.meta[i], this.pose === 'pie' && this.vel > .05 ? Math.max(k, 1 - Math.exp(-20 * dt)) : k); this.h[i].quaternion.copy(l); const p = this.pad[i]; if (p < 0) { this.glob[i].copy(l); this.pos[i].copy(this.rest[i]); } else { this.glob[i].copy(this.glob[p]).multiply(l); this.pos[i].copy(this.rest[i]).sub(this.rest[p]).applyQuaternion(this.glob[p]).add(this.pos[p]); } }
    let c = cad; if (c === null) { const I = this.idx, y = Math.min(this.pos[I.foot_l].y, this.pos[I.foot_r].y); c = this.rest[I.foot_l].y - y; }
    this.cadera = this.nuevo === undefined ? c : damp(this.cadera, c, this.pose === 'pie' ? 22 : 9, dt); this.nuevo = 1; this.h[0].position.y = this.rest[0].y + this.cadera + (this.op.sube ?? 0);
    // cara
    const F = this.cara, M = this.caraMeta; this.parpadeo -= dt; let bl = this.dormido ? 1 : (M.blink ?? 0); if (!this.dormido && !this.op.sinParpadeo && this.parpadeo < .13) { bl = 1; if (this.parpadeo < 0) this.parpadeo = 1.6 + Math.random() * 4.5; }
    F.blink = damp(F.blink, bl, 26, dt); for (const m of ['grin', 'smile', 'wide', 'anger']) F[m] = damp(F[m], M[m] ?? 0, this.op.velCara ?? 9, dt);
    F.jaw = damp(F.jaw, (M.jaw ?? 0) + this.habla * (.55 + .2 * Math.sin(t0(this.t))), 24, dt); F.pucker = damp(F.pucker, this.habla * (.5 + .5 * Math.sin(this.t * 13)), 14, dt);
    for (const m of this.mallas) for (let i = 0; i < m.mo.length; i++) m.morphTargetInfluences[i] = F[m.mo[i]] || 0;
  }
  hueso(n, out = V3()) { return this.h[this.idx[n]].getWorldPosition(out); }
  ojos(out = V3()) { this.g.updateWorldMatrix(true, true); this.hueso('eye_l', out); return out.add(this.hueso('eye_r', v3)).multiplyScalar(.5); }
  colgar(n, obj) { this.h[this.idx[n]].add(obj); return obj; }
  mirarA(p) { this.mira = p ? (this.mira || V3()).copy(p) : null; }
  ya() { this.duro = true; this.nuevo = undefined; const s = this.op.velCabeza; this.op.velCabeza = 999; this.actualizar(1e-3); this.op.velCabeza = s; return this; }
}
const t0 = t => t * 19;
