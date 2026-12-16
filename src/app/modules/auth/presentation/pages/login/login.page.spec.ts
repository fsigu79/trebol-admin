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

  it('does not call the backend and shows errors if the form is empty', async () => {
    const { el, execute, submit } = setup();
    await submit();
    expect(execute).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Email is required');
    expect(el.textContent).toContain('Password is required');
  });

  it('signs in with valid data and goes to the dashboard', async () => {
    const { execute, navigate, type, submit } = setup();
    type('email', 'admin@trebol.local');
    type('password', 'secret');
    await submit();
    expect(execute).toHaveBeenCalledWith({ email: 'admin@trebol.local', password: 'secret' });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('returns to the requested page (internal routes only)', async () => {
    const ok = setup('/site/hero');
    ok.type('email', 'admin@trebol.local');
    ok.type('password', 'secret');
    await ok.submit();
    expect(ok.navigate).toHaveBeenCalledWith('/site/hero');

    TestBed.resetTestingModule();
    const evil = setup('//evil.com');
    evil.type('email', 'admin@trebol.local');
    evil.type('password', 'secret');
    await evil.submit();
    expect(evil.navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('shows the backend error', async () => {
    const { el, execute, navigate, type, submit } = setup();
    execute.mockRejectedValueOnce(
      new DomainError('Incorrect email or password', 'AUTH_INVALID_CREDENTIALS'),
    );
    type('email', 'admin@trebol.local');
    type('password', 'wrong');
    await submit();
    expect(el.textContent).toContain('Incorrect email or password');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('shows and hides the password without submitting the form', async () => {
    const { el, fixture, execute } = setup();
    const input = el.querySelector<HTMLInputElement>('input[formcontrolname="password"]')!;
    const toggle = el.querySelector<HTMLButtonElement>('button[aria-label="Show password"]')!;
    expect(input.type).toBe('password');
    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Hide password');
    expect(execute).not.toHaveBeenCalled();
  });
});
