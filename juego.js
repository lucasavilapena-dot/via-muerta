// Vía muerta: motor del juego (jugador, linterna, interacción, corrutinas, interfaz).
import * as T from './lib/three.module.min.js';
import { cargar, Persona, clamp, damp, lerp, tex } from './gente.js';
import { CFG } from './reparto.js';
import { crearMundo, cristal, tunel, cartel, matLiso, matDin, PUERTAS, BANCOS, VENT } from './mundo.js';
import { luz, PASO } from './luz.js';
import { Cine } from './cine.js';
import { Sonido, TEXTO, quien } from './son.js';
import { NIVELES, pasada } from './guion.js';
import { MUERTES } from './sustos.js';

const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const TACTIL = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
const guarda = (k, v) => { try { localStorage.setItem('viamuerta.' + k, JSON.stringify(v)); } catch { } }, lee = (k, d) => { try { return JSON.parse(localStorage.getItem('viamuerta.' + k)) ?? d; } catch { return d; } };
const RED = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const J = {
  T, V, rnd, lerp, clamp, damp, luz, cristal, tunel, PUERTAS, BANCOS, VENT, PASO,
  op: { vol: .9, sens: 1, cal: TACTIL ? 0 : 2, suave: false, destellos: !RED, inv: false, ...lee('op', {}) },
  son: new Sonido(), cos: [], gente: [], inter: [], estado: 'menu', nivel: 0, t: 0, d: {}, billetes: new Set(lee('billetes', [])), finales: lee('finales', []), vistos: lee('vistos', []),
  visto(n) { this.vistos = [...this.vistos.filter(x => x !== n), n]; guarda('vistos', this.vistos); },
  jug: { p: V(.98, 0, 1.2), yaw: 0, pitch: 0, sentado: null, vel: 0, alto: 1.62, corre: false, bob: 0, libre: false, linterna: false, tiene: false, movil: 0, aliento: 1, paso: 0 },
  ojos: 0, quiereOjos: false, trauma: 0, miedo: 0, tren: { v: 0, meta: 0, pos: 0 }, bucles: {}, muriendo: false, tact: TACTIL, zEst: 0,

  // ---------- corrutinas ----------
  co(g, tag = 'nivel') { const c = { g, w: undefined, tag, fin: false }; this.cos.push(c); return c; },
  coN(g) { const c = this.co(g); c.n = this.nivel; return c; }, // se corta sola al pasar al nivel siguiente
  cortar(tag) { for (const c of this.cos) if (!tag || c.tag === tag) c.fin = true; this.cos = this.cos.filter(c => !c.fin); },
  corre(dt) {
    for (const c of [...this.cos]) {
      if (c.fin) continue; let d = dt; for (let k = 0; k < 40; k++) {
        const w = c.w; if (typeof w === 'number') { c.w -= d; if (c.w > 0) break; d = 0; } else if (typeof w === 'function') { if (!w()) break; } else if (w && w.fin === false) break;
        let r; this.actual = c; try { r = c.g.next(); } catch (e) { console.error('guion', e); c.fin = true; break; } if (r.done || c.fin) { c.fin = true; break; } c.w = r.value; if (c.w === undefined || c.w === 0) { c.w = undefined; break; }
      }
    } this.cos = this.cos.filter(c => !c.fin);
  },
  // ---------- gente ----------
  bolsa: new Map(),
  persona(id, { p = [0, 0, 0], ry = 0, pose = 'pie', op = {}, dorm = false, cara = {}, capa = 0, nivel = this.nivelPrep ?? this.nivel } = {}) {
    let q = this.bolsa.get(id)?.pop(); if (!q) q = new Persona(this.pl[id]); q.id = id; q.g.position.set(...p); q.g.rotation.set(0, ry * Math.PI / 180, 0); q.pose = pose; q.op = { ...op }; q.dormido = dorm; q.caraMeta = { ...cara }; q.vel = 0; q.mira = null; q.habla = 0; q.tiembla = 0; q.balanceo = 1; q.mueve = null; q.sigueTe = false; q.tocado = false; q.ido = false; q.riesgo = 0; q.alerta = 0; q.nivel = nivel; q.suave = 8; q.choque = pose === 'pie' ? .27 : 0; q.g.visible = true; q.g.scale.setScalar(1); q.g.rotation.z = 0; q.quieto = false; q.cuerpo.rotation.set(0, 0, 0); q.cab.x = q.cab.y = q.cab.z = 0; q.soloCapa(capa); this.esc.add(q.g); q.ya(); this.gente.push(q); return q;
  },
  quita(...ps) { for (const q of ps.flat()) { if (!q) continue; const i = this.gente.indexOf(q); if (i < 0) continue; q.resp?.parar(.3); q.resp = null; this.gente.splice(i, 1); q.g.removeFromParent(); if (!this.bolsa.has(q.id)) this.bolsa.set(q.id, []); this.bolsa.get(q.id).push(q); } },
  // ---------- luces ----------
  luces(i, f, t, e = 0) { luz.uG.value[i].set(f, t, e, 0); },
  *fundir(i, f, t, e, s) { const g = luz.uG.value[i], a = g.clone(); for (let k = 0; k < 1; k = Math.min(1, k + this.dt / s)) { g.set(lerp(a.x, f, k), lerp(a.y, t, k), lerp(a.z, e, k), 0); yield; } g.set(f, t, e, 0); },
  *parpadeo(i, s, f = 1, t = 1, e = 0, son = true) { const g = luz.uG.value[i]; let q = s; while (q > 0) { const on = Math.random() < .5, d = rnd(.03, .16), k = this.op.destellos ? (on ? rnd(.5, 1.1) : rnd(0, .12)) : rnd(.35, .6); g.set(f * k, t * k * rnd(.6, 1), e, 0); if (son && on && Math.random() < .5) this.son.tocar('neon', { vol: .35, vel: rnd(.8, 1.3), p: V(0, 2.1, this.jug.p.z - 1) }); q -= d; yield d; } g.set(f, t, e, 0); },
  apagon(i = 1) { this.luces(i, 0, 0, 0); this.son.tocar('apagon', { vol: .9 }); },
  // ---------- sustos ----------
  susto(n, { vol = 1, golpe = .9, son } = {}) { const s = this.op.suave; if (n !== null || son) this.son.tocar(son || 'susto' + n, { vol, bus: this.son.sus }); this.trauma = Math.max(this.trauma, golpe * (s || RED ? .35 : 1)); this.golpeFov = s ? .2 : 1; this.miedo = 1; try { navigator.vibrate?.(s ? 60 : [120, 40, 200]); } catch { } },
  // ---------- texto ----------
  sub(t, s = 3, q = '') { const e = $('#sub'); e.replaceChildren(); if (q) { const b = document.createElement('b'); b.textContent = q.replace(/:?$/, ': '); e.append(b); } e.append(t); e.classList.add('on'); this.subT = s; },
  dice(n, o = {}) { const h = this.hVoz = this.son.tocar(n, { bus: this.son.voz, cerca: 1, caida: .9, ...o }), d = this.son.dur(n) / (o.vel || 1); this.sub(TEXTO[n] || '', d + .7, o.quien ?? quien(n)); return d; },
  *habla(q, n, o = {}) { const d = this.dice(n, { p: q.ojos(V()), ...o }); q.habla = .75; this.salta = false; let t = d; while (t > 0) { t -= this.dt; if (this.salta && t < d - .35) { this.salta = false; this.hVoz.parar(.05); break; } q.habla = .35 + .5 * Math.abs(Math.sin(this.t * 7.3) * Math.sin(this.t * 3.1)); yield; } q.habla = 0; },
  aviso(t, s = 4) { const e = $('#aviso'); e.textContent = t; e.classList.add('on'); this.avT = s; },
  mensaje(t, { de = 'Mamá', vib = true, s = 5, sub = true } = {}) { if (!this.chat.some(m => m.t === t && m.n === this.nivel)) this.chat.push({ de, t, n: this.nivel }); this.pintaMovil(); if (vib) this.son.tocar('vibra', { vol: .5 }); this.son.tocar('mensaje', { vol: .35, retraso: .1 }); this.jug.movilT = s; if (sub && t) this.sub(t, s, de + ':'); },
  // ---------- interacción ----------
  pon(o) { o.r ??= 1.5; o.nivel ??= this.nivelPrep ?? this.nivel; this.inter.push(o); return o; },
  saca(o) { const i = this.inter.indexOf(o); if (i >= 0) this.inter.splice(i, 1); },
  // ---------- avance entre coches ----------
  coche(i) { return this.m.vagones[i]; },
  avanzar() { // el vagón siguiente pasa a ser el actual
    const m = this.m, a = m.vagones, g = luz.uG.value, l = g.map(v => v.clone()); const n = [a[1], a[2], a[0]]; m.vagones = n; n.forEach((v, i) => { v.g.position.z = [PASO, 0, -PASO][i]; v.i = i; v.grupo = g[i]; }); g[0].copy(l[1]); g[1].copy(l[2]); g[2].set(0, 0, 0, 0);
    this.jug.p.z += PASO; for (const q of this.gente) q.g.position.z += PASO; for (const o of this.inter) if (o.p?.isVector3) o.p.z += PASO; n[2].g.visible = false; this.limpiaCoche(n[2]); if (this.camZ) this.camZ += PASO; this.cam.position.z += PASO;
  },
  limpiaCoche(v) { for (const o of [...v.extra.children]) { o.removeFromParent(); if (o.userData.propia) o.geometry?.dispose(); } v.abrirTestero(-1, 0); v.abrirTestero(1, 0); v.abrirLado(1, 0); v.abrirLado(-1, 0); for (const k in v.muertos) delete v.muertos[k]; v.rot.rotation.z = 0; v.rot.position.set(0, 0, 0); v.num = 0; v.fuelle.visible = true; },
  *puerta(i, e, a, s = .9, son = 'corredera') { const v = this.coche(i), h = v.testero[e], z = v.g.position.z + h.position.z, a0 = h.userData.ab; if (son) this.son.tocar(son, { p: V(0, 1.2, z), vol: a ? .8 : 1 }); for (let k = 0; k < 1; k = Math.min(1, k + this.dt / s)) { v.abrirTestero(e, lerp(a0, a, k * k * (3 - 2 * k))); yield; } v.abrirTestero(e, a); },
  // Espera a que el jugador abra y cruce la puerta delantera; deja el nuevo coche como actual y cierra detrás.
  *cruzar({ txt = 'Abrir la puerta', mant = 0, alAbrir, cierra = true, rapido = false, sola = 0 } = {}) {
    let ab = false; const o = this.pon({ p: V(.1, 1.1, -7.75), r: 1.7, txt, mant, fn: () => { ab = true; this.saca(o); } }); o.puerta = true; if (sola) { yield sola; ab = true; this.saca(o); } yield () => ab; alAbrir?.(); this.coche(2).g.visible = true; this.coche(2).abrirTestero(1, 1); this.co(this.puerta(1, -1, 1, sola ? 2.6 : rapido ? .45 : .9)); this.volTunel = 1; yield () => this.jug.p.z < -8.45;
    this.avanzar(); this.nivelPrep = undefined; if (cierra) { yield () => this.jug.p.z < 7.35; yield* this.puerta(1, 1, 0, .35, 'portazo'); this.trauma = Math.max(this.trauma, .25); this.coche(0).g.visible = false; this.volTunel = 0; }
  },
  ir(n, desde = true) { // empieza un nivel desde su punto de control
    this.cortar(); this.limpiar(); this.nivel = n; const N = NIVELES[n]; this.nivelPrep = n; this.d = {}; if (desde) { this.jug.sentado = null; this.jug.p.set(0, 0, 7.1); this.jug.yaw = 0; this.jug.pitch = 0; this.jug.linterna = false; } N.prep?.(this, 1, this.d); this.nivelPrep = undefined; this.co(this.nivelCo(n)); if (n > 0) guarda('nivel', n);
  },
  *nivelCo(n) { const N = NIVELES[n]; yield* N.run(this, this.d); },
  prepara(n) { this.nivelPrep = n; this.ds = {}; NIVELES[n].prep?.(this, 2, this.ds); this.nivelPrep = undefined; },
  sigue(n) { for (const c of this.cos) if (c.n !== undefined && c.n !== n) c.fin = true; for (const c of this.calcos || []) c.removeFromParent(); this.calcos = []; for (const q of [...this.gente]) if (q.nivel !== n) this.quita(q); this.inter = this.inter.filter(o => o.nivel === n); this.nivel = n; this.d = this.ds; guarda('nivel', n); guarda('billetes', [...this.billetes]); this.co(this.nivelCo(n)); },
  limpiar() { this.zoom = 0; 
    this.quita([...this.gente]); this.inter = []; for (const v of this.m.vagones) { this.limpiaCoche(v); v.g.visible = v.i === 1; } for (const k in this.bucles) this.bucles[k].parar(.4); this.bucles = {}; this.son.todo(); this.miedo = 0; this.trauma = 0; this.muriendo = false; this.volTunel = 0; this.m.estacion.visible = false; this.m.cabina.visible = false; this.m.tunel.visible = true; this.esc.background = null; this.quiereOjos = false; this.jug.aliento = 1; this.jug.lento = 1; this.jug.libre = true; this.jug.altura = undefined; Object.assign(this, { extFija: false, silencio: false, llamada: null, sinAsiento: false, enseñaOjos: this.nivel > 0, alUsar: null, mojado: false, fallaLuz: false, luzRota: false, ojosLibres: false, velAbrir: undefined, forzarAbiertos: false, zFrente: undefined, puertaEst: null, cara: null, verYo: true, salta: false }); this.estX.clear(); this.m.estacion.position.z = 0; for (const k in this.m.lampRota) delete this.m.lampRota[k]; this.jug.corre = false; this.bloqMirada = null; this.enEstacion = false;
    luz.uE.value.set(0, 0, 0, 0); luz.uC.value.set(0, 0, 0, 0); luz.uFlip.value = 0; luz.uX.value.set(0, 0, 0, 3); luz.uEz.value = 0; tunel.uEst.value = 1e4; tunel.uLam.value = 1; cristal.uK.value = 1; cristal.uKF.value = 0; cristal.uVahoK.value = 0; this.cine.u.uSat.value = 1; this.cine.u.uRojo.value = 0; this.cine.u.uFl.value = 0; this.cine.u.uSue.value = 0; this.cine.u.uExp.value = 1; $('#negro').style.opacity = 0; this.bajoAgua = this.sinLuz = false; this.foco = null; for (const n of ['agujero', 'agua']) $('#' + n).className = ''; this.luzCara?.color.set(0xdfe6df); for (const c of this.calcos || []) c.removeFromParent(); this.calcos = []; this.lamp = 1; for (const h of this.huellas) h.visible = false; for (const o of this.sueltos.children.slice()) o.removeFromParent();
  },
  bucle(n, vol, o = {}) { let h = this.bucles[n]; if (!h || h.fin) { if (vol <= 0) return; h = this.bucles[n] = this.son.tocar(n, { bucle: true, vol: 0, bus: this.son.amb, ...o }); } h.volumen(vol, .25); return h; },
  *negro(a, s) { const e = $('#negro'), b = +e.style.opacity || 0; for (let k = 0; k < 1; k = Math.min(1, k + this.dt / s)) { e.style.opacity = lerp(b, a, k); yield; } e.style.opacity = a; },
  // ---------- muerte ----------
  muere(q, { son = 1, voz, consejo = '', modo } = {}) {
    if (this.muriendo || this.estado !== 'juego') return; this.muriendo = true; this.cortar(); this.jug.libre = false; this.foco = null; this.sinLuz = false; this.zoom = 0; this.avT = 0; $('#aviso').classList.remove('on'); this.co(this.muerte(q, son, voz, consejo, modo), 'muerte');
  },
  pasada, *co2(g) { yield* g; }, cortar2() { const yo = this.actual; for (const c of this.cos) if (c !== yo) c.fin = true; },
  $negro(a) { $('#negro').style.opacity = a; },
  *muerte(q, son, voz, consejo, modo) {
    if (MUERTES[modo]) { $('#tactil').classList.add('fuera'); yield* MUERTES[modo](this, q); this.cara = null; } else yield* this.golpeCara(q, son, voz);
    $('#negro').style.opacity = 1; this.son.todo(); this.bucles = {}; this.trauma = 0; this.son.tocar('golpe', { vol: .5 }); yield .9; this.muertes = (this.muertes || 0) + 1; $('#fin').textContent = consejo; $('#fin').classList.add('on'); yield 2.6; $('#fin').classList.remove('on'); yield .5; this.forzarAbiertos = false; this.ir(this.nivel); $('#negro').style.opacity = 1; this.co(this.negro(0, 1.2));
  },
  *golpeCara(q, son, voz) {
    const c = this.cam, d = c.getWorldDirection(V()); d.y = 0; d.normalize(); this.forzarAbiertos = true; this.ojos = 0; this.jug.linterna = false; const g = luz.uG.value[1]; if (g.x + g.y + g.z < .4) g.set(.12, .12, .5, 0);
    q.soloCapa(0); q.g.visible = true; q.dormido = false; q.op.agarra = null; q.vel = 0; q.pose = 'pie'; q.balanceo = 0; q.op.velCabeza = 30; q.op.velCara = 26; q.op.sinParpadeo = true; q.caraMeta = { jaw: q.id === 'ahogada' ? 1.15 : 1.0, wide: 1, grin: q.id === 'revisor' ? .9 : .1, anger: q.id === 'revisor' ? 0 : .8 }; q.op.torso = 12; q.op.alza = q.id === 'revisor' ? -9 : 0; q.op.sube = 0; q.op.cabX = q.op.cabY = q.op.cabZ = 0; q.op.maxCuello = 80; q.sigueTe = true; q.mueve = null; this.cara = { q, d: d.clone(), t: 0 }; this.susto(son, { golpe: 1 }); if (voz) this.dice(voz, { vol: 1.2 });
    $('#tactil').classList.add('fuera'); if (!voz) { this.subT = 0; $('#sub').classList.remove('on'); }
    yield 1.05; this.cara = null; if (!this.muriendo) $('#tactil').classList.remove('fuera');
  },
};

