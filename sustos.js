// Sobresaltos: los sustos pequeños, que cambian de un viaje a otro, y las distintas formas de acabar.
import * as T from './lib/three.module.min.js';
import { luz } from './luz.js';
import { cristal, matLiso } from './mundo.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => x * x * (3 - 2 * x);
const $ = s => document.querySelector(s);
const ve = (J, p) => { const d = p.clone().sub(J.cam.position); return d.normalize().dot(J.cam.getWorldDirection(V())); }; // 1 = lo tienes justo delante
const calma = J => J.estado === 'juego' && !J.muriendo && J.jug.libre && !J.bloqMirada && !J.llamada && J.ojos < .2 && J.trauma < .15 && !(J.jug.movilT > 0) && J.miedo < .75;
const fila = (J, n = 1.5) => J.gente.filter(q => q.dormido && q.pose === 'sentado' && q.g.visible && q.nivel === J.nivel && Math.abs(q.g.position.z) < 7.7 && Math.abs(q.g.position.z - J.jug.p.z) < n * 3);

let mMano; export function palmaTex() { // huella de una mano en el vaho de un cristal
  if (mMano) return mMano; const c = document.createElement('canvas'); c.width = 128; c.height = 176; const x = c.getContext('2d'); x.filter = 'blur(2.5px)'; x.fillStyle = '#fff'; const e = (a, b, w, h, g = 0) => { x.beginPath(); x.ellipse(a, b, w, h, g, 0, 7); x.fill(); }; e(62, 124, 31, 34); e(34, 58, 8.5, 32, -.20); e(54, 44, 8.5, 36, -.05); e(75, 46, 8.5, 34, .07); e(94, 62, 7.5, 27, .22); e(103, 116, 9, 28, .85);
  x.globalCompositeOperation = 'destination-out'; x.filter = 'blur(4px)'; e(62, 122, 13, 13); for (let i = 0; i < 40; i++) { x.globalAlpha = .35; e(rnd(20, 110), rnd(10, 160), rnd(1, 4), rnd(1, 4)); }
  const t = new T.CanvasTexture(c); return mMano = new T.MeshBasicMaterial({ color: 0x56625d, map: t, side: T.DoubleSide, transparent: true, opacity: .8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 });
}
export function huellaCristal(J, padre, p, ry, s = 1, k = 1) { const m = new T.Mesh(new T.PlaneGeometry(.155 * s, .215 * k), palmaTex()); m.position.copy(p); m.rotation.y = ry; m.rotation.z = rnd(-.25, .25); m.userData.propia = true; m.renderOrder = 6; padre.add(m); return m; }

// punto del cristal lateral al que miras, si está cerca
function enCristal(J, lejos) {
  const c = J.cam.position, d = J.cam.getWorldDirection(V()); if (Math.abs(d.x) < .42) return null; const s = Math.sign(d.x), t = (s * 1.30 - c.x) / d.x, p = c.clone().addScaledVector(d, t); if (t > lejos || t < .3) return null; const z = Math.abs(p.z); if (z < .85 || z > 4.15) return null; p.z = Math.sign(p.z) * (z < 2.5 ? clamp(z, 1.25, 1.95) : clamp(z, 3.05, 3.78)); p.y = 1.42; p.s = s; return p;
}

