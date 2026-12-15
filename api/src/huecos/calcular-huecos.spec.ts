import {
  baseDeLaSemana,
  cabeEnUnHueco,
  calcularHuecos,
  clavesDeFranjas,
  DatosCalculo,
  lunesDeLaSemana,
  sumarDias,
} from './calcular-huecos';

// Lunes 14 de diciembre de 2026 a las 0:00: todavía no ha pasado ninguna franja
const LUNES = '2026-12-14';

// Prepara los datos con valores por defecto, cambiando solo lo que indique
// cada test. Con "ocupadas" y "bloqueadas" se crea un grupo de una persona.
type Cambios = Partial<DatosCalculo> & {
  ocupadas?: Set<string>;
  bloqueadas?: Set<string>;
};
function datos({
  ocupadas = new Set(),
  bloqueadas = new Set(),
  ...cambios
}: Cambios = {}): DatosCalculo {
  return {
    ahora: { fecha: LUNES, minuto: 0 },
    personas: [{ ocupadas, bloqueadas }],
    duracionMinima: 30,
    ...cambios,
  };
}

// Una persona con esas franjas de su semana base ocupadas
const persona = (...ocupadas: string[]) => ({
  ocupadas: new Set(ocupadas),
  bloqueadas: new Set<string>(),
});

// Los huecos de una fecha concreta
function huecosDe(fecha: string, d: DatosCalculo) {
  const dias = calcularHuecos(d).flatMap((s) => s.dias);
  return dias.find((dia) => dia.fecha === fecha)!.huecos;
}

const DIA_ENTERO = [{ inicio: 480, fin: 1440 }];