// ---------- colisiones ----------
const R = .20;
const ancho = z => { for (const d of PUERTAS) if (Math.abs(z - d) < .47) return 1.06; return Math.abs(z) > 7.6 ? .24 : .62; };
const CAJAS = [];
function chocar(p, q) { // p actual, q deseada
  const est = J.enEstacion;
  if (est && p.x > 1.3) { // andén
    q.x = Math.min(q.x, 5.98); q.z = clamp(q.z, -19.6, 19.6); if (q.x < 1.72) { const a = J.puertaEst?.find(z => Math.abs(q.z - z) < .42); if (a === undefined) q.x = 1.72; else q.z = clamp(q.z, a - .40, a + .40); }
    for (const [x0, x1, z0, z1] of CAJAS) { const cx = clamp(q.x, x0, x1), cz = clamp(q.z, z0, z1), dx = q.x - cx, dz = q.z - cz, d = Math.hypot(dx, dz); if (d < R) { if (d > 1e-4) { q.x = cx + dx / d * R; q.z = cz + dz / d * R; } else q.x = p.x, q.z = p.z; } }
  } else {
    const f = J.coche(1), r = J.coche(1).testero[1], enCab = J.m.cabina.visible;
    if (f.testero[-1].userData.ab < .9) q.z = p.z < -7.9 ? Math.min(q.z, -8.2) : Math.max(q.z, -7.55); if (r.userData.ab < .9) q.z = Math.min(q.z, 7.55); q.z = clamp(q.z, enCab ? -9.05 : -9.2, 8.6);
    const lado = est && J.puertaEst?.some(z => Math.abs(q.z - z) < .42); let w = q.z < -7.97 && enCab ? .95 : ancho(q.z); if (est && lado && q.x > 0) { if (q.x > 1.0) q.z = clamp(q.z, ...J.puertaEst.filter(z => Math.abs(q.z - z) < .5).flatMap(z => [z - .42, z + .42])); w = 9; }
    if (Math.abs(q.x) > w) { if (Math.abs(p.x) > w + .03 && Math.abs(p.z - q.z) > 1e-5) { q.z = p.z; q.x = p.x - Math.sign(p.x) * Math.min(Math.abs(p.x) - w, .035); } else q.x = clamp(q.x, -w, w); }
    for (const z of [-2.5, 2.5]) empuja(q, 0, z, .05);
    if (enCab && q.z < -8.2) empuja(q, .05, -9.1, .30);
  }
  for (const g of J.gente) if (g.choque && g.g.visible && !g.g.layers.isEnabled(1) && g.mallas[0].layers.isEnabled(0)) { const dx = q.x - g.g.position.x, dz = q.z - g.g.position.z, d = Math.hypot(dx, dz); if (d < R + g.choque * .55) { g.tocado = true; empuja(q, g.g.position.x, g.g.position.z, g.choque * .55); } }
}
function empuja(q, x, z, r) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz); if (d < R + r && d > 1e-4) { q.x = x + dx / d * (R + r) + (dx < 0 ? -1 : 1) * .012; q.z = z + dz / d * (R + r); } }