export const NERVIOS = {
  // alguien se estampa contra el cristal por fuera, con el tren en marcha, y el túnel se lo lleva
  *fuera(J) {
    let t = 0, p = null; while (t < 40) { t += J.dt; if (J.tren.v > 6 && !J.m.estacion.visible && calma(J) && (p = enCristal(J, 2.3))) break; p = null; yield; } if (!p) return false; yield rnd(.3, .9); p = enCristal(J, 2.6) || p; if (!calma(J)) return false;
    const X = luz.uX.value, K = cristal.uK.value; J.extFija = true; X.set(p.s > 0 ? 1.1 : 0, p.s > 0 ? 0 : 1.1, p.z, 1.1); cristal.uK.value = .22;
    const s = p.s, q = J.persona(Math.random() < .5 ? 'ejecutivo2' : 'tu2', { p: [s * 1.53, 0, p.z], ry: -s * 90, op: { torso: 8, sinParpadeo: true, velCabeza: 60, velCara: 40, maxCuello: 80, tapa: [V(s * 1.38, 1.44, p.z - s * .27), V(s * 1.38, 1.40, p.z + s * .27)], dirT: [[.1, 1, .1], [-.1, 1, .1]], poloT: [1, -.6, 0] }, cara: { jaw: 1, wide: 1 } }); q.choque = 0; q.sigueTe = true; q.op.sube = J.cam.position.y - 1.58; q.ya(); J.son.tocar('golpazo', { p: p.clone(), vol: 1.5, cerca: 1.6, bus: J.son.sus }); J.susto(null, { golpe: .55 }); J.miedo = 1;
    const e = J.coche(1).extra, H = [-1, 1].map(k => huellaCristal(J, e, V(s * 1.292, 1.52, p.z + k * .23), -s * PI / 2, k)); yield .62; J.son.tocar('chillido', { p: p.clone(), vol: .9 }); let v = 0; const n = J.nivel; while (q.g.position.z - p.z < 5 && J.nivel === n) { v += J.dt * 14; q.g.position.z += v * J.dt; X.z = q.g.position.z; q.op.tapa[0].z = q.g.position.z - s * .27 - v * .05; q.op.tapa[1].z = q.g.position.z + s * .27 - v * .05; yield; } J.quita(q); if (J.nivel === n) { J.extFija = false; cristal.uK.value = K; } return true;
  },
  // oyes un paso de más detrás de ti
  *pasos(J) {
    const j = J.jug; let p = j.pie, n = 0, t = 0, q = 0; while (t < 18) { t += J.dt; if (j.pie !== p) { p = j.pie; if (calma(J)) { n++; const a = 2.1 - Math.min(1.25, n * .12); J.son.tocar('paso' + n % 4, { p: V(j.p.x + Math.sin(j.yaw) * a, .1, j.p.z + Math.cos(j.yaw) * a), vol: 1.5, vel: .82, retraso: .27, cerca: 1 }); } } q = j.vel < .1 ? q + J.dt : 0; if (n >= 6 && q > .2) break; yield; }
    if (n < 6) return false; for (const a of [.95, .55]) { yield .52; J.son.tocar('paso2', { p: V(j.p.x + Math.sin(j.yaw) * a, .1, j.p.z + Math.cos(j.yaw) * a), vol: 1.9, vel: .78, cerca: 1 }); } J.miedo = .8; J.sub('(Un paso de más.)', 2.2); return true;
  },
  // un dormido se despierta a tu espalda y te mira hasta que le miras tú
  *espalda(J) {
    let q = null, t = 0; while (t < 14 && !q) { t += J.dt; if (calma(J)) q = fila(J).find(g => { const o = g.ojos(V()), d = o.distanceTo(J.cam.position); return d > .9 && d < 3.4 && ve(J, o) < .1; }); yield; } if (!q) return false;
    q.dormido = false; q.sigueTe = true; q.op.velCabeza = 40; q.op.maxCuello = 112; q.op.sinParpadeo = true; q.caraMeta = { wide: 1, smile: .25 }; J.son.tocar('huesos', { p: q.ojos(V()), vol: 1.6, cerca: 1.2 }); let visto = 0; t = 0; while (t < 7 && !visto) { t += J.dt; visto = ve(J, q.ojos(V())) > .86; yield; }
    if (visto) { J.miedo = .9; J.son.tocar('inverso', { vol: .7, bus: J.son.sus }); yield 1.5; } q.op.velCabeza = 1.6; q.sigueTe = false; q.dormido = true; q.op.sinParpadeo = false; q.caraMeta = {}; return true;
  },
  // falso susto: un dormido se vence de golpe justo cuando pasas
  *vence(J) {
    let q = null, t = 0; while (t < 16 && !q) { t += J.dt; if (calma(J) && J.jug.vel > .6) q = fila(J).find(g => { const o = g.ojos(V()), d = o.distanceTo(J.cam.position); return d < 1.55 && ve(J, o) > .45; }); yield; } if (!q) return false; const a = q.op.torso ?? 0;
    J.susto(null, { golpe: .4 }); J.son.tocar('cuerpo', { p: q.g.position.clone().setY(.5), vol: 1.5, cerca: 1.4 }); for (let k = 0; k < 1; k += J.dt / .22) { q.op.torso = a + 46 * k; yield; } yield 1.5; J.dice(Math.random() < .5 ? 'd_siguiente' : 'd_madrugo', { p: q.ojos(V()), quien: 'Viajero' }); yield 1.4; for (let k = 0; k < 1; k += J.dt / 3.5) { q.op.torso = a + 46 * (1 - suave(k)); yield; } q.op.torso = a; return true;
  },
  // las luces se van apagando una a una hacia ti
  *ola(J) {
    let t = 0; const g = luz.uG.value[1]; while (!(calma(J) && g.x + g.y > .7) && t < 10) { t += J.dt; yield; } if (t >= 10) return false; const x = g.x, y = g.y, v = J.coche(1), j = J.jug, n = J.nivel, delante = J.cam.getWorldDirection(V()).z < 0, antes = { ...v.muertos }, lam = J.lamp;
    for (let k = 0; k < 6; k++) { const i = delante ? k : 5 - k; v.muertos[i] = v.muertos[i + 6] = 0; if (J.coche(1) !== v) return true; if (i < 3) g.y = Math.max(0, g.y - y / 3); else g.x = Math.max(0, g.x - x / 3); J.son.tocar('apagon', { p: V(0, 2.1, -6.6 + i * 2.6), vol: .5 + k * .16, vel: 1.25 - k * .04, cerca: 1.6 }); J.trauma = Math.max(J.trauma, .1 + k * .04); yield .50 - k * .05; if (J.nivel !== n || J.muriendo || J.coche(1) !== v) { J.lamp = lam; return true; } }
    g.set(0, 0, 0, 0); J.lamp = 0; J.miedo = .9; yield .6; const r = J.son.tocar('jadeo', { p: J.cam.localToWorld(V(.32, 0, .2)), vol: 1.5, cerca: .6, bus: J.son.voz }); yield 1.7; r.parar(.05); J.lamp = lam; if (J.nivel !== n || J.muriendo || J.coche(1) !== v) return true; yield .35; if (J.coche(1) !== v) return true; for (const k in v.muertos) delete v.muertos[k]; Object.assign(v.muertos, antes); g.set(x, y, 0, 0); J.lamp = lam; J.son.tocar('neon', { vol: .7 }); return true;
  },
  // te paras y alguien te habla pegado a la oreja
  *oreja(J) {
    let t = 0, q = 0; while (t < 22 && q < 2.6) { t += J.dt; q = calma(J) && J.jug.vel < .1 ? q + J.dt : 0; yield; } if (q < 2.6) return false; const s = Math.random() < .5 ? -1 : 1; J.son.tocar(['w_noabras', 'w_vuelta', 'w_sitio'][Math.floor(rnd(0, 3))], { p: J.cam.localToWorld(V(s * .30, 0, .10)), vol: 2.4, cerca: .6, bus: J.son.voz }); J.miedo = .85; J.sub('(Alguien te habla al oído.)', 2.2); return true;
  },
  // falso susto: otro tren se cruza a toda velocidad
  *cruce(J) {
    let t = 0; while (!(calma(J) && !J.extFija && J.tren.v > 6) && t < 10) { t += J.dt; yield; } if (t >= 10) return false; const n = J.nivel, X = luz.uX.value, v = J.coche(1), g = luz.uG.value[1], x0 = g.x, y0 = g.y; J.extFija = true; J.son.tocar('cruce', { p: V(-1.8, 1.4, J.jug.p.z), vol: 1.5, cerca: 1.6 }); J.susto(null, { golpe: .45 }); t = 0;
    while (t < 2.7 && J.nivel === n && !J.muriendo) { t += J.dt; const e = clamp((2.7 - t) / .5), f = J.op.destellos ? (Math.sin(t * 46) > -.1 ? 1.25 : .12) : .55; X.set(e * f * 1.5, 0, 0, 14); if (J.coche(1) === v) g.set(x0 * (1 - e * .65), y0 * (1 - e * .65), g.z, 0); J.trauma = Math.max(J.trauma, .28 * e); yield; } if (J.nivel === n) J.extFija = false; return true;
  },
  // el que dormía allí ahora duerme a tu lado
  *cambio(J) {
    let t = 0; while (t < 18) { t += J.dt; if (calma(J) && J.jug.vel < 1.8) { const j = J.jug, q = fila(J, 4).find(g => { const o = g.ojos(V()); return o.distanceTo(J.cam.position) > 2.6 && ve(J, o) < .45; }); if (q) for (const s of [1, -1]) for (const dz of [.5, .9, -.5, -.9]) { const z = j.p.z + dz * (Math.cos(j.yaw) >= 0 ? 1 : 1), p = V(s * 1.02, 1.1, z); if (ve(J, p) < .25 && J.asientoLibre(s, z)) { q.g.position.set(s * 1.02, 0, z); q.g.rotation.y = -s * PI / 2; q.op.brazos = undefined; q.op.torso = 12; q.op.cabY = 40 * -s * Math.sign(z - j.p.z || 1); q.ya(); t = 0; while (t < 9 && ve(J, q.ojos(V())) < .82) { t += J.dt; yield; } if (t < 9) { J.miedo = .9; J.son.tocar('inverso', { vol: .45, bus: J.son.sus }); } return true; } } } yield .2; t += .2; } return false;
  },
};
// Reparte los sustos pequeños: espera a la calma, no repite y deja para el próximo viaje los que ya has visto.
export function* nervios(J, lista, { espera = [9, 16], entre = [20, 34], max = 2 } = {}) {
  const n0 = J.nivel; yield rnd(...espera); const cola = [...lista].map(n => [n, J.vistos.indexOf(n) + rnd(0, .9)]).sort((a, b) => a[1] - b[1]).map(a => a[0]); let n = 0;
  for (const k of cola) { if (J.nivel !== n0 || n >= max) return; const ok = yield* NERVIOS[k](J); if (J.nivel !== n0) return; if (ok) { n++; J.visto(k); (J.susHechos ||= []).push(k); yield rnd(...entre); } else yield 1; }
}

