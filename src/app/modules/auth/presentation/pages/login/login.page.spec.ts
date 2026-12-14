import { importProvidersFrom } from '@angular/core';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { DomainError } from '@shared/domain/domain-error';
import { LoginUseCase } from '../../../application/use-cases/login.use-case';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  function setup(returnUrl: string | null = null) {
    const execute = vi.fn().mockResolvedValue({});
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: LoginUseCase, useValue: { execute } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const el = fixture.nativeElement as HTMLElement;
    const type = (name: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(`input[formcontrolname="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, fixture, execute, navigate, type, submit };
  }

  it('no llama al backend y muestra errores si el formulario está vacío', async () => {
    const { el, execute, submit } = setup();
    await submit();
    expect(execute).not.toHaveBeenCalled();
    expect(el.textContent).toContain('El correo es obligatorio');
    expect(el.textContent).toContain('La contraseña es obligatoria');
  });

  it('con datos válidos inicia sesión y va al dashboard', async () => {
    const { execute, navigate, type, submit } = setup();
    type('email', 'admin@trebol.local');
    type('password', 'secreto');
    await submit();
    expect(execute).toHaveBeenCalledWith({ email: 'admin@trebol.local', password: 'secreto' });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('vuelve a la página que pedía (solo rutas internas)', async () => {
    const ok = setup('/site/hero');
    ok.type('email', 'admin@trebol.local');
    ok.type('password', 'secreto');
    await ok.submit();
    expect(ok.navigate).toHaveBeenCalledWith('/site/hero');

    TestBed.resetTestingModule();
    const evil = setup('//evil.com');
    evil.type('email', 'admin@trebol.local');
    evil.type('password', 'secreto');
    await evil.submit();
    expect(evil.navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('muestra el error del backend', async () => {
    const { el, execute, navigate, type, submit } = setup();
    execute.mockRejectedValueOnce(
      new DomainError('Correo o contraseña incorrectos', 'AUTH_INVALID_CREDENTIALS'),
    );
    type('email', 'admin@trebol.local');
    type('password', 'mala');
    await submit();
    expect(el.textContent).toContain('Correo o contraseña incorrectos');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('muestra y oculta la contraseña sin enviar el formulario', async () => {
    const { el, fixture, execute } = setup();
    const input = el.querySelector<HTMLInputElement>('input[formcontrolname="password"]')!;
    const toggle = el.querySelector<HTMLButtonElement>('button[aria-label="Mostrar contraseña"]')!;
    expect(input.type).toBe('password');
    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
    expect(execute).not.toHaveBeenCalled();
  });
});
