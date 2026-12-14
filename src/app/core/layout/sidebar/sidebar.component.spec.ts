import { importProvidersFrom, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { NavBadges } from '@core/navigation/nav-badges';
import { NavItem } from '@core/navigation/nav-item.model';
import { NavService } from '@core/navigation/nav.service';
import { CurrentSession } from '@core/session/current-session';
import { SidebarComponent, navSections } from './sidebar.component';

describe('navSections', () => {
  const MENU: NavItem[] = [
    { navCap: 'Inicio' },
    { displayName: 'Dashboard', route: '/dashboard' },
    { navCap: 'Catálogo', permission: 'products.read' },
    { displayName: 'Productos', route: '/products', permission: 'products.read' },
    { displayName: 'Categorías', route: '/categories', permission: 'categories.read' },
    { navCap: 'Vacía' },
  ];

  it('agrupa por sección y quita lo que no se puede ver (y las secciones vacías)', () => {
    const sections = navSections(MENU, (p) => p === 'products.read');
    expect(sections.map((s) => [s.caption, s.items.map((i) => i.displayName)])).toEqual([
      ['Inicio', ['Dashboard']],
      ['Catálogo', ['Productos']],
    ]);
  });

  it('sin el permiso de la sección no se muestra ninguna de sus entradas', () => {
    expect(navSections(MENU, () => false).map((s) => s.caption)).toEqual(['Inicio']);
  });

  it('un submenú queda solo con sus hijos visibles, y desaparece si no le queda ninguno', () => {
    const menu: NavItem[] = [
      { navCap: 'Página web' },
      {
        displayName: 'Home',
        children: [
          { displayName: 'Hero', route: '/site/home/hero' },
          { displayName: 'Secreto', route: '/x', permission: 'nope' },
        ],
      },
      { displayName: 'Vacío', children: [{ displayName: 'Oculto', route: '/y', permission: 'nope' }] },
    ];
    const [web] = navSections(menu, (p) => p !== 'nope');
    expect(web.items.map((i) => [i.displayName, i.children?.map((c) => c.displayName)])).toEqual([['Home', ['Hero']]]);
  });
});

describe('SidebarComponent', () => {
  let fixture: ComponentFixture<SidebarComponent>;

  async function render(url: string) {
    TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { user: signal({ id: 'u' }), hasPermission: () => true } },
        { provide: NavService, useValue: { currentUrl: signal(url) } },
        { provide: NavBadges, useValue: { counts: signal({ products: 24 }) } },
      ],
    });
    fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('marca como actual solo la página de la URL, también en sus subpáginas', async () => {
    const el = await render('/products/123');
    const current = [...el.querySelectorAll('a[aria-current="page"]')].map((a) => a.textContent!.trim());
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('Productos');
  });

  it('Página web › Home es un submenú: abierto si contiene la página actual, y se pliega con su botón', async () => {
    const el = await render('/site/home/hero/123');
    const home = [...el.querySelectorAll('nav button')].find((b) => b.textContent!.includes('Home')) as HTMLButtonElement;
    expect(home.getAttribute('aria-expanded')).toBe('true');
    const group = el.querySelector(`#${home.getAttribute('aria-controls')}`)!;
    expect([...group.querySelectorAll('a')].map((a) => a.textContent!.trim())).toEqual([
      'Hero (carrusel)',
      'Product lines',
      'Our Origin',
      'Certificaciones',
      'How to buy',
    ]);
    expect(group.querySelector('a[aria-current="page"]')!.textContent).toContain('Hero');
    const legal = [...el.querySelectorAll('nav button')].find((b) => b.textContent!.includes('Legal'))!;
    expect(legal.getAttribute('aria-expanded')).toBe('false');

    home.click();
    fixture.detectChanges();
    expect(home.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector(`#${home.getAttribute('aria-controls')}`)).toBeNull();
  });

  it('muestra el contador junto a Productos y la marca', async () => {
    const el = await render('/dashboard');
    const productos = [...el.querySelectorAll('nav a')].find((a) => a.textContent!.includes('Productos'))!;
    expect(productos.querySelector('ui-pill')!.textContent!.trim()).toBe('24');
    expect(el.querySelector('img')!.getAttribute('alt')).toBe('Trébol Roses');
    expect(el.querySelector('nav')!.getAttribute('aria-label')).toBe('Menú principal');
  });
});