// ---------- formas de acabar ----------
function encara(J, q, o, cara) { // pone a q delante de tus ojos, sin golpe
  const d = V(q.g.position.x - J.cam.position.x, 0, q.g.position.z - J.cam.position.z); if (d.length() < .1 || o.recto) J.cam.getWorldDirection(d); d.y = 0; d.normalize(); J.forzarAbiertos = true; J.quiereOjos = false; J.jug.linterna = false; q.soloCapa(0); q.g.visible = true; q.dormido = false; q.mueve = null; q.resp?.parar(.4); q.resp = null; q.vel = 0; q.pose = 'pie'; q.balanceo = 0; q.op = { torso: 10, sinParpadeo: true, velCabeza: 20, velCara: 5, maxCuello: 80, alza: q.id === 'revisor' ? -9 : 0, sube: q.op.sube || 0 }; q.caraMeta = cara; q.sigueTe = true; J.cara = { q, d, t: 0, quieto: true, ...o };
}
function pinza() { // la picadora, vista muy de cerca
  const g = new T.Group(), m = matLiso({ color: 0x8b8f8d, roughness: .28, metalness: .9 }), n = matLiso({ color: 0x1b1a19, roughness: .6 }), caja = (w, h, l, x, y, z, mm = m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, l), mm); o.position.set(x, y, z); return o; }; const a = new T.Group(), b = new T.Group(); for (const [p, s] of [[a, 1], [b, -1]]) { p.add(caja(.020, .007, .075, 0, s * .0045, .030)); const t = new T.Mesh(new T.CylinderGeometry(.011, .013, .014, 20), m); t.position.set(0, s * .008, -.004); p.add(t); const h = caja(.013, .010, .10, 0, s * .012, .110, n); h.rotation.x = -s * .16; p.add(h); g.add(p); } const e = new T.Mesh(new T.CylinderGeometry(.004, .004, .030, 12).rotateZ(PI / 2), m); e.position.z = .062; g.add(e); g.a = a; g.b = b; a.rotation.x = .30; b.rotation.x = -.30; return g;
}
export const MUERTES = {
  // el revisor, sin prisa: te pica a ti
  *pica(J, q) {
    const c = J.cam, G = luz.uG.value[1]; J.silencio = true; for (const n of ['tension', 'dron', 'susurros', 'goteo']) J.bucles[n]?.volumen(0, .3); if (G.x + G.y + G.z < .4) G.set(.10, .10, .4, 0); J.son.tocar('huesos', { vol: 1 }); J.miedo = 1; J.trauma = .25; const D = Math.hypot(q.g.position.x - c.position.x, q.g.position.z - c.position.z);
    J.ojos = Math.min(J.ojos, .6); encara(J, q, { a: clamp(D, .55, 1.4), b: .37, dur: 1.7, luz: .34 }, { smile: .8, wide: .35 }); yield 1.0; J.dice('v_billete', { vol: 1.2 }); yield .55; const P = pinza(); c.add(P); q.caraMeta = { grin: .8, wide: 1 }; for (let k = 0; k < 1; k += J.dt / .95) { const e = suave(clamp(k)); P.position.set(.17 - .155 * e, -.25 + .245 * e, -.34 + .185 * e); P.rotation.set(.25 - .25 * e, .55 - .47 * e, .25 - .25 * e); yield; } yield .40;
    P.a.rotation.x = P.b.rotation.x = 0; J.son.tocar('picadora', { vol: 2.2, bus: J.son.sus }); J.son.tocar('tiron', { vol: .8, vel: 1.4, bus: J.son.sus }); J.trauma = .8; $('#agujero').className = 'on'; P.removeFromParent(); J.cara.b = .25; J.cara.ojo = 1; q.caraMeta = { smile: 1, wide: 1 }; J.luzCara.intensity = .7; yield 1.15; J.son.tocar('picadora', { vol: 2.2, bus: J.son.sus });
  },
  // la del cristal te arrastra al fondo
  *agua(J, q) {
    const j = J.jug; J.forzarAbiertos = true; J.verYo = false; j.linterna = false; j.sentado = null; J.son.tocar('tiron', { vol: 1, bus: J.son.sus }); J.son.tocar('mojado1', { vol: 1.2 }); J.son.tocar('grito1', { vol: .55, vel: .7, bus: J.son.sus }); J.susto(null, { golpe: .8 }); j.altura = .36; J.bloqMirada = { p: V(j.p.x - Math.sin(j.yaw) * .25, 3, j.p.z - Math.cos(j.yaw) * .25), k: 7 }; const a = $('#agua'); a.className = 'on'; yield .28; a.classList.add('sube'); J.silencio = true; yield .55; J.bajoAgua = true; J.son.tocar('ahogo', { vol: 1.1, bus: J.son.voz }); yield .65;
    J.bloqMirada = null; J.luces(1, .04, .04, 0); J.cine.u.uSue.value = .28; J.cine.u.uSat.value = .5; J.luzCara.color.set(0x8fe0d2); encara(J, q, { a: 1.3, b: .31, dur: 2.2, luz: 2.6, recto: true }, {}); J.cara.c = 0x8fe0d2; q.op.torso = 16; yield 1.75; q.caraMeta = { jaw: 1.2, wide: 1 }; J.trauma = .3; yield 1.0; J.bajoAgua = false; J.cine.u.uSue.value = 0; J.cine.u.uSat.value = 1;
  },
  // te tiran al suelo y se asoman todos
  *corro(J, q) {
    J.verYo = false; const j = J.jug, L = J.gente.filter(g => g.g.visible && g.id !== 'revisor' && g.mallas[0].layers.isEnabled(0)).sort((a, b) => a.g.position.distanceTo(j.p) - b.g.position.distanceTo(j.p)).slice(0, 7); J.forzarAbiertos = true; j.linterna = false; j.sentado = null; J.silencio = true; J.luces(1, 0, 0, 0); J.son.tocar('inhala', { vol: 1.1 }); yield 1.0; J.susto(null, { golpe: .9, son: 'coro' }); J.son.tocar('cuerpo', { vol: 1, retraso: .16 }); J.sub('¡SIÉNTATE!', 1.6); j.alto = 1.2; j.altura = .26; J.bloqMirada = { p: V(j.p.x, 4, j.p.z - .02), k: 14 }; J.luces(1, .05, .05, .85);
    L.forEach((g, k) => { const a = k / L.length * 2 * PI + .45; g.pose = 'pie'; g.vel = 0; g.mueve = null; g.choque = 0; g.dormido = false; g.g.rotation.set(0, a + PI, 0); g.g.position.set(j.p.x + Math.sin(a) * .66, 0, j.p.z + Math.cos(a) * .66); g.op = { torso: 30, hombros: -4, sinParpadeo: true, maxCuello: 70, velCabeza: 30, velCara: 6, brazosFuera: .05 }; g.caraMeta = { wide: 1, smile: 1 }; g.sigueTe = true; g.ya(); });
    let t = 0; while (t < 2.3) { t += J.dt; for (const g of L) g.op.torso = 30 + 26 * suave(clamp(t / 2.2)); if (t > 1.1 && !j.dicho) { j.dicho = 1; J.son.tocar('w_quedate', { vol: 1.6, bus: J.son.voz }); } yield; } j.dicho = 0;
  },
};

