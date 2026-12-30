// Imagen: reflejos en los cristales, render principal, resplandor y acabado de cine.
import * as T from './lib/three.module.min.js';
import { cristal } from './mundo.js';
const QUAD = new T.BufferGeometry(); QUAD.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); QUAD.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const pase = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v;' + fs, depthTest: false, depthWrite: false, toneMapped: false });
export class Cine {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false;
    this.cal = 1; this.esc = 1; this.oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.os = new T.Scene(); this.q = new T.Mesh(QUAD, null); this.q.frustumCulled = false; this.os.add(this.q);
    this.vc = new T.PerspectiveCamera(); this.vc.layers.enable(1); this.vc.matrixAutoUpdate = false; this.f = 0;
    const hf = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.rt = new T.WebGLRenderTarget(4, 4, { ...hf, samples: 4 }); this.esp = [0, 1, 2].map(() => new T.WebGLRenderTarget(4, 4, { ...hf })); this.b = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false }));
    cristal.uR0.value = this.esp[0].texture; cristal.uR1.value = this.esp[1].texture; cristal.uR2.value = this.esp[2].texture;
    this.mBri = pase('uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2)c+=min(texture2D(t,v+vec2(i,j)*p).rgb,vec3(12.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.55,1.6,l),1.); }', { t: { value: null }, p: { value: new T.Vector2() } });
    this.mBlu = pase('uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,v).rgb*.227; float w[4]; w[0]=.1946;w[1]=.1216;w[2]=.054;w[3]=.0162; for(int i=0;i<4;i++){ vec2 o=p*(float(i)*1.5+1.4); c+=(texture2D(t,v+o).rgb+texture2D(t,v-o).rgb)*w[i]; } gl_FragColor=vec4(c,1.); }', { t: { value: null }, p: { value: new T.Vector2() } });
    this.u = { t: { value: null }, b1: { value: null }, b2: { value: null }, uT: { value: 0 }, uPar: { value: 0 }, uExp: { value: 1 }, uGrano: { value: .055 }, uSat: { value: 1 }, uRojo: { value: 0 }, uSue: { value: 0 }, uFl: { value: 0 }, uAb: { value: .0016 }, uAsp: { value: 1 }, uVin: { value: 1 } };
    this.mFin = pase(`uniform sampler2D t,b1,b2; uniform float uT,uPar,uExp,uGrano,uSat,uRojo,uSue,uFl,uAb,uAsp,uVin;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      vec3 aces(vec3 x){ x*=.72; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 d=v-.5; float r2=dot(d,d); vec2 o=d*r2*uAb*(6.+uSue*50.);
        vec3 c=vec3(texture2D(t,v-o).r,texture2D(t,v).g,texture2D(t,v+o).b); vec3 b=texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75; c=mix(c,b*1.6+c*.25,clamp(uSue*(.25+r2*2.),0.,.85)); c+=b*.16; c*=uExp;
        c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=mix(c,c*vec3(.92,1.0,.96)+vec3(.0,.0006,.0010),.6);
        c*=mix(1.,smoothstep(.95,.18,r2*1.55),uVin); c=mix(c,vec3(l*1.1,l*.05,.0),uRojo*(.35+r2)); c+=uFl;
        c=pow(c,vec3(1./2.2)); float g=h(v*vec2(913.,771.)+fract(uT)*vec2(17.,31.))-.5; c+=g*uGrano*(.30+1.1*sqrt(l)*(1.-l*.7));
        // párpados
        if(uPar>.001){ float k=uPar*1.12, e=.52-.10*(1.-4.*d.x*d.x)*(1.-k)*sign(1.); float top=(.5-d.y)/ (e*2.), bot=(.5+d.y)/(e*2.); float a=smoothstep(k-.10,k+.03,top*1.02+.02)*smoothstep(k-.10,k+.03,bot*1.02+.02); if(k>1.1)a=0.; float n=h(floor(v*vec2(uAsp,1.)*170.)/170.+floor(uT*11.)*.013); vec2 q=d*vec2(uAsp,1.); float glow=exp(-dot(q,q)*5.)*.035; c=mix(vec3(.020,.004,.003)*n*.55+vec3(glow,glow*.18,glow*.10)*(.7+.3*sin(uT*1.7)),c,a); }
        gl_FragColor=vec4(c,1.); }`, this.u);
  }
  tam(w, h, dpr = 1) { this.w = w; this.h = h; this.dpr = dpr; const k = Math.min(dpr, [1, 1.25, 1.6][this.cal]) * this.esc; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * Math.min(dpr, 2)), Math.round(h * Math.min(dpr, 2)), false); const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); this.rt.samples = [2, 4, 4][this.cal]; this.rt.setSize(W, H); const e = [.42, .6, .8][this.cal]; for (const t of this.esp) t.setSize(Math.round(W * e), Math.round(H * e)); this.b[0].setSize(W >> 2, H >> 2); this.b[1].setSize(W >> 2, H >> 2); this.b[2].setSize(W >> 4 || 1, H >> 4 || 1); this.b[3].setSize(W >> 4 || 1, H >> 4 || 1); this.u.uAsp.value = w / h; }
  espejo(i, esc, cam, n, d) { // plano n·x + d = 0, n hacia el interior
    const v = this.vc, P = new T.Vector3().setFromMatrixPosition(cam.matrixWorld); if (P.dot(n) + d <= .01) return false;
    // reflexión de la matriz de cámara; se niega el eje x para conservar el giro de las caras
    const R = new T.Matrix4().set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, -2 * n.x * d, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, -2 * n.y * d, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, -2 * n.z * d, 0, 0, 0, 1);
    v.matrixWorld.multiplyMatrices(R, cam.matrixWorld).multiply(new T.Matrix4().makeScale(-1, 1, 1)); v.matrix.copy(v.matrixWorld); v.matrixWorldInverse.copy(v.matrixWorld).invert(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1;
    const M = cristal.uM.value[i]; M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // plano cercano oblicuo para recortar lo que queda detrás del cristal
    const pl = new T.Plane(n.clone(), d).applyMatrix4(v.matrixWorldInverse), c = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements; const q = new T.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - .003; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    this.r.setRenderTarget(this.esp[i]); this.r.clear(); this.r.render(esc, v); return true;
  }
  full(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.os, this.oc); }
  pinta(esc, cam, o, dt) {
    const r = this.r; this.f++; r.info.reset(); this.u.uT.value += dt; cam.updateMatrixWorld();
    if (this.u.uPar.value < .99) {
      const sm = r.shadowMap; o.antes?.(); const X = new T.Vector3(1, 0, 0), dir = cam.getWorldDirection(new T.Vector3());
      if (cristal.uK.value > .01) { const l = dir.x < .55, rr = dir.x > -.55, alt = this.cal < 2 && l && rr; if (l && (!alt || this.f % 2)) this.espejo(0, esc, cam, X, 1.318); if (rr && (!alt || !(this.f % 2))) this.espejo(1, esc, cam, X.clone().negate(), 1.318); }
      if (cristal.uKF.value > .01) { const z = o.zFrente ?? -7.915; this.espejo(2, esc, cam, new T.Vector3(0, 0, 1), -z); }
      o.despues?.(); r.setRenderTarget(this.rt); r.clear(); r.render(esc, cam);
      const b = this.b, p = (m, t, w, h) => { m.uniforms.t.value = t.texture; m.uniforms.p.value.set(w, h); };
      p(this.mBri, this.rt, 1 / this.rt.width, 1 / this.rt.height); this.full(this.mBri, b[0]); p(this.mBlu, b[0], 1 / b[0].width, 0); this.full(this.mBlu, b[1]); p(this.mBlu, b[1], 0, 1 / b[0].height); this.full(this.mBlu, b[0]);
      p(this.mBlu, b[0], 1.2 / b[2].width, 0); this.full(this.mBlu, b[3]); p(this.mBlu, b[3], 0, 1.2 / b[2].height); this.full(this.mBlu, b[2]);
    }
    this.u.t.value = this.rt.texture; this.u.b1.value = this.b[0].texture; this.u.b2.value = this.b[2].texture; this.full(this.mFin, null);
  }
}