// ---------- entrada ----------
const tecla = {}, mov = { x: 0, y: 0 }; let usa = 0, usaMant = false, bloqueado = false;
function gira(dx, dy) { if (J.estado !== 'juego' || J.bloqMirada) return; const s = .0021 * J.op.sens * (1 - J.ojos * .8), j = J.jug; j.yaw -= dx * s; j.pitch = clamp(j.pitch - dy * s * (J.op.inv ? -1 : 1), -1.25, 1.2); if (j.sentado) { const b = j.sentado.yaw; let a = Math.atan2(Math.sin(j.yaw - b), Math.cos(j.yaw - b)); a = clamp(a, -1.75, 1.75); j.yaw = b + a; } }
function entradas() {
  const cv = $('#c');
  addEventListener('keydown', e => { if (e.repeat) return; tecla[e.code] = true; if (J.estado === 'juego') { if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyE') { usa = 1; usaMant = true; } if (e.code === 'KeyF') J.alternaLuz(); if (e.code === 'Escape' || e.code === 'KeyP') J.pausa(); } else if (J.estado === 'pausa' && (e.code === 'KeyP')) J.reanuda(); });
  addEventListener('keyup', e => { tecla[e.code] = false; if (e.code === 'KeyE') usaMant = false; }); addEventListener('blur', () => { for (const k in tecla) tecla[k] = false; usaMant = false; });
  let arr = false; cv.addEventListener('mousedown', e => { if (J.estado !== 'juego' || TACTIL) return; if (!bloqueado) { arr = true; atrapa(); } else if (e.button === 0) { usa = 1; usaMant = true; } }); addEventListener('mouseup', () => { arr = false; usaMant = false; });
  addEventListener('mousemove', e => { if (bloqueado || arr) gira(e.movementX, e.movementY); });
  document.addEventListener('pointerlockchange', () => { const b = document.pointerLockElement === cv; if (bloqueado && !b && J.estado === 'juego') J.pausa(); bloqueado = b; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && J.estado === 'juego') J.pausa(); });
  // táctil
  const pal = $('#palanca'), bola = $('#palanca i'); let idM = null, idL = null, ox = 0, oy = 0, lx = 0, ly = 0;
  const z = $('#tactil'); z.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); z.setPointerCapture?.(e.pointerId); if (e.clientX < innerWidth * .42 && idM === null) { idM = e.pointerId; ox = e.clientX; oy = e.clientY; pal.style.left = ox + 'px'; pal.style.top = oy + 'px'; pal.classList.add('on'); } else if (idL === null) { idL = e.pointerId; lx = e.clientX; ly = e.clientY; } });
  z.addEventListener('pointermove', e => { if (e.pointerId === idM) { let dx = (e.clientX - ox) / 52, dy = (e.clientY - oy) / 52; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } mov.x = dx; mov.y = dy; bola.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; } else if (e.pointerId === idL) { gira((e.clientX - lx) * 2.6, (e.clientY - ly) * 2.6); lx = e.clientX; ly = e.clientY; } });
  const fin = e => { if (e.pointerId === idM) { idM = null; mov.x = mov.y = 0; pal.classList.remove('on'); bola.style.transform = ''; } if (e.pointerId === idL) idL = null; }; z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin);
  const bt = (s, on, off) => { const b = $(s); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId); on(); }); for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, e => { e.stopPropagation(); off?.(); }); b.addEventListener('contextmenu', e => e.preventDefault()); };
  bt('#bUsar', () => { usa = 1; usaMant = true; }, () => usaMant = false); bt('#bLuz', () => J.alternaLuz()); bt('#bOjos', () => tecla.Space = true, () => tecla.Space = false); $('#bPausa').addEventListener('click', () => J.pausa());
}
function atrapa() { if (TACTIL) return; try { const r = $('#c').requestPointerLock?.(); r?.catch?.(() => { }); } catch { } }
J.alternaLuz = () => { const j = J.jug; if (!j.tiene || J.muriendo || J.luzRota) return; j.linterna = !j.linterna; J.son.tocar('cerrojo', { vol: .16, vel: 2.4 }); };
Object.assign(J, { tecla, mov, usar(v = true) { usa = v ? 1 : 0; usaMant = v; } });