// ---------- la del cristal te alcanza: cada vez un susto distinto, y sigues donde estabas ----------
const VENTANAS = [-3.4, -1.6, 1.6, 3.4], cerca = z => VENTANAS.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a);
const ALCANCE = {
  // te tira del tobillo y te arrastra por el pasillo
  arrastre: { vale: J => J.jug.p.z < 1.8, *va(J, A) {
    const j = J.jug; J.verYo = false; J.susto(null, { golpe: .9, son: 'tiron' }); J.son.tocar('cuerpo', { vol: 1, retraso: .14, bus: J.son.sus }); J.son.tocar('grito1', { vol: .6, vel: .75, bus: J.son.sus }); j.altura = .36; j.alto = 1.0; A.soloCapa(0); A.pose = 'gatas'; A.suave = 40; A.vel = 5; A.sigueTe = true; A.op = { alza: -74, maxCuello: 95, velCabeza: 30, zancada: .62, sinParpadeo: true }; A.caraMeta = { jaw: 1, wide: 1 }; A.g.rotation.set(0, PI, 0); A.g.position.set(0, 0, j.p.z + 1.30); A.g.visible = true; A.ya(); J.bloqMirada = { q: A, k: 16 }; J.luces(1, .06, .06, .45); J.foco = { p: V(j.p.x, .55, j.p.z + .35), k: .8, c: 0x9fd0cc };
    yield .45; const s = J.son.tocar('unas', { p: A.g.position, vol: 2, cerca: 1.6, bus: J.son.sus }); let v = 0; while (j.p.z < 6.0) { v = Math.min(5.2, v + J.dt * 9); j.p.z = Math.min(6.0, j.p.z + v * J.dt); j.p.x *= 1 - Math.min(1, J.dt * 5); A.g.position.z = j.p.z + 1.30 - clamp((j.p.z - 3.5) / 2.5) * .55; s.mover(A.g.position); J.foco.p.set(j.p.x, .62, j.p.z + .20); J.trauma = Math.max(J.trauma, .35); yield; }
    s.parar(.05); J.foco = null; J.luces(1, 0, 0, 0); A.g.visible = false; J.son.tocar('portazo', { vol: 1, bus: J.son.sus }); J.bloqMirada = null; yield .7; j.pitch = 0; j.yaw = 0; j.altura = undefined; yield .9;
  } },
  // se apaga todo, la oyes acercarse y, al volver la luz, la tienes en la cara
  cara: { *va(J, A) {
    const j = J.jug, a = (d, n) => J.son.tocar(n, { p: V(j.p.x + Math.sin(j.yaw) * d, .1, j.p.z + Math.cos(j.yaw) * d), vol: 1.8, cerca: 1 }); A.g.visible = false; J.apagon(1); J.luces(1, 0, 0, 0); J.miedo = 0; yield .9; a(1.9, 'mojado0'); yield .62; a(1.2, 'mojado2'); yield .62; a(.55, 'mojado1'); yield 1.1; J.luces(1, .10, .10, .35); yield* J.golpeCara(A, Math.floor(rnd(0, 4))); $('#tactil').classList.add('fuera'); J.apagon(1); J.luces(1, 0, 0, 0); A.g.visible = false; yield 1.0;
  } },
  // las manos golpean todas las ventanas, una detrás de otra, hasta la tuya
  huellas: { vale: J => Math.abs(cerca(J.jug.p.z) - J.jug.p.z) < 1.15 && !J.m.estacion.visible, *va(J, A) {
    const j = J.jug, e = J.coche(1).extra, zc = cerca(j.p.z), s = Math.abs(j.p.x) > .12 ? Math.sign(j.p.x) : Math.random() < .5 ? -1 : 1, dir = j.p.z < 0 ? 1 : -1, X = luz.uX.value; A.g.visible = false; J.miedo = 0; J.bloqMirada = { p: V(0, 1.45, j.p.z + dir * 5), k: 8 }; yield 1.1; const g = luz.uG.value[1], v = J.coche(1), antes = { ...v.muertos }, g0 = g.clone();
    const L = VENTANAS.slice().sort((a, b) => Math.abs(b - j.p.z) - Math.abs(a - j.p.z)).flatMap(z => z === zc ? [[-s, z]] : [[s, z], [-s, z]]); for (const [k, [l, z]] of L.entries()) { for (const m of [-1, 1]) huellaCristal(J, e, V(l * 1.292, rnd(1.40, 1.56), z + m * .21), -l * PI / 2, m * 1.15, 1.15); J.son.tocar('portazo', { p: V(l * 1.3, 1.4, z), vol: 1.1 + k * .08, vel: rnd(.95, 1.2), cerca: 1.5 }); J.trauma = Math.max(J.trauma, .2 + k * .05); if (k < 6) { const i = dir > 0 ? 5 - k : k; v.muertos[i] = v.muertos[i + 6] = 0; if (i < 3) g.y = Math.max(.03, g.y - g0.y * .30); else g.x = Math.max(.03, g.x - g0.x * .30); } yield .42 - k * .042; }
    J.bloqMirada = { p: V(s * 1.3, 1.5, zc), k: 5 }; const x0 = j.p.x; g.set(.16, .16, 0, 0); for (let e = 0; e < 1; e += J.dt / 1.5) { j.p.x = x0 + (s * .52 - x0) * suave(e); j.p.z += (zc - j.p.z) * Math.min(1, J.dt * 2); yield; } J.extFija = true; X.set(s > 0 ? .8 : 0, s > 0 ? 0 : .8, zc, 1.1); cristal.uK.value = .2; A.soloCapa(0); A.pose = 'pie'; A.vel = 0; A.suave = 60; A.op = { torso: 8, sinParpadeo: true, velCabeza: 60, velCara: 40, maxCuello: 80, sube: J.cam.position.y - .04 - A.altOjos, tapa: [V(s * 1.39, 1.42, zc - s * .26), V(s * 1.39, 1.42, zc + s * .26)], dirT: [[.1, 1, .1], [-.1, 1, .1]], poloT: [1, -.6, 0] }; A.caraMeta = { jaw: 1.15, wide: 1 }; A.sigueTe = true; A.g.rotation.set(0, -s * PI / 2, 0); A.g.position.set(s * 1.55, 0, zc); A.g.visible = true; A.ya();
    J.bloqMirada = { q: A, k: 30 }; J.zoom = .60; g.set(.02, .02, 0, 0); J.foco = { p: V(s * 1.36, 1.30, zc), k: .30, r: 1.6, c: 0x9fd0cc }; J.susto(null, { golpe: 1, son: 'golpazo' }); J.son.tocar('grito2', { vol: .9, bus: J.son.sus }); for (const m of [-1, 1]) huellaCristal(J, e, V(s * 1.292, 1.54, zc + m * .25), -s * PI / 2, m * 1.15, 1.15); yield 1.15; J.apagon(1); J.luces(1, 0, 0, 0); J.foco = null; J.zoom = 0; A.g.visible = false; for (const k in v.muertos) delete v.muertos[k]; Object.assign(v.muertos, antes); X.set(0, 0, 0, 3); cristal.uK.value = 1; J.extFija = false; yield 1.0;
  } },
  // te hunde en un agua que no está
  agua: { *va(J, A) {
    const j = J.jug; yield* MUERTES.agua(J, A); $('#negro').style.opacity = 1; J.cara = null; j.pitch = 0; A.g.visible = false; $('#agua').className = ''; J.son.tocar('golpe', { vol: .5 }); yield .9; J.son.tocar('inhala', { vol: 1.2, vel: 1.3, bus: J.son.voz }); j.alto = .5; J.co(J.negro(0, .8)); J.sub('(Estás seco.)', 3); yield .4;
  } },
};
export function* alcanza(J, A, luces) { // luces: cómo tiene que quedar el coche después
  const j = J.jug, n = J.nivel, lin = j.linterna, op = { ...A.op }; j.libre = false; J.silencio = true; J.forzarAbiertos = true; J.quiereOjos = false; J.avT = J.subT = 0; for (const s of ['#aviso', '#sub']) $(s).classList.remove('on'); $('#tactil').classList.add('fuera');
  const k = Object.keys(ALCANCE).filter(k => ALCANCE[k].vale?.(J) ?? true).map(k => [k, J.vistos.indexOf('a_' + k) + rnd(0, .9)]).sort((a, b) => a[1] - b[1])[0][0]; J.visto('a_' + k); J.ultimo = k; yield* ALCANCE[k].va(J, A); if (J.nivel !== n) return;
  J.cara = J.foco = J.bloqMirada = null; J.zoom = 0; J.forzarAbiertos = J.bajoAgua = J.silencio = false; J.verYo = true; j.altura = undefined; j.linterna = lin; Object.assign(A, { pose: 'pie', suave: 8, vel: 0, op, sigueTe: false, tiembla: 0, balanceo: 1 }); A.caraMeta = {}; A.soloCapa(1); A.g.rotation.set(0, j.p.z > 0 ? 0 : PI, 0); A.g.position.set(0, 0, j.p.z > 0 ? -6.2 : 6.2); A.g.visible = true; A.ya(); J.luces(1, ...luces()); J.son.tocar('neon', { vol: .7 }); $('#tactil').classList.remove('fuera'); j.libre = true;
}

