// Aspecto de cada personaje: qué malla usa, con qué texturas y qué colores.
const traje = { ojo: 'brown', traje: 'traje', zapato: 'zapato_traje', ceja: 'eyebrow008', cejaColor: 0x3a2c22, piel: 'ejecutivo', pelo: 'ejecutivo' };
const chica = { ojo: 'green', ropa: 'ropa_estudiante', zapato: 'zapato_estudiante', ceja: 'eyebrow002', cejaColor: 0x4a3020, piel: 'estudiante', pelo: 'estudiante' };
const viejo = { ojo: 'grey', ropa: 'ropa_anciano', zapato: 'zapato_anciano', sombrero: 'sombrero', ceja: 'eyebrow009', cejaColor: 0x8a8680, piel: 'anciano', pelo: 'anciano' };
const yo = { ojo: 'brown', ropa: 'ropa_tu', zapato: 'zapato_tu', ceja: 'eyebrow006', cejaColor: 0x2a1c14, piel: 'tu', pelo: 'tu' };
export const CFG = {
  revisor: { piel: 'revisor', ojo: 'muerto', ojoColor: 0xd8d4c4, uniforme: 'uniforme', zapato: 'zapato_traje', ceja: 'eyebrow009', cejaColor: 0x55524c, diente: 0xb9a57c },
  ahogada: { piel: 'ahogada', brillo: .16, ojo: 'muerto', ojoColor: 0xb8c4c6, ceja: 'eyebrow004', cejaColor: 0x111111, peloRug: .22, tela: 0x8d9894, diente: 0x9b968a },
  remedios: { ojo: 'brown', zapato: 'zapato_remedios', ceja: 'eyebrow004', cejaColor: 0x9a928a },
  ejecutivo: traje, estudiante: chica, anciano: viejo, tu: yo,
  obrero: { ojo: 'brown', mono: 'mono', zapato: 'zapato_obrero', ceja: 'eyebrow010', cejaColor: 0x15100d },
  // variantes
  ejecutivo2: { ...traje, malla: 'ejecutivo', trajeColor: 0x7c8cb0, piel: 'anciano', peloColor: 0xffffff, pelo: 'anciano', ojo: 'grey' },
  estudiante2: { ...chica, malla: 'estudiante', ropaColor: 0xb06a62, pelo: 'remedios', peloColor: 0x9a7a4a, ojo: 'brown' },
  anciano2: { ...viejo, malla: 'anciano', ropaColor: 0x9a8f8a, sombreroColor: 0x77706a, piel: 'ejecutivo' },
  tu2: { ...yo, malla: 'tu', ropaColor: 0xb8a98c, peloColor: 0xc9a070, ojo: 'green' },
  blanco: { ropa: 'ropa_anciano', ropaColor: 0x8a8f9a, zapato: 'zapato_anciano', pelo: 'tu', piel: 'blanco', pielColor: 0xb9b2aa },
  blanco2: { malla: 'blanco', ropa: 'ropa_anciano', ropaColor: 0x6f5648, zapato: 'zapato_anciano', pelo: 'anciano', piel: 'blanco', pielColor: 0xb9b2aa },
};
