import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AppComponent } from './app.component';

@Component({ selector: 'app-prueba', template: '' })
class PruebaComponent {}

describe('AppComponent', () => {
  async function crear() {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([
          { path: 'entrar', component: PruebaComponent },
          { path: 'privada', component: PruebaComponent, canActivate: [() => esperaSesion] },
        ]),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    return fixture;
  }

  // Simula la respuesta de la API sobre la sesión, que puede tardar
  let responder: (hayEntrada: boolean) => void;
  let esperaSesion: Promise<boolean>;

  beforeEach(() => {
    esperaSesion = new Promise((resolve) => (responder = resolve));
  });

  afterEach(() => vi.useRealTimers());

  it('should create the app', async () => {
    const fixture = await crear();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('enseña la pantalla de carga hasta que responde el servidor', async () => {
    const fixture = await crear();
    const navegacion = TestBed.inject(Router).navigateByUrl('/privada');
    await Promise.resolve();
    expect(fixture.nativeElement.querySelector('.carga').textContent).toContain('Cargando');

    responder(true);
    await navegacion;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.carga')).toBeNull();
  });

  it('avisa si el servidor tarda', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppComponent);
    vi.advanceTimersByTime(4000);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.carga').textContent).toContain('despertando el servidor');
  });
});