// ---------- la puerta se atasca, y no la sujeta el óxido ----------
export function* puertaAtascada(J, quien = 'ahogada') {
  const j = J.jug, D = a => J.coche(1).abrirTestero(-1, a), dos = J.coche(2), P = V(0, 1.2, -7.85); let ab = false; const o = J.pon({ p: V(.1, 1.1, -7.75), r: 1.7, txt: 'Abrir la puerta', fn: () => { ab = true; J.saca(o); } }); yield () => ab;
  dos.g.visible = true; dos.abrirTestero(1, 1); J.son.tocar('corredera', { p: P, vol: .8, vel: 1.2 }); for (let k = 0; k < 1; k += J.dt / .20) { D(.15 * k); yield; } D(.15); J.son.tocar('cuerpo', { p: P, vol: .9 }); J.trauma = Math.max(J.trauma, .3); J.sub('(Se ha atascado.)', 2.4); J.silencio = true; yield .7;
  let pr = 0, r = 0; const t = J.pon({ p: V(.25, 1.15, -7.75), r: 1.9, k: .7, pri: 1, txt: 'Tirar más fuerte', mant: 2.8, durante: (p, h, dt) => { pr = p; D(.15 + p * .16 + (h ? Math.sin(J.t * 44) * .005 : 0)); if (h && (r -= dt) < 0) { r = .55; J.son.tocar('cruje' + Math.floor(rnd(0, 3)), { p: P, vol: 1.1, vel: rnd(.9, 1.25) }); } }, fn: () => { pr = 1; } });
  yield () => pr > .36; const re = J.son.tocar('jadeo', { p: V(.30, 1.5, -8.3), vol: .5, cerca: .8, bus: J.son.voz }); yield () => pr > .74; J.saca(t); re.parar(.03);
  // justo antes de abrir: silencio, unos dedos en el borde, una cara y el tirón
  j.libre = false; J.forzarAbiertos = true; j.linterna = false; J.verYo = false; $('#tactil').classList.add('fuera'); const x0 = j.p.x, z0 = j.p.z, c = J.cam.position, G = luz.uG.value.map(v => v.clone()), q = J.persona(quien, { p: [.20, 0, -8.55], ry: 0, op: { torso: 14, sinParpadeo: true, velCabeza: 60, velCara: 40, maxCuello: 80, poloT: [1, -.5, -.6], dirT: [[-.25, 1, .15], [.25, 1, .15]] }, cara: { jaw: 1.1, wide: 1 } }); q.choque = 0; q.sigueTe = true; q.suave = 50; q.op.sube = c.y - .05 - q.altOjos; q.g.visible = true; q.ya();
  J.luces(2, 0, 0, 0); J.luces(1, .10, .34, 0); J.son.tocar('apagon', { p: V(0, 2.1, -11), vol: .6 }); J.bloqMirada = { p: V(.26, 1.36, -7.9), k: 7 }; for (let e = 0; e < .75; e += J.dt) { const k = suave(clamp(e / .4)); D(.31); q.op.tapa = [V(.17, 1.40, -8.06 + .12 * k), V(.33, 1.22, -8.06 + .12 * k)]; yield; }
  J.bloqMirada = { q, k: 26 }; J.foco = { p: V(.30, 1.30, -7.52), k: .95, c: 0xb9d3dd }; J.luces(1, .02, .02, 0); J.zoom = .80; q.tiembla = 3; J.susto(null, { golpe: 1, son: 'tiron' }); J.son.tocar('chillido', { vol: 1.1, bus: J.son.sus }); J.son.tocar('golpazo', { vol: .7, bus: J.son.sus });
  for (let e = 0; e < 1.15; e += J.dt) { const k = clamp(e / .13), w = Math.sin(e * 38) * .012 * k; D(.31 + .30 * k + w); j.p.x = x0 + (.16 - x0) * k; j.p.z = z0 + (-7.40 - z0) * k; q.g.position.set(.16 + w, 0, -8.55 + .50 * k + .13 * clamp((e - .15) / .8)); q.op.tapa = [V(.36, 1.42, -7.92), V(.16 - .23 * k + w, 1.34, -7.92)]; J.trauma = Math.max(J.trauma, .3); yield; }
  J.son.tocar('portazo', { vol: 1.2, bus: J.son.sus }); for (let e = 0; e < 1; e += J.dt / .10) { D(.61 * (1 - e)); q.g.position.z = -7.92 - .8 * e; q.op.tapa = null; yield; } D(0); J.quita(q); J.foco = null; J.zoom = 0; J.trauma = .6; J.miedo = 1; luz.uG.value[1].copy(G[1]); luz.uG.value[2].copy(G[2]); yield 1.0; J.bloqMirada = null; J.forzarAbiertos = false; J.verYo = true; j.libre = true; $('#tactil').classList.remove('fuera'); yield 1.6; J.silencio = false;
}

