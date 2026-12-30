// Iluminación compartida. El vagón y la estación llevan la luz horneada en Blender, separada por grupos
// (tubos delanteros, tubos traseros, emergencia, luz que entra por cada lado); aquí se decide cuánto brilla cada grupo.
import * as T from './lib/three.module.min.js';
export const PASO = 16.8; // distancia entre vagones
const v4 = (...a) => new T.Vector4(...a);
export const luz = {
  uG: { value: [v4(0, 0, 0, 0), v4(1, 1, 0, 0), v4(0, 0, 0, 0)] }, // por vagón [anterior, actual, siguiente]: tubos z>0, tubos z<0, emergencia, -
  uX: { value: v4(0, 0, 0, 3) },       // luz exterior izquierda, derecha, centro z y ancho del barrido
  uE: { value: v4(0, 0, 0, 0) },       // estación: lámparas, emergencia, garita
  uC: { value: v4(0, .5, 0, 0) },      // cabina: plafón, instrumentos, luz exterior
  uCF: { value: new T.Color(1.0, 1.02, .86) }, uCE: { value: new T.Color(5.2, .42, .20) }, uCX: { value: new T.Color(1, .72, .42) }, uCK: { value: new T.Color(1, .66, .34) },
  uEz: { value: 0 }, uFlip: { value: 0 }, uT: { value: 0 }, uVaiven: { value: 0 }, uMin: { value: .0012 },
};
export const G_GLSL = `
uniform vec4 uG[3]; uniform vec4 uX,uE,uC; uniform vec3 uCF,uCE,uCX,uCK; uniform float uFlip,uT,uMin,uEz; varying vec3 vW;
vec4 grupo(float z){ float k=clamp(floor((-z+8.4)/16.8)+1.,0.,2.); return k<.5?uG[0]:k<1.5?uG[1]:uG[2]; }
float zloc(float z){ return z+16.8*clamp(floor((-z+8.4)/16.8),-1.,1.); }
float barrido(float z){ float d=(z-uX.z)/uX.w; return exp(-d*d); }
`;
// Luz analítica equivalente para lo que se mueve (personajes, puertas, objetos).
export const DIN_GLSL = `
{ IncidentLight dl; dl.visible=true; vec3 amb=vec3(uMin);
  if(vW.x>1.44&&uE.x+uE.y+uE.z>.001){ // andén
    float ez=vW.z-uEz, zl=clamp(floor((ez+17.)/5.+.5)*5.-17.,-17.,18.); vec3 L=vec3(2.67-vW.x,3.2-vW.y,(zl-ez)*.5); float d=max(.4,length(L)); dl.direction=normalize((viewMatrix*vec4(L/d,0.)).xyz);
    dl.color=uCF*uE.x*7.5/(d*d)*clamp(L.y/d,0.,1.); RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    vec3 Lk=vec3(5.,2.3,15.+uEz)-vW; d=max(.5,length(Lk)); dl.direction=normalize((viewMatrix*vec4(Lk/d,0.)).xyz); dl.color=uCK*uE.z*5./(d*d); RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    amb+=uCF*uE.x*.42+uCE*uE.y*.10; vec3 Le=normalize(vec3(1.,.4,.2)); dl.direction=normalize((viewMatrix*vec4(Le,0.)).xyz); dl.color=uCE*uE.y*.35; RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  } else {
    vec4 g=grupo(vW.z); float zl=zloc(vW.z), alt=uFlip>.5?max(.06,vW.y-.03):max(.06,2.17-vW.y), I=mix(g.y,g.x,smoothstep(-1.6,1.6,zl)); float up=uFlip>.5?-1.:1.;
    for(int i=0;i<2;i++){ vec3 L=vec3((i==0?-.515:.515)-vW.x,alt*up,0.); float d=max(.3,length(L)); dl.direction=normalize((viewMatrix*vec4(L/d,0.)).xyz); dl.color=uCF*I*1.75/d*(alt/d); RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }
    float ze=clamp(floor((zl+7.2)/4.8+.5)*4.8-7.2,-7.2,7.2); vec3 Le=vec3(-vW.x,alt*up,ze-zl); float de=max(.35,length(Le)); dl.direction=normalize((viewMatrix*vec4(Le/de,0.)).xyz); dl.color=uCE*g.z*1.5/(de*de)*(alt/de); RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    float b=barrido(vW.z); vec3 Lx=normalize(vec3(1.,.32,0.)); dl.direction=normalize((viewMatrix*vec4(Lx,0.)).xyz); dl.color=uCX*uX.y*b*1.5; RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    Lx.x=-1.; dl.direction=normalize((viewMatrix*vec4(Lx,0.)).xyz); dl.color=uCX*uX.x*b*1.5; RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    amb+=uCF*I*.50+uCE*g.z*.05+uCX*(uX.x+uX.y)*b*.12+(vW.z<-7.9&&vW.z>-10.5?uCF*uC.x*.6+uCE*uC.y*.25+uCX*uC.z*.3:vec3(0.));
  }
  irradiance+=amb; vNivel=clamp(dot(amb,vec3(.5)),0.,1.); }
`;
// Prepara un material estándar para recibir esa luz. extra(shader) permite añadir más cambios.
export function dinamico(m, clave = '', extra) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, luz);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;
        #endif
        vW=(modelMatrix*q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + G_GLSL)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat vNivel=1.;\n' + DIN_GLSL)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance*=0.; radiance*=vNivel;\n#ifdef USE_CLEARCOAT\n clearcoatRadiance*=vNivel;\n#endif\n');
    extra?.(s);
  };
  m.customProgramCacheKey = () => 'din' + clave; return m;
}
