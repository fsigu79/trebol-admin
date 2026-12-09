import { importProvidersFrom, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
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
});

describe('SidebarComponent', () => {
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
    const fixture = TestBed.createComponent(SidebarComponent);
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

  it('muestra el contador junto a Productos y la marca', async () => {
    const el = await render('/dashboard');
    const productos = [...el.querySelectorAll('nav a')].find((a) => a.textContent!.includes('Productos'))!;
    expect(productos.querySelector('ui-pill')!.textContent!.trim()).toBe('24');
    expect(el.querySelector('img')!.getAttribute('alt')).toBe('Trébol Roses');
    expect(el.querySelector('nav')!.getAttribute('aria-label')).toBe('Menú principal');
  });
});