// ---------- móvil ----------
const cvM = document.createElement('canvas'); cvM.width = 384; cvM.height = 768; const cxM = cvM.getContext('2d'); let txM; J.chat = []; J.hora = '01:47';
J.pintaMovil = () => {
  const c = cxM, W = 384, H = 768; c.fillStyle = '#0c1116'; c.fillRect(0, 0, W, H); const f = '"Overpass","Helvetica Neue",Arial,sans-serif'; c.fillStyle = '#e8ecee'; c.font = `700 24px ${f}`; c.textAlign = 'left'; c.fillText(J.hora, 26, 42); c.textAlign = 'right'; c.font = `400 20px ${f}`; c.fillText(J.llamada ? '' : 'Sin cobertura', W - 26, 42);
  if (J.llamada) { c.fillStyle = '#10261c'; c.fillRect(0, 62, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 54px ${f}`; c.fillText('Mamá', W / 2, 250); c.font = `400 28px ${f}`; c.fillText(J.llamada, W / 2, 300); c.fillStyle = '#c33a32'; c.beginPath(); c.arc(W / 2, 600, 54, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `700 24px ${f}`; c.fillText('Colgar', W / 2, 608); }
  else { c.fillStyle = '#17212a'; c.fillRect(0, 62, W, 70); c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `700 32px ${f}`; c.fillText('Mamá', 26, 108); let y = 152; J.chat.slice(-4).forEach((m, k, L) => { c.font = `400 36px ${f}`; const li = []; let l = ''; for (const w of m.t.split(' ')) { if (c.measureText(l + ' ' + w).width > 306) { li.push(l); l = w; } else l = l ? l + ' ' + w : w; } li.push(l); const h = li.length * 43 + 24, w = Math.max(...li.map(s => c.measureText(s).width)) + 36; c.fillStyle = k === L.length - 1 ? '#31566e' : '#1e2830'; c.beginPath(); c.roundRect(16, y, w, h, 16); c.fill(); c.fillStyle = k === L.length - 1 ? '#fff' : '#aeb8be'; li.forEach((s, i) => c.fillText(s, 34, y + 46 + i * 43)); y += h + 12; }); }
  if (txM) txM.needsUpdate = true;
};

// ---------- mundo auxiliar: vaho, huellas, carteles ----------
const cvV = document.createElement('canvas'); cvV.width = 512; cvV.height = 384; const cxV = cvV.getContext('2d'); let txV;
J.vaho = { limpia() { cxV.fillStyle = '#d8d8d8'; cxV.fillRect(0, 0, 512, 384); for (let i = 0; i < 240; i++) { cxV.fillStyle = `rgba(${Math.random() < .5 ? 255 : 150},${200},200,.05)`; cxV.beginPath(); cxV.arc(rnd(512), rnd(384), rnd(8, 46), 0, 7); cxV.fill(); } txV.needsUpdate = true; },
  trazo(x0, y0, x1, y1, w = 15) { cxV.strokeStyle = '#141414'; cxV.lineWidth = w; cxV.lineCap = 'round'; cxV.beginPath(); cxV.moveTo(x0, y0); cxV.lineTo(x1, y1); cxV.stroke(); if (Math.random() < .10) { cxV.lineWidth = 4; cxV.strokeStyle = 'rgba(20,20,20,.7)'; cxV.beginPath(); cxV.moveTo(x1, y1); cxV.lineTo(x1, y1 + rnd(20, 90)); cxV.stroke(); } txV.needsUpdate = true; },
  mano(x, y, r = 1) { cxV.fillStyle = '#141414'; const e = (a, b, w, h, g = 0) => { cxV.beginPath(); cxV.ellipse(x + a * r, y + b * r, w * r, h * r, g, 0, 7); cxV.fill(); }; e(0, 20, 34, 36); for (const [a, b, g] of [[-30, -36, -.25], [-11, -52, -.06], [11, -52, .06], [31, -38, .25]]) e(a, b, 10, 38, g); e(48, 6, 11, 30, .9); txV.needsUpdate = true; } };
const LETRAS = { N: [[0, 1, 0, 0], [0, 0, 1, 1], [1, 1, 1, 0]], O: [[.5, 0, .05, .3], [.05, .3, .05, .7], [.05, .7, .5, 1], [.5, 1, .95, .7], [.95, .7, .95, .3], [.95, .3, .5, 0]], A: [[0, 1, .5, 0], [.5, 0, 1, 1], [.2, .65, .8, .65]], B: [[0, 0, 0, 1], [0, 0, .8, .22], [.8, .22, 0, .48], [0, .48, .9, .75], [.9, .75, 0, 1]], R: [[0, 1, 0, 0], [0, 0, .85, .25], [.85, .25, 0, .52], [.2, .52, .95, 1]], S: [[.95, .1, .1, .22], [.1, .22, .85, .72], [.85, .72, .05, .95]], M: [[0, 1, .08, 0], [.08, 0, .5, .6], [.5, .6, .92, 0], [.92, 0, 1, 1]], I: [[.5, 0, .5, 1]], E: [[.9, 0, 0, 0], [0, 0, 0, 1], [0, 1, .9, 1], [0, .5, .7, .5]], T: [[0, 0, 1, 0], [.5, 0, .5, 1]], U: [[0, 0, .08, .85], [.08, .85, .5, 1], [.5, 1, .92, .85], [.92, .85, 1, 0]], D: [[0, 0, 0, 1], [0, 0, .9, .4], [.9, .4, 0, 1]], G: [[.95, .12, .3, 0], [.3, 0, .05, .6], [.05, .6, .5, 1], [.5, 1, .95, .6], [.95, .6, .5, .6]], C: [[.95, .1, .2, .1], [.2, .1, .05, .7], [.05, .7, .95, .95]], L: [[0, 0, 0, 1], [0, 1, .85, 1]], H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, .5, 1, .5]] };
J.escribeVaho = function* (txt, lin = 1) { const L = txt.split('\n'); for (let r = 0; r < L.length; r++) { const w = 46, x0 = 256 - L[r].length * w / 2; for (let i = 0; i < L[r].length; i++) for (const [a, b, c, d] of LETRAS[L[r][i]] || []) { const X = x0 + i * w, Y = 70 + r * 130, n = 5; for (let k = 0; k < n; k++) { J.vaho.trazo(X + lerp(a, c, k / n) * 32 + rnd(-1, 1), Y + lerp(b, d, k / n) * 88, X + lerp(a, c, (k + 1) / n) * 32, Y + lerp(b, d, (k + 1) / n) * 88); yield .022; } if (Math.random() < .55) J.son.tocar('cruje2', { vol: .10, vel: rnd(3.2, 4.2), p: V(cristal.uPane.value.x, 1.3, cristal.uPane.value.y) }); } } };
J.huellas = []; J.huella = (x, z, ry, s) => { const h = J.huellas[(J.iH = ((J.iH || 0) + 1) % J.huellas.length)]; h.visible = true; h.position.set(x, .007, z); h.rotation.y = ry; h.scale.x = s; h.userData.t = 9; };
// une rectángulos del atlas en una sola malla
J.carteles = (v, lista) => {
  const P = [], N = [], U = [], I = []; const M = new T.Matrix4(), E = new T.Euler(), n = V(); for (const c of lista) { M.makeRotationFromEuler(E.set(c.rx || 0, c.ry || 0, c.rz || 0, 'YXZ')).setPosition(c.x, c.y, c.z); const o = P.length / 3; n.set(0, 0, 1).transformDirection(M); for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { const p = V(a * c.w, b * c.h, 0).applyMatrix4(M); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push((c.a[0] + (a + .5) * c.a[2]) / 2048, 1 - (c.a[1] + (.5 - b) * c.a[3]) / 2048); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new T.Mesh(g, J.matCart); m.userData.propia = true; m.receiveShadow = true; v.add(m); return m;
};
export const AT = { banda: [[0, 480, 1024, 166], [1024, 480, 1024, 166], [0, 650, 1024, 166], [1024, 650, 1024, 166], [0, 820, 1024, 166], [1024, 820, 1024, 166]], normas: [0, 1000, 420, 513], freno: [430, 1000, 420, 513], reflejo: [860, 1000, 420, 513], busca: [0, 1, 2, 3, 4, 5].map(i => [i * 340, 0, 330, 466]), circo: [0, 1520, 368, 516], obras: [378, 1520, 368, 516], leche: [756, 1520, 368, 516], parte: [1134, 1520, 440, 516], cuadro: [1584, 1520, 454, 516], rotulo: [1290, 1000, 758, 99], num: [1, 2, 3, 4, 5, 6, 7, 8].map(i => [1290 + (i - 1) * 92, 1110, 88, 88]), puertas: [1290, 1206, 360, 120], salida: [1660, 1206, 360, 120], billete: [1290, 1336, 360, 180], picado: [1660, 1336, 360, 180] };
J.decora = (i, num, { sem = num, pint = [], fin = ['normas', 'freno', 'reflejo', 'freno'] } = {}) => {
  const v = J.coche(i), L = [], q = Math.PI / 2; v.num = num; let k = sem * 7; for (const s of [-1, 1]) for (const [a, b] of [[-4.34, -.66], [.66, 4.34]]) for (let j = 0; j < 3; j++) { const w = (b - a - .3) / 3; L.push({ a: AT.banda[(k += 5) % 6], x: s * 1.2385, y: 1.8925, z: a + .15 + (j + .5) * w, ry: -s * q, rx: .497, w: w - .10, h: .16 }); }
  let f = 0; for (const e of [-1, 1]) for (const s of [-1, 1]) L.push({ a: AT[fin[f++ % fin.length]], x: s * .93, y: 1.5, z: e * 7.888, ry: e > 0 ? Math.PI : 0, w: .52, h: .635 }); for (const e of [-1, 1]) L.push({ a: AT.num[num - 1], x: 0, y: 2.09, z: e * 7.846, ry: e > 0 ? Math.PI : 0, w: .115, h: .115 });
  for (const s of [-1, 1]) for (const z of PUERTAS) L.push({ a: AT.puertas, x: s * 1.298, y: .80, z: z - .327, ry: -s * q, w: .27, h: .09 }); J.carteles(v.extra, L);
  for (const [t, ...r] of pint) v.extra.add(J.calco(t, ...r)); return v;
};
J.calco = (t, x, y, z, ry, w, h, mat = J.matPint) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv, [a, b, c, d] = PINT[t]; for (let n = 0; n < 4; n++) u.setXY(n, (a + u.getX(n) * c) / 1024, 1 - (b + (1 - u.getY(n)) * d) / 1024); const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry; m.userData.propia = true; m.renderOrder = mat === J.matPint ? 1 : 6; return m; };
const PINT = { cierra: [10, 20, 500, 220], mama: [530, 20, 400, 230], ella: [10, 280, 560, 170], palos: [20, 480, 960, 310], mano1: [70, 790, 160, 220], mano2: [250, 780, 160, 220], manos: [60, 780, 900, 230] };

// ---------- jugador ----------
const camOff = V();
function jugador(dt) {
  const j = J.jug, c = J.cam; let fx = 0, fz = 0; if (j.libre && !J.muriendo && J.estado === 'juego') { fx = (tecla.KeyD || tecla.ArrowRight ? 1 : 0) - (tecla.KeyA || tecla.ArrowLeft ? 1 : 0) + mov.x; fz = (tecla.KeyS || tecla.ArrowDown ? 1 : 0) - (tecla.KeyW || tecla.ArrowUp ? 1 : 0) + mov.y; }
  const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; } const quiere = l > .15; const cor = quiere && (tecla.ShiftLeft || tecla.ShiftRight || (TACTIL && Math.hypot(mov.x, mov.y) > .93)) && j.aliento > .02 && !(fz > .3); j.corre = cor; j.aliento = clamp(j.aliento + (cor ? -dt / 11 : dt / 6)); 
  if (j.sentado && quiere && J.ojos < .3 && !j.sentado.fijo && j.tSent > .7) J.levanta();
  if (j.sentado) { j.tSent = (j.tSent || 0) + dt; j.vel = 0; const s = j.sentado; j.p.x = damp(j.p.x, s.x, 7, dt); j.p.z = damp(j.p.z, s.z, 7, dt); j.alto = damp(j.alto, s.y ?? 1.17, 6, dt); }
  else {
    const v = (cor ? 2.95 : 1.55) * (j.lento ?? 1) * (J.ojos > .5 ? .25 : 1), s = Math.sin(j.yaw), k = Math.cos(j.yaw); const tx = (fx * k + fz * s) * v, tz = (-fx * s + fz * k) * v; j.vx = damp(j.vx || 0, tx, 9, dt); j.vz = damp(j.vz || 0, tz, 9, dt); const q = V(j.p.x + j.vx * dt, 0, j.p.z + j.vz * dt); if (Math.hypot(j.vx, j.vz) > .02 || quiere) chocar(j.p, q); else chocar(j.p, q); const dv = Math.hypot(q.x - j.p.x, q.z - j.p.z); j.vel = damp(j.vel, dv / dt, 12, dt); j.p.x = q.x; j.p.z = q.z; j.alto = damp(j.alto, j.altura ?? 1.62, 7, dt); j.paso += dv; const zan = cor ? 1.05 : .72; if (j.paso > zan) { j.paso = 0; j.pie = (j.pie || 0) + 1; J.son.tocar((J.mojado ? 'mojado' : 'paso') + (j.pie % 4), { vol: cor ? .5 : .26, vel: rnd(.92, 1.1) }); J.ruido = cor ? 1 : .35; } j.bob += dv * (cor ? 5.2 : 7.2);
  }
  // cámara
  const t = J.t, tv = J.tren.v / 12; J.trauma = Math.max(0, J.trauma - dt * .95); const tr = J.trauma * J.trauma, w = j.sentado ? 0 : clamp(j.vel / 1.5) * (RED ? .3 : 1); c.position.set(j.p.x + Math.cos(j.bob * .5) * .012 * w, j.alto + Math.abs(Math.sin(j.bob * .5)) * -.030 * w + Math.sin(t * 17) * .0016 * tv + Math.sin(t * 1.25) * .004, j.p.z);
  let yaw = j.yaw, pit = j.pitch, rol = (Math.sin(t * 1.13) * .008 + Math.sin(t * 2.31 + 1) * .005) * tv; if (J.bloqMirada) { const b = J.bloqMirada, d = V().copy(b.q ? b.q.ojos(V()) : b.p).sub(c.position), y = Math.atan2(-d.x, -d.z), p = Math.atan2(d.y, Math.hypot(d.x, d.z)), k = b.k ?? 6; j.yaw += Math.atan2(Math.sin(y - j.yaw), Math.cos(y - j.yaw)) * (1 - Math.exp(-k * dt)); j.pitch = damp(j.pitch, p, k, dt); yaw = j.yaw; pit = j.pitch; }
  c.rotation.set(pit + (Math.sin(t * 41) + Math.sin(t * 67)) * .022 * tr, yaw + (Math.sin(t * 37 + 2) + Math.sin(t * 59)) * .022 * tr, rol + Math.sin(t * 47) * .04 * tr, 'YXZ'); J.golpeFov = Math.max(0, (J.golpeFov || 0) - dt * 1.7); const fov = J.fovBase * (J.zoom || 1) * (1 - .16 * (J.golpeFov || 0) * (J.golpeFov || 0)) + (cor ? 4 : 0); if (Math.abs(c.fov - fov) > .05) { c.fov = damp(c.fov, fov, J.zoom ? 20 : 14, dt); c.updateProjectionMatrix(); }
  if (J.cara) { const k = J.cara; J.luzCara.distance = 2.2; J.luzCara.color.setHex(k.c ?? 0xdfe6df); k.t += dt; const q = k.q; const d = k.d; const len = clamp(k.t / (k.dur ?? .16)), D = lerp(k.a ?? .62, k.b ?? .28, k.dur ? len * len * (3 - 2 * len) : len) + (k.quieto ? 0 : Math.sin(k.t * 60) * .006); q.g.rotation.y = Math.atan2(-d.x, -d.z); const e = q.ojos(V()); q.g.position.x += c.position.x + d.x * D - e.x; q.g.position.z += c.position.z + d.z * D - e.z; q.op.sube += c.position.y + (q.id === 'revisor' ? .055 : -.02) - e.y; const p = k.ojo ? q.hueso('eye_l') : q.ojos(V()); c.lookAt(p.x, p.y - (k.quieto ? .01 : .045), p.z); if (!k.quieto) c.rotation.z += Math.sin(t * 43) * .09 * (1 - k.t); J.luzCara.position.copy(c.position).add(V(0, -.22, 0)).addScaledVector(d, -.02); J.luzCara.intensity = k.luz ?? .55; q.tiembla = k.quieto ? 0 : 3; } else if (J.foco) { J.luzCara.position.copy(J.foco.p); J.luzCara.distance = J.foco.r ?? 2.2; J.luzCara.color.setHex(J.foco.c ?? 0xdfe6df); J.luzCara.intensity = J.foco.k; } else J.luzCara.intensity = 0;
  c.updateMatrixWorld();
  // cuerpo propio
  const b = J.yo; b.g.visible = J.verYo && !J.cara; const s = Math.sin(j.yaw), k = Math.cos(j.yaw), at = j.sentado ? .10 : .13 + clamp(-j.pitch) * .05; if (j.sentado) { let dy = Math.atan2(Math.sin(j.sentado.yaw + Math.PI - b.g.rotation.y), Math.cos(j.sentado.yaw + Math.PI - b.g.rotation.y)); b.g.rotation.y += dy * (1 - Math.exp(-9 * dt)); b.g.position.set(j.p.x + Math.sign(j.p.x) * .02, 0, j.p.z); b.pose = 'sentado'; b.op.giroTorso = clamp((j.yaw - j.sentado.yaw) * 57.3 * .25, -22, 22); } else { b.g.rotation.y = j.yaw + Math.PI; b.g.position.set(j.p.x + s * at, 0, j.p.z + k * at); b.pose = 'pie'; b.op.giroTorso = 0; } b.vel = j.vel; b.op.cabX = -j.pitch * 45; b.op.cabY = j.sentado ? clamp((j.yaw - j.sentado.yaw) * 57.3 * .7, -70, 70) : 0; b.op.velCabeza = 18; b.caraMeta.blink = J.ojos > .5 ? 1 : 0; 
  // móvil en la mano
  j.movilT = Math.max(0, (j.movilT || 0) - dt); const lee = j.movilT > 0 || J.llamada, arriba = !J.cara && j.tiene && (lee || j.linterna) ? 1 : 0; j.movil = damp(j.movil, arriba * (1 - J.ojos), J.cara ? 40 : 7, dt); j.lee = damp(j.lee || 0, lee ? 1 : 0, 6, dt); const M = J.movil; const L = j.lee, as = Math.min(1, c.aspect / 1.25); M.position.set(lerp(.175, .105, L) * as, lerp(-.34, lerp(-.155, -.045, L), j.movil) + Math.sin(j.bob * .5) * .005 * w, lerp(-.36, -.27, L)); M.rotation.set(lerp(-.55, -.10, L) - (1 - j.movil) * .9, lerp(-.30, -.10, L), lerp(.14, .03, L)); M.visible = j.movil > .03; J.pant.color.setScalar(lerp(.10, .85, L)); J.luzMov.intensity = j.movil * lerp(.02, .10, L);
  if (M.visible) { M.updateWorldMatrix(true, false); b.op.ik_r = M.localToWorld(V(.034, -.118, -.030)); const q = b.cuerpo.getWorldQuaternion(new T.Quaternion()).invert(), h = V(-.18, 1, .02).applyQuaternion(M.getWorldQuaternion(new T.Quaternion())).applyQuaternion(q); b.op.dir_r = [h.x, h.y, h.z]; b.op.polo_r = [.55, -1, .1]; } else b.op.ik_r = null;
  // linterna
  const Z = J.lint, on = j.linterna && j.tiene && J.ojos < .9 && !lee && !J.sinLuz ? 1 : 0; J.lintK = damp(J.lintK || 0, on, 22, dt); Z.intensity = 7 * J.lintK * (J.fallaLuz ? (Math.random() < .5 ? .15 : 1) : 1) * (1 + Math.sin(t * 13) * .015); Z.visible = Z.intensity > .02 || !J.compilado; const dir = c.getWorldDirection(V()); J.dirL = (J.dirL || dir.clone()).lerp(dir, 1 - Math.exp(-13 * dt)).normalize(); Z.position.copy(c.localToWorld(V(.14, -.13, -.08))); Z.target.position.copy(Z.position).addScaledVector(J.dirL, 5); Z.target.updateMatrixWorld();
  J.son.oyente(c.position, dir);
}
J.sienta = (x, z, o = {}) => { const j = J.jug; j.sentado = { x, z, yaw: x > 0 ? Math.PI / 2 : -Math.PI / 2, ...o }; j.tSent = 0; J.son.tocar('papel', { vol: .18, vel: .6 }); };
J.levanta = () => { const j = J.jug; if (!j.sentado) return; const s = j.sentado; j.sentado = null; if (s.salida) j.p.set(...s.salida); else j.p.x = Math.sign(s.x) * .58; };
J.asientoLibre = (x, z) => { for (const [s, a, b] of BANCOS) if (Math.sign(x) === s && z > a + .15 && z < b - .15 && !J.gente.some(g => g.pose === 'sentado' && g.g.visible && Math.sign(g.g.position.x) === s && Math.abs(g.g.position.z - z) < .52 && g.mallas[0].layers.isEnabled(0))) return true; return false; };

// ---------- interacción ----------
let foco = null, prog = 0;
function interactua(dt) {
  const c = J.cam, dir = c.getWorldDirection(V()), el = $('#mira'); let mejor = null, mp = -1e9; if (J.jug.libre && !J.muriendo && J.ojos < .3) for (const o of J.inter) { if (o.cond && !o.cond()) continue; const p = typeof o.p === 'function' ? o.p() : o.p, d = p.clone().sub(c.position), L = d.length(); if (L > o.r) continue; const k = d.dot(dir) / L; if (k < (o.k ?? .80)) continue; const s = k * 3 - L * .4 + (o.pri || 0); if (s > mp) { mp = s; mejor = o; } }
  if (!mejor && J.jug.libre && !J.muriendo && !J.jug.sentado && J.ojos < .3 && !J.sinAsiento) { // sentarse en cualquier hueco libre
    if (J.enEstacion && J.jug.p.x > 1.5) { for (const z of J.m.infoEst.bancos) { const d = V(5.85, .5, clamp(J.jug.p.z, z - .75, z + .75)).sub(c.position); if (d.length() < 1.75 && d.clone().normalize().dot(dir) > .55) { const zz = clamp(J.jug.p.z, z - .7, z + .7); mejor = { txt: 'Sentarse', fn: () => J.sienta(5.88, zz, { yaw: Math.PI / 2, y: 1.19, salida: [5.35, 0, zz] }) }; } } }
    else if (Math.abs(dir.x) > .55 || dir.y < -.45) { const s = Math.sign(dir.x) || 1, z = J.jug.p.z + dir.z * .5; if (J.asientoLibre(s, z) && Math.abs(J.jug.p.x) < .7) mejor = { txt: 'Sentarse', fn: () => J.sienta(s * .99, z) }; }
  }
  if (!mejor && J.jug.sentado && !J.muriendo && !J.jug.sentado.fijo && J.ojos < .3 && J.jug.tSent > .5) mejor = { txt: 'Levantarse', fn: () => J.levanta(), flojo: true };
  if (!mejor && J.alUsar && !J.muriendo && J.ojos < .3) mejor = { txt: 'Saltar la frase', fn: () => J.alUsar?.(), flojo: true };
  foco = mejor; el.classList.toggle('on', !!mejor && !mejor?.flojo); el.hidden = !J.jug.libre || J.ojos > .5; if (mejor) { $('#que').textContent = mejor.txt; $('#accion').classList.toggle('flojo', !!mejor.flojo); } $('#que').classList.toggle('on', !!mejor); $('#tec').hidden = !mejor || TACTIL; $('#tec').textContent = mejor?.mant ? 'Mantén E' : 'E'; if (TACTIL) $('#bUsar').classList.toggle('on', !!mejor);
  prog = 0; for (const o of [...J.inter]) if (o.mant && (o === mejor || o.prog > 0)) { const h = o === mejor && usaMant; o.prog = clamp((o.prog || 0) + (h ? dt / o.mant : o.guarda ? 0 : -dt / o.mant * 1.6)); if (o === mejor) prog = o.prog; o.durante?.(o.prog, h, dt); if (o.prog >= 1) { o.prog = 0; usaMant = false; o.fn(); } }
  if (mejor?.mant) { /* ya atendido */ } else if (usa && mejor) mejor.fn(); else if (usa && !mejor) J.alUsar?.(); usa = 0; $('#anillo').style.setProperty('--p', prog); $('#anillo').classList.toggle('on', prog > .01);
}
// ---------- simulación ----------
J.paso = dt => {
  J.dt = dt; J.t += dt; luz.uT.value = J.t; J.corre(dt);
  const tr = J.tren; tr.v = damp(tr.v, tr.meta, tr.k ?? .7, dt); tr.pos += tr.v * dt; tunel.uPos.value = tr.pos; tunel.uVel.value = tr.v; luz.uVaiven.value = clamp((tr.meta - tr.v) * -.03, -.5, .5) + Math.sin(J.t * 1.4) * .03 * clamp(tr.v / 10);
  { const P = 22, z = ((tr.pos + P / 2) % P + P) % P - P / 2, X = luz.uX.value; if (!J.extFija) { X.x = tr.v > .5 ? .34 * J.lamp : 0; X.y = 0; X.z = z; X.w = 1.7 + tr.v * .07; } }
  // ojos
  const cie = J.estado === 'juego' && !J.forzarAbiertos && (J.quiereOjos || (tecla.Space && (J.jug.libre || J.ojosLibres))); J.ojos = clamp(J.ojos + (cie ? dt * 5.5 : -dt * (J.velAbrir ?? 4.2))); J.cerrados = J.ojos > .93; J.cine.u.uPar.value = J.ojos; J.son.apagar(J.bajoAgua ? 260 : J.ojos > .5 ? 520 : 20000, .15);
  jugador(dt); if (J.estado === 'juego') interactua(dt); J.ruido = Math.max(0, (J.ruido || 0) - dt * 1.5);
  for (const g of J.gente) if (g.g.visible && !g.quieto) { g.mueve?.(dt); if (g.sigueTe) g.mirarA(J.cam.position); else if (g.sigueTe === false && !g.miraFija) g.mira = null; g.actualizar(dt); } J.yo.actualizar(dt);
  for (const h of J.huellas) if (h.visible) { h.userData.t -= dt; h.material.opacity = clamp(h.userData.t / 4) * .85; if (h.userData.t < 0) h.visible = false; }
  // ambiente sonoro y miedo
  if (J.son.sus) J.son.sus.gain.value = J.op.suave ? .36 : 1; const g = luz.uG.value[1], en = J.estado === 'juego' || J.estado === 'titulo'; if (en && !J.muriendo) { const v = J.silencio ? 0 : tr.v / 12; J.bucle('tren', clamp(v) * .85)?.velo(.75 + v * .25, .3); J.bucle('tunel', clamp(v) * (.10 + .8 * (J.volTunel || 0))); J.bucle('parado', J.silencio ? 0 : (1 - clamp(v * 2)) * .4); J.bucle('zumbido', clamp((g.x + g.y) * .5) * .07); }
  J.miedo = Math.max(0, J.miedo - dt * .06); J.lat = (J.lat ?? 1) - dt; if (J.miedo > .25 && J.lat < 0 && en) { J.son.tocar('corazon', { vol: J.miedo * .75, bus: J.son.sus }); J.lat = lerp(1.05, .48, J.miedo); J.pulso = 1; } J.pulso = Math.max(0, (J.pulso || 0) - dt * 2.5); J.cine.u.uVin.value = 1 + J.miedo * .25 + J.pulso * J.miedo * .3; J.cine.u.uAb.value = .0016 + J.trauma * .006;
  if (J.subT > 0) { J.subT -= dt; if (J.subT <= 0) $('#sub').classList.remove('on'); } if (J.avT > 0) { J.avT -= dt; if (J.avT <= 0) $('#aviso').classList.remove('on'); } $('#hOjos').classList.toggle('on', J.estado === 'juego' && !!J.jug.sentado && J.enseñaOjos && !J.muriendo && J.ojos < .5);
  J.m.actualizar();
};
// ---------- bucle y calidad ----------
let ult = 0, lentos = 0, med = 16; function bucle(ts) { requestAnimationFrame(bucle); const dt = Math.min(.05, (ts - ult) / 1000 || .016); med = lerp(med, ts - ult, .05); ult = ts; if (J.auto === false) return; if (J.estado === 'juego' || J.estado === 'titulo' || J.estado === 'final') { J.paso(dt); J.dibuja(dt); if (med > 27 && J.cine.esc > .5) { if (++lentos > 50) { J.cine.esc = Math.max(.5, J.cine.esc - .12); lentos = 0; med = 18; tam(); } } else if (med < 17.5 && J.cine.esc < 1) { if (--lentos < -600) { J.cine.esc = Math.min(1, J.cine.esc + .1); lentos = 0; tam(); } } } }
const cabeza = s => { const h = J.yo.h[J.yo.idx.neck_01]; h.scale.setScalar(s); J.yo.g.updateMatrixWorld(true); };
J.dibuja = dt => J.cine.pinta(J.esc, J.cam, { antes: () => cabeza(1), despues: () => cabeza(.001), zFrente: J.zFrente }, dt);
function tam() { J.cam.aspect = innerWidth / innerHeight; J.fovBase = innerWidth < innerHeight ? 78 : 64; J.cam.fov = J.fovBase; J.cam.updateProjectionMatrix(); J.cine.cal = J.op.cal; J.cine.tam(innerWidth, innerHeight, devicePixelRatio || 1); J.lint?.shadow && (J.lint.shadow.mapSize.width !== [512, 1024, 1536][J.op.cal]) && (J.lint.shadow.mapSize.setScalar([512, 1024, 1536][J.op.cal]), J.lint.shadow.map?.dispose(), J.lint.shadow.map = null); }

// ---------- arranque ----------
async function preparar(prog) {
  let hecho = 0; const total = 3 + Object.keys(CFG).length + 1; const mas = () => prog(++hecho / total); J.esc = new T.Scene(); J.cam = new T.PerspectiveCamera(64, 1, .045, 120); J.cam.layers.enable(2); J.esc.add(J.cam); J.cine = new Cine($('#c')); tam(); J.sueltos = new T.Group(); J.estX = new T.Group(); J.esc.add(J.sueltos);
  J.m = await crearMundo(J.esc, mas); J.m.estacion.add(J.estX); J.pl = {}; for (const lote of [['revisor', 'ahogada', 'remedios'], ['ejecutivo', 'estudiante', 'obrero'], ['anciano', 'tu', 'blanco']]) await Promise.all(lote.map(async id => { J.pl[id] = await cargar(CFG[id].malla || id, CFG[id], id); mas(); })); for (const id in CFG) if (!J.pl[id]) { J.pl[id] = await cargar(CFG[id].malla || id, CFG[id], id); mas(); }
  J.matCart = matLiso({ map: tex('carteles'), roughness: .42, polygonOffset: true, polygonOffsetFactor: -1 }); J.matPint = matLiso({ map: tex('pintadas'), roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  txV = new T.CanvasTexture(cvV); cristal.uVaho.value = txV; J.vaho.limpia();
  { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.filter = 'blur(2px)'; const e = (a, b, w, h, g = 0) => { x.beginPath(); x.ellipse(a, b, w, h, g, 0, 7); x.fill(); }; e(30, 98, 13, 17); e(36, 74, 9, 20); e(32, 44, 17, 20); e(20, 16, 6, 8); e(32, 14, 4, 6); e(41, 17, 4, 5); e(48, 22, 3.5, 5); e(54, 29, 3, 4); const t = new T.CanvasTexture(c); const g = new T.PlaneGeometry(.12, .26).rotateX(-Math.PI / 2); for (let i = 0; i < 26; i++) { const m = new T.Mesh(g, matLiso({ color: 0x0a0c0d, roughness: .05, metalness: .3, alphaMap: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; m.renderOrder = 1; J.huellas.push(m); J.esc.add(m); } }
  for (const v of J.m.vagones) v.g.traverse(o => { if (o.material === J.m.matCristal) o.layers.set(2); }); J.m.cabina.traverse(o => { if (o.material === J.m.matCristal) o.layers.set(2); }); J.m.tunel.traverse(o => o.layers.set(2));
  // reflejos especulares: cubo del propio vagón iluminado
  await new Promise(r => { const t0 = performance.now(), f = () => { const im = [tex('vagon_a', false), tex('vagon_b', false), tex('carteles')]; if (im.every(t => t.image?.complete) || performance.now() - t0 > 15000) setTimeout(r, 250); else setTimeout(f, 60); }; f(); });
  luz.uG.value[1].set(1, 1, 0, 0); J.coche(0).g.visible = J.coche(2).g.visible = false; J.m.actualizar(); const cc = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }), q = new T.CubeCamera(.1, 40, cc); q.position.set(0, 1.35, .6); J.esc.add(q); q.update(J.cine.r, J.esc); J.esc.environment = new T.PMREMGenerator(J.cine.r).fromCubemap(cc.texture).texture; q.removeFromParent();
  // jugador, móvil y luces propias
  J.yo = new Persona(await cargar('tu', CFG.tu, 'yo')); J.yo.g.traverse(o => o.layers.set(0)); J.yo.capa(1); for (const m of J.yo.mallas) { m.castShadow = false; if (['pelo', 'cejas', 'pest', 'ojos', 'dientes'].includes(m.tipo)) m.layers.set(1); const M = m.material, o = M.onBeforeCompile, k = M.customProgramCacheKey(); M.onBeforeCompile = (s, r) => { o.call(M, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', T.ShaderChunk.lights_pars_begin.replace('spotLight.color * spotAttenuation', 'spotLight.color * spotAttenuation * .015')); }; M.customProgramCacheKey = () => k + 'yo'; } J.yo.som.visible = true; J.yo.op.sinParpadeo = false; J.yo.op.giroM_r = 0; J.verYo = true; J.esc.add(J.yo.g);
  const M = J.movil = new T.Group(), car = matLiso({ color: 0x0b0c0e, roughness: .25, metalness: .4 }), cuerpo = new T.Mesh(new T.BoxGeometry(.074, .152, .008), car); txM = new T.CanvasTexture(cvM); txM.colorSpace = T.SRGBColorSpace; J.pant = new T.MeshBasicMaterial({ map: txM, toneMapped: false }); const pa = new T.Mesh(new T.PlaneGeometry(.068, .136), J.pant); pa.position.z = .0045; M.add(cuerpo, pa); J.luzMov = new T.PointLight(0xbfd6e6, 0, 1.3, 2); J.luzMov.position.set(0, .02, .16); M.add(J.luzMov); J.cam.add(M); J.pintaMovil();
  J.lint = new T.SpotLight(0xe6eeff, 0, 18, .54, .65, 1.15); J.lint.castShadow = true; J.lint.shadow.mapSize.set(1024, 1024); J.lint.shadow.camera.near = .12; J.lint.shadow.camera.far = 14; J.lint.shadow.bias = -.0022; J.lint.shadow.normalBias = .012; J.esc.add(J.lint, J.lint.target); J.luzCara = new T.PointLight(0xdfe6df, 0, 2.2, 1.8); J.esc.add(J.luzCara);
  // compilar de antemano todo el reparto para que ningún susto llegue con tirón
  const ps = Object.keys(CFG).map((id, i) => { const p = new Persona(J.pl[id]); p.id = id; p.g.position.set((i % 5 - 2) * .4, 0, -2 - (i % 4)); J.esc.add(p.g); p.ya(); return p; }); J.m.estacion.visible = J.m.cabina.visible = true; J.lint.intensity = 1; J.lint.position.set(0, 1.5, 3); J.lint.target.position.set(0, 1, -3); J.cam.position.set(0, 1.5, 4); J.cam.lookAt(0, 1.2, -3); J.cine.pinta(J.esc, J.cam, {}, .016); mas(); await new Promise(r => setTimeout(r, 30)); J.cine.pinta(J.esc, J.cam, {}, .016);
  for (const p of ps) { p.g.removeFromParent(); J.bolsa.set(p.id, [p]); } J.m.estacion.visible = J.m.cabina.visible = false; J.compilado = true;
  const bz = J.m.infoEst.bancos; for (let z = -15; z < 16; z += 5) CAJAS.push([3.43, 3.87, z - .22, z + .22]); for (const z of bz) CAJAS.push([5.68, 6.3, z - 1.0, z + 1.0]); CAJAS.push([4.0, 6.3, 13.25, 13.35], [4.0, 6.3, 16.65, 16.75], [3.92, 4.0, 13.25, 15.38], [3.92, 4.0, 16.32, 16.75], [4.05, 4.62, 13.3, 15.05], [4.6, 5.0, 16.2, 16.7], [5.95, 6.3, 14.4, 15.3], [5.75, 6.2, -7.68, -7.32], [5.75, 6.2, 5.42, 5.78]);
}
J.CAJAS = CAJAS;
const pant = n => { for (const e of document.querySelectorAll('.pant')) e.classList.toggle('on', e.id === n); document.body.dataset.modo = n || 'juego'; };
J.pausa = () => { if (J.estado !== 'juego') return; J.estado = 'pausa'; J.son.c?.suspend?.(); try { document.exitPointerLock?.(); } catch { } pant('pausa'); $('#pausa button').focus({ preventScroll: true }); };
J.reanuda = () => { J.estado = 'juego'; J.son.c?.resume?.(); pant(''); atrapa(); ult = performance.now(); };
J.titulo = () => { J.cortar(); J.estado = 'titulo'; J.limpiar(); J.jug.libre = false; J.jug.tiene = false; J.jug.linterna = false; pant('menu'); const n = lee('nivel', 0); $('#seguir').hidden = !n; J.nivel = -1; J.co(NIVELES.titulo(J), 'nivel'); try { document.exitPointerLock?.(); } catch { } };
J.empieza = async (n, nuevo) => {
  if (J.cargandoSon) return; J.cargandoSon = true; atrapa(); if (!J.son.c) { $('#carga').hidden = false; $('#barra').style.width = '0'; $('#cargaT').textContent = 'Afinando los ruidos'; await J.son.iniciar(p => $('#barra').style.width = p * 100 + '%'); $('#carga').hidden = true; J.son.ajustar(J.op.vol); } J.cargandoSon = false; J.son.c.resume?.();
  if (nuevo) { J.billetes.clear(); guarda('billetes', []); guarda('nivel', 0); J.chat = []; J.muertes = 0; } else J.chat = [{ de: 'Mamá', t: '¿Ya vienes?' }]; J.hora = '01:47'; J.jug.tiene = n > 0; J.pintaMovil(); pant(''); J.estado = 'juego'; J.jug.movil = 0; J.ojos = 0; J.ir(n); ult = performance.now();
};
J.final = function* (id, titulo, texto) { J.fin(id); J.jug.libre = false; yield* J.negro(1, .8); J.miedo = 0; $('#finT').textContent = titulo; $('#finX').textContent = texto; $('#finN').textContent = `Has visto ${J.finales.length} de 3 finales.`; J.estado = 'final'; pant('final'); try { document.exitPointerLock?.(); } catch { } $('#otra').focus({ preventScroll: true }); };
J.pantalla = n => pant(n);
J.fin = id => { if (!J.finales.includes(id)) { J.finales.push(id); guarda('finales', J.finales); } guarda('nivel', 0); };
function menus() {
  $('#otra').onclick = () => J.trasFinal ? J.trasFinal() : J.titulo(); for (const [a, b] of [['#abreCr', 'creditos'], ['#cierraCr', 'menu']]) $(a).onclick = () => pant(b);
  $('#jugar').onclick = () => J.empieza(0, true); $('#seguir').onclick = () => J.empieza(lee('nivel', 0), false); $('#reanudar').onclick = J.reanuda; $('#salir').onclick = () => { J.son.c?.resume?.(); J.son.todo(); J.bucles = {}; J.titulo(); }; $('#repetir').onclick = () => { J.reanuda(); J.ir(J.nivel); };
  let de = 'menu'; for (const b of document.querySelectorAll('.abreOp')) b.onclick = () => { de = b.closest('.pant').id; pant('opciones'); }; $('#volver').onclick = () => { pant(de); };
  const o = J.op, g = () => guarda('op', o); const r = (id, k, f) => { const e = $(id); e.value = o[k]; e.oninput = () => { o[k] = +e.value; f?.(); g(); }; }; r('#oVol', 'vol', () => J.son.ajustar(o.vol)); r('#oSen', 'sens'); r('#oCal', 'cal', tam); const ch = (id, k) => { const e = $(id); e.checked = o[k]; e.onchange = () => { o[k] = e.checked; g(); }; }; ch('#oSua', 'suave'); ch('#oDes', 'destellos'); ch('#oInv', 'inv');
}
(async () => {
  window.viaMuerta = J; document.body.classList.toggle('tactil', TACTIL); menus(); entradas(); addEventListener('resize', () => J.cine && tam());
  try { await preparar(p => $('#barra').style.width = p * 100 + '%'); } catch (e) { console.error(e); $('#cargaT').textContent = 'No se ha podido cargar: ' + (e?.message || e); return; }
  $('#carga').hidden = true; const ini = d => { J.titulo(); if (d?.nivel > 0) $('#seguir').hidden = false; requestAnimationFrame(bucle); J.listo = true; }; const h = window.claude?.hot; h?.snapshot?.(() => ({ nivel: J.nivel })); if (h?.ready) h.ready(ini); else ini(h?.data ?? {});
})();