// ---------- sustos del revisor que no te puedes saltar por ir deprisa ----------
const suelta = J => { J.cara = J.foco = J.bloqMirada = null; J.zoom = 0; J.forzarAbiertos = J.silencio = false; J.verYo = true; J.jug.libre = true; $('#tactil').classList.remove('fuera'); };
const callado = J => { J.avT = J.subT = 0; for (const s of ['#aviso', '#sub']) $(s).classList.remove('on'); };
// te levantas antes de que se haya ido del todo: vuelve a oscuras y te pregunta si tienes el sueño ligero
export function* vuelvePorTi(J, R, luces) {
  const j = J.jug, tras = d => V(j.p.x + Math.sin(j.yaw) * d, .1, j.p.z + Math.cos(j.yaw) * d), lin = j.linterna; yield 1.1; j.libre = false; J.silencio = true; callado(J); $('#tactil').classList.add('fuera'); R.g.visible = false; j.linterna = false; J.apagon(1); yield .9; for (const [k, d] of [3.4, 2.2, 1.1].entries()) { J.son.tocar('bota' + k, { p: tras(d), vol: 1.5, cerca: 1.1 }); yield .40 - k * .05; } yield .7;
  J.dice('v_ligero', { p: tras(.45).setY(1.6), vol: 1.5 }); yield J.son.dur('v_ligero') + .35; J.subT = 0; $('#sub').classList.remove('on'); yield .35; J.luces(1, .08, .08, .45); yield* J.golpeCara(R, 3); $('#tactil').classList.add('fuera'); J.apagon(1); J.quita(R); yield 1.1; J.luces(1, ...luces); J.son.tocar('neon', { vol: .7 }); j.linterna = lin; suelta(J);
}
// corres hacia la puerta de delante sin mirar atrás, y ya está él al otro lado del cristal
export function* seAdelanta(J, R) {
  const j = J.jug, c = J.cam.position, c2 = J.coche(2), lin = j.linterna; j.libre = false; J.silencio = true; callado(J); $('#tactil').classList.add('fuera'); J.bloqMirada = { p: V(0, 1.55, -7.92), k: 7 }; J.miedo = 0; yield 1.15; J.apagon(1); J.lamp = 0; j.linterna = false; J.coche(0).g.visible = false; c2.g.visible = true; J.luces(2, 0, 0, 0); const x0 = j.p.x, z0 = j.p.z; for (let k = 0; k < 1; k += J.dt / 1.2) { const e = suave(clamp(k)); j.p.x = x0 * (1 - e); j.p.z = z0 + (-7.0 - z0) * e; yield; }
  R.resp?.parar(.05); R.resp = null; R.vel = 0; R.suave = 60; R.op = { ...R.op, torso: 9, cabX: 0, cabZ: 0, sinParpadeo: true, velCabeza: 60, velCara: 40, maxCuello: 80, alza: -6, sube: 0 }; R.op.sube = c.y + .05 - R.altOjos; R.caraMeta = { grin: 1, wide: 1 }; R.sigueTe = true; R.g.position.set(.0, 0, -8.28); R.g.rotation.set(0, 0, 0); R.g.visible = true; R.ya(); cristal.uKF.value = 0; J.bloqMirada = { q: R, k: 30 }; J.zoom = .52; J.foco = { p: V(.16, 1.34, -7.62), k: .8, r: 2.4, c: 0xdfe6df }; J.luces(1, .03, .03, 0); J.susto(2, { golpe: .9 }); yield 1.0;
  R.op.velCabeza = 4; R.op.cabZ = 26; R.caraMeta = { smile: 1, wide: 1 }; yield .75; J.son.tocar('picadora', { p: V(0, 1.4, -7.9), vol: 2, cerca: 1.4 }); yield .35; J.apagon(1); J.foco = null; J.zoom = 0; J.quita(R); yield .9; c2.g.visible = false; J.lamp = 1; j.linterna = lin; suelta(J);
}
// la puerta de atrás revienta: te vuelves, está lejos… se va la luz… y ya no
export function* irrumpe(J, R) {
  const j = J.jug; j.libre = false; J.silencio = true; callado(J); const s = Math.sign(j.p.x) || 1, x0 = j.p.x; R.g.position.x = s * .20; J.bloqMirada = { p: V(s * .2, 1.5, 7.9), k: 8 }; J.zoom = j.p.z < 0 ? .42 : .8; for (let k = 0; k < 1; k += J.dt / .75) { j.p.x = x0 + (s * .34 - x0) * suave(k); yield; } /* a un lado: si no, la barra del centro le tapa */ J.foco = { p: V(s * .2, 1.75, 8.75), k: 1.6, r: 3, c: 0xffd9c4 }; J.co(J.puerta(1, 1, 1, .28, 'portazo')); J.trauma = .4; J.son.tocar('golpazo', { p: V(0, 1.2, 7.8), vol: 1.3, cerca: 2, bus: J.son.sus }); yield .95;
  J.foco = null; J.apagon(1); J.luces(0, 0, 0, 0); const D = 3.3, z1 = Math.min(9.6, j.p.z + D), z0 = R.g.position.z; for (let k = 0; k < 4; k++) { J.son.tocar('bota' + k, { p: V(0, .1, z0 + (z1 - z0) * k / 3), vol: 1.4, vel: 1.15, cerca: 1.6 }); yield .17; }
  R.g.position.set(s * .30, 0, z1); R.g.rotation.y = PI; R.op.cabZ = 22; R.op.velCabeza = 60; R.op.torso = 10; R.caraMeta = { grin: 1, wide: 1, jaw: .5 }; R.ya(); J.bloqMirada = { q: R, k: 26 }; J.zoom = .34; const f = z => ({ p: V(s * .12, 1.28, z - .70), k: 1.0, r: 2.6, c: 0xffe3d4 }); J.foco = f(z1); J.luces(0, 0, 0, .7); J.luces(1, 0, .15, .6); J.susto(null, { golpe: .5, son: 'golpazo' }); yield .75;
  // y se te echa encima
  const op = { ...R.op, cabZ: 0, torso: 6 }; J.foco = null; J.bloqMirada = null; J.zoom = .8; J.susto(1, { golpe: 1 }); encara(J, R, { a: Math.max(.8, z1 - j.p.z - .3), b: .36, dur: .34, luz: .75 }, { grin: .9, wide: 1, jaw: 1 }); R.suave = 40; R.op.agarra = V(j.p.x, 1.25, j.p.z); R.vel = 5; for (let k = 0; k < .80; k += J.dt) { R.tiembla = 3; J.trauma = Math.max(J.trauma, .45); if (k > .34) R.vel = 0; yield; }
  J.cara = null; R.tiembla = 0; R.op = op; J.forzarAbiertos = false; J.luces(1, 0, 0, 0); J.luces(0, 0, 0, 0); R.g.visible = false; J.zoom = 0; j.pitch = 0; j.yaw = 0; J.bloqMirada = { p: V(0, 1.45, -9), k: 30 }; yield .40; R.sigueTe = true; R.balanceo = 1; R.suave = 8; R.vel = 0; R.caraMeta = { grin: 1, wide: 1 }; R.g.position.set(0, 0, z1); R.g.visible = true; R.ya(); J.luces(0, 0, 0, .7); J.luces(1, 0, .15, .6); J.son.tocar('neon', { vol: .6 }); J.silencio = false; yield .12; J.bloqMirada = null; j.libre = true;
}
