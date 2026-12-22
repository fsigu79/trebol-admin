import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetContactPageUseCase, SaveContactPageUseCase } from '../../../application/use-cases/contact-page.use-cases';
import { ContactPage } from '../../../domain/models/contact-page';
import { ContactPagePage } from './contact-page.page';

const current: ContactPage = {
  banner: { title: 'Contact Us', subtitle: 'Talk to our sales team.', imageUrl: null },
  team: {
    title: 'Our Sales Team',
    subtitle: 'Reach us.',
    people: [
      { id: 'juana', name: 'Juana Cabrera', role: 'Head of Sales', whatsapp: '+593 99 869 8662', email: 'ventas@trebolroses.com', photoUrl: null },
      { id: 'thais', name: 'Thais Espinosa', role: 'Sales Assistant', whatsapp: '+593 98 382 8738', email: 'ventas@trebolroses.com', photoUrl: 'http://x/t.jpg' },
    ],
  },
  hours: { label: 'Sales Team Hours:', text: 'Mon–Sat' },
  updatedAt: null,
};

describe('ContactPagePage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async () => ({ page: { ...current, updatedAt: new Date() }, imageErrors: [] as string[] }));
    // MaterialModule brings its own MatSnackBar: without the stub, the toast leaves a 3 s timer behind.
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
    TestBed.configureTestingModule({
      imports: [ContactPagePage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetContactPageUseCase, useValue: { execute: async () => current } },
        { provide: SaveContactPageUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(ContactPagePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const type = async (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await settle();
    };
    const pickFile = async (input: HTMLInputElement, file: File) => {
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle();
    };
    return { el, button, settle, type, pickFile, save };
  }

  it('loads the banner and the team', async () => {
    const { el, button } = await setup();
    expect(el.querySelector<HTMLInputElement>('#contact-banner-title')!.value).toBe('Contact Us');
    const names = [...el.querySelectorAll<HTMLInputElement>('input[formcontrolname=name]')].map((i) => i.value);
    expect(names).toEqual(['Juana Cabrera', 'Thais Espinosa']);
    expect(el.querySelector('#contact-team-count')!.textContent!.trim()).toBe('2 of 6');
    expect(el.querySelector('#contact-status')!.textContent).toContain('Default');
    expect(el.querySelector('[data-index="0"]')!.textContent).toContain('No photo yet');
    expect(el.querySelector<HTMLImageElement>('#contact-person-photo-1')!.src).toBe('http://x/t.jpg');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('adding a person with a photo and moving it first publishes the team and its photo in that order', async () => {
    const { el, button, settle, type, pickFile, save } = await setup();
    button('Add person').click();
    await settle();
    const row = el.querySelector('[data-index="2"]')!;
    await type(row.querySelector('input[formcontrolname=name]')!, 'Ana Perez');
    await type(row.querySelector('input[formcontrolname=role]')!, 'Sales');
    await type(row.querySelector('input[formcontrolname=whatsapp]')!, '+593 98 000 0000');
    await type(row.querySelector('input[formcontrolname=email]')!, 'ana@trebol.com');
    const photo = new File(['x'], 'ana.png', { type: 'image/png' });
    await pickFile(row.querySelector<HTMLInputElement>('input[type=file]')!, photo);
    expect(el.querySelector('[data-index="2"]')!.textContent).toContain('Pending');

    // Move Ana to the top: her photo goes with her.
    el.querySelector('[data-index="2"]')!.querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!.click();
    await settle();
    el.querySelector('[data-index="1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!.click();
    await settle();
    expect(el.querySelector<HTMLImageElement>('#contact-person-photo-0')!.src).toContain('blob:preview');
    expect(el.querySelector('[aria-label="Preview"]')!.textContent).toContain('Ana Perez');

    button('Publish changes').click();
    await settle();
    const input = (save.mock.calls[0] as unknown as [{ content: { team: { people: { id: string | null; name: string }[] } }; photos: { kind: string }[] }])[0];
    expect(input.content.team.people.map((p) => [p.id, p.name])).toEqual([
      [null, 'Ana Perez'],
      ['juana', 'Juana Cabrera'],
      ['thais', 'Thais Espinosa'],
    ]);
    expect(input.photos.map((p) => p.kind)).toEqual(['replace', 'keep', 'keep']);
  });

  it("shows invalid contact data and doesn't publish", async () => {
    const { el, button, settle, type, save } = await setup();
    const row = el.querySelector('[data-index="0"]')!;
    await type(row.querySelector('input[formcontrolname=whatsapp]')!, '12');
    await type(row.querySelector('input[formcontrolname=email]')!, 'nope');
    expect(row.textContent).toContain('At least 7 digits');
    expect(row.textContent).toContain('Not a valid email');
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
  });

  it("removing a person's custom photo sends a removal; the only person can't be removed", async () => {
    const { el, button, settle, save } = await setup();
    el.querySelector('[data-index="1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove photo"]')!.click();
    await settle();
    button('Publish changes').click();
    await settle();
    const input = (save.mock.calls[0] as unknown as [{ photos: { kind: string }[] }])[0];
    expect(input.photos.map((p) => p.kind)).toEqual(['keep', 'remove']);

    el.querySelector('[data-index="1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.click();
    await settle();
    expect(el.querySelector('[data-index="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.disabled).toBe(true);
  });
});