describe('calcularHuecos', () => {
  describe('horario rotativo (semanas base A, B...)', () => {
    // Base A: el lunes a las 10:00 ocupada. Base B: el lunes libre.
    // La A tocó la semana de LUNES, así que la siguiente toca la B.
    const rota = {
      ...persona('1-600'),
      rotacion: { otras: [new Set<string>()], lunesA: LUNES },
    };
    const libreEl = (fecha: string) =>
      huecosDe(fecha, datos({ personas: [rota] })).some(
        (h) => h.inicio <= 600 && h.fin > 600,
      );

    it('alterna las bases semana a semana: A, B, A, B', () => {
      expect(libreEl(LUNES)).toBe(false); // A
      expect(libreEl(sumarDias(LUNES, 7))).toBe(true); // B
      expect(libreEl(sumarDias(LUNES, 14))).toBe(false); // A
      expect(libreEl(sumarDias(LUNES, 21))).toBe(true); // B
    });

    it('sin rotación se usa siempre la misma semana base', () => {
      const fija = datos({ personas: [persona('1-600')] });
      for (const s of [0, 7, 14, 21]) {
        const h = huecosDe(sumarDias(LUNES, s), fija);
        expect(h.some((x) => x.inicio <= 600 && x.fin > 600)).toBe(false);
      }
    });
  });

  describe('cambios de una semana, franja disponible y pausa', () => {
    const SIGUIENTE = sumarDias(LUNES, 7); // el lunes de la semana que viene
    const conDatos = (extra: object) =>
      datos({ personas: [{ ...persona('1-600'), ...extra }] });

    it('un cambio "libre" solo libera esa fecha, no la semana base', () => {
      const d = conDatos({ cambios: new Map([[`${LUNES}-600`, false]]) });
      expect(huecosDe(LUNES, d)).toEqual(DIA_ENTERO);
      expect(huecosDe(SIGUIENTE, d)).toEqual([
        { inicio: 480, fin: 600 },
        { inicio: 630, fin: 1440 },
      ]);
    });

    it('un cambio "ocupada" ocupa esa fecha aunque la semana base esté libre', () => {
      const d = conDatos({ cambios: new Map([[`${LUNES}-1200`, true]]) });
      expect(huecosDe(LUNES, d)).toContainEqual({ inicio: 630, fin: 1200 });
    });

    it('fuera de la franja "Disponible para quedar" nunca está libre', () => {
      const d = datos({
        personas: [{ ...persona(), desde: 1080, hasta: 1320 }],
      });
      expect(huecosDe(LUNES, d)).toEqual([{ inicio: 1080, fin: 1320 }]);
    });

    it('con la disponibilidad en pausa no hay huecos', () => {
      const d = datos({ personas: [{ ...persona(), pausada: true }] });
      expect(huecosDe(LUNES, d)).toEqual([]);
    });
  });

  describe('falta una persona', () => {
    // El lunes, Ana tiene clase de 10:00 a 11:00 y Bea de 10:30 a 11:30
    const ana = persona('1-600', '1-630');
    const bea = persona('1-630', '1-660');
    const dia = (personas: ReturnType<typeof persona>[]) =>
      calcularHuecos(datos({ personas })).flatMap((s) => s.dias)[0];

    it('en un grupo de 3 marca dónde falta solo una persona', () => {
      const lunes = dia([ana, bea, persona()]);
      expect(lunes.huecos).toEqual([
        { inicio: 480, fin: 600 },
        { inicio: 690, fin: 1440 },
      ]);
      // 10:00 falta Ana, 10:30 faltan las dos, 11:00 falta Bea
      expect(lunes.faltaUna).toEqual([
        { inicio: 600, fin: 630 },
        { inicio: 660, fin: 690 },
      ]);
    });

    it('en un grupo de 2 no se marca (se sabría quién es)', () => {
      expect(dia([ana, persona()]).faltaUna).toEqual([]);
    });

    it('cuenta también las quedadas a las que va cada persona', () => {
      const conQuedada = {
        ocupadas: new Set<string>(),
        bloqueadas: new Set([`${LUNES}-1200`]),
      };
      const lunes = dia([conQuedada, persona(), persona()]);
      expect(lunes.faltaUna).toEqual([{ inicio: 1200, fin: 1230 }]);
    });
  });

  describe('las semanas', () => {
    it('devuelve 4 semanas de lunes a domingo', () => {
      const semanas = calcularHuecos(datos());
      expect(semanas).toHaveLength(4);
      expect(semanas.map((s) => s.inicio)).toEqual([
        '2026-12-14',
        '2026-12-21',
        '2026-12-28',
        '2027-01-04', // cambia de año sin problemas
      ]);
      for (const semana of semanas) {
        expect(semana.dias.map((d) => d.diaSemana)).toEqual([
          1, 2, 3, 4, 5, 6, 7,
        ]);
      }
    });

    it('si hoy es domingo, la semana actual empezó el lunes anterior', () => {
      const semanas = calcularHuecos(
        datos({ ahora: { fecha: '2026-12-20', minuto: 0 } }),
      );
      expect(semanas[0].inicio).toBe('2026-12-14');
    });
  });

  describe('las franjas ocupadas', () => {
    it('si nadie tiene nada, todo el día de 8:00 a 24:00 es un hueco', () => {
      expect(huecosDe(LUNES, datos())).toEqual(DIA_ENTERO);
    });

    it('una franja ocupada parte el día en dos huecos', () => {
      // Alguien tiene ocupado el lunes de 10:00 a 10:30
      const d = datos({ ocupadas: new Set(['1-600']) });
      expect(huecosDe(LUNES, d)).toEqual([
        { inicio: 480, fin: 600 },
        { inicio: 630, fin: 1440 },
      ]);
    });

    it('la semana base se repite todas las semanas', () => {
      const d = datos({ ocupadas: new Set(['1-480']) });
      for (const lunes of [
        '2026-12-14',
        '2026-12-21',
        '2026-12-28',
        '2027-01-04',
      ]) {
        expect(huecosDe(lunes, d)).toEqual([{ inicio: 510, fin: 1440 }]);
      }
      // y no afecta a otros días
      expect(huecosDe('2026-12-15', d)).toEqual(DIA_ENTERO);
    });

    it('si una persona ocupa la mañana y otra la tarde, solo queda el mediodía', () => {
      const ocupadas = new Set<string>();
      for (let m = 480; m < 780; m += 30) ocupadas.add(`3-${m}`); // 8:00-13:00
      for (let m = 900; m < 1440; m += 30) ocupadas.add(`3-${m}`); // 15:00-24:00
      expect(huecosDe('2026-12-16', datos({ ocupadas }))).toEqual([
        { inicio: 780, fin: 900 },
      ]);
    });

    it('si alguien lo tiene todo ocupado, no hay huecos', () => {
      const ocupadas = new Set<string>();
      for (let m = 480; m < 1440; m += 30) ocupadas.add(`2-${m}`);
      expect(huecosDe('2026-12-15', datos({ ocupadas }))).toEqual([]);
    });

    it('la última franja (23:30) también cuenta', () => {
      const d = datos({ ocupadas: new Set(['1-1410']) });
      expect(huecosDe(LUNES, d)).toEqual([{ inicio: 480, fin: 1410 }]);
    });
  });

  describe('las quedadas', () => {
    it('una franja bloqueada solo afecta a esa fecha', () => {
      const d = datos({
        bloqueadas: new Set(['2026-12-21-600', '2026-12-21-630']),
      });
      expect(huecosDe('2026-12-21', d)).toEqual([
        { inicio: 480, fin: 600 },
        { inicio: 660, fin: 1440 },
      ]);
      expect(huecosDe('2026-12-28', d)).toEqual(DIA_ENTERO);
    });
  });

  describe('las horas que ya han pasado', () => {
    it('no cuentan los días anteriores a hoy', () => {
      const d = datos({ ahora: { fecha: '2026-12-16', minuto: 0 } });
      expect(huecosDe('2026-12-14', d)).toEqual([]);
      expect(huecosDe('2026-12-15', d)).toEqual([]);
      expect(huecosDe('2026-12-16', d)).toEqual(DIA_ENTERO);
    });

    it('hoy solo cuentan las franjas que aún no han empezado', () => {
      // Son las 10:10: la franja de 10:00 ya ha empezado
      const d = datos({ ahora: { fecha: LUNES, minuto: 610 } });
      expect(huecosDe(LUNES, d)).toEqual([{ inicio: 630, fin: 1440 }]);
    });

    it('a las 10:00 en punto, la franja de 10:00 todavía cuenta', () => {
      const d = datos({ ahora: { fecha: LUNES, minuto: 600 } });
      expect(huecosDe(LUNES, d)).toEqual([{ inicio: 600, fin: 1440 }]);
    });

    it('a las 23:45 ya no queda nada hoy', () => {
      const d = datos({ ahora: { fecha: LUNES, minuto: 1425 } });
      expect(huecosDe(LUNES, d)).toEqual([]);
    });
  });

  describe('la duración mínima', () => {
    // Huecos del lunes: 8:00-8:30 (30 min), 9:00-10:00 (1 h) y 13:00-24:00 (11 h)
    const ocupadas = new Set(['1-510']);
    for (let m = 600; m < 780; m += 30) ocupadas.add(`1-${m}`);

    it.each([
      [30, [480, 540, 780]],
      [60, [540, 780]],
      [120, [780]],
      [180, [780]],
    ])(
      'con %i minutos quedan los huecos que empiezan en %j',
      (minima, inicios) => {
        const huecos = huecosDe(
          LUNES,
          datos({ ocupadas, duracionMinima: minima }),
        );
        expect(huecos.map((h) => h.inicio)).toEqual(inicios);
      },
    );
  });
});

describe('fechas', () => {
  it('qué semana base toca cada semana', () => {
    // Con 3 bases: A, B, C, A... también para semanas anteriores a la A
    expect(baseDeLaSemana(LUNES, LUNES, 3)).toBe(0);
    expect(baseDeLaSemana(LUNES, '2026-12-20', 3)).toBe(0); // domingo, misma semana
    expect(baseDeLaSemana(LUNES, sumarDias(LUNES, 7), 3)).toBe(1);
    expect(baseDeLaSemana(LUNES, sumarDias(LUNES, 16), 3)).toBe(2);
    expect(baseDeLaSemana(LUNES, sumarDias(LUNES, 21), 3)).toBe(0);
    expect(baseDeLaSemana(LUNES, sumarDias(LUNES, -7), 3)).toBe(2);
    expect(baseDeLaSemana(LUNES, '2027-01-04', 2)).toBe(1); // cambio de año
  });

  it('sumarDias cruza meses y años', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29'); // año bisiesto
  });

  it('lunesDeLaSemana', () => {
    expect(lunesDeLaSemana('2026-12-14')).toBe('2026-12-14'); // lunes
    expect(lunesDeLaSemana('2026-12-17')).toBe('2026-12-14'); // jueves
    expect(lunesDeLaSemana('2027-01-03')).toBe('2026-12-28'); // domingo
  });
});

describe('ayudantes de quedadas', () => {
  it('clavesDeFranjas da una clave por cada media hora', () => {
    expect(clavesDeFranjas('2026-12-21', 600, 90)).toEqual([
      '2026-12-21-600',
      '2026-12-21-630',
      '2026-12-21-660',
    ]);
  });

  it('cabeEnUnHueco exige que el plan entero quepa', () => {
    const huecos = [{ inicio: 600, fin: 720 }];
    expect(cabeEnUnHueco(huecos, 600, 120)).toBe(true); // justo
    expect(cabeEnUnHueco(huecos, 630, 60)).toBe(true); // dentro
    expect(cabeEnUnHueco(huecos, 660, 90)).toBe(false); // se sale por el final
    expect(cabeEnUnHueco(huecos, 570, 60)).toBe(false); // empieza antes
  });
});
