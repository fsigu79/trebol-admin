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
    { navCap: 'Home' },
    { displayName: 'Dashboard', route: '/dashboard' },
    { navCap: 'Catalog', permission: 'products.read' },
    { displayName: 'Products', route: '/products', permission: 'products.read' },
    { displayName: 'Categories', route: '/categories', permission: 'categories.read' },
    { navCap: 'Empty' },
  ];

  it('groups by section and drops what cannot be seen (and empty sections)', () => {
    const sections = navSections(MENU, (p) => p === 'products.read');
    expect(sections.map((s) => [s.caption, s.items.map((i) => i.displayName)])).toEqual([
      ['Home', ['Dashboard']],
      ['Catalog', ['Products']],
    ]);
  });

  it('without the section permission none of its entries are shown', () => {
    expect(navSections(MENU, () => false).map((s) => s.caption)).toEqual(['Home']);
  });

  it('a submenu keeps only its visible children, and disappears if none are left', () => {
    const menu: NavItem[] = [
      { navCap: 'Website' },
      {
        displayName: 'Home',
        children: [
          { displayName: 'Hero', route: '/site/home/hero' },
          { displayName: 'Secret', route: '/x', permission: 'nope' },
        ],
      },
      { displayName: 'Empty', children: [{ displayName: 'Hidden', route: '/y', permission: 'nope' }] },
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

  it('marks only the URL page as current, also on its subpages', async () => {
    const el = await render('/products/123');
    const current = [...el.querySelectorAll('a[aria-current="page"]')].map((a) => a.textContent!.trim());
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('Products');
  });

  it('Website › Home is a submenu: open if it contains the current page, and collapses with its button', async () => {
    const el = await render('/site/home/hero/123');
    const home = [...el.querySelectorAll('nav button')].find((b) => b.textContent!.includes('Home')) as HTMLButtonElement;
    expect(home.getAttribute('aria-expanded')).toBe('true');
    const group = el.querySelector(`#${home.getAttribute('aria-controls')}`)!;
    expect([...group.querySelectorAll('a')].map((a) => a.textContent!.trim())).toEqual([
      'Hero (carousel)',
      'Product lines',
      'Our Origin',
      'Certifications',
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

  it('shows the counter next to Products and the brand', async () => {
    const el = await render('/dashboard');
    const products = [...el.querySelectorAll('nav a')].find((a) => a.textContent!.includes('Products'))!;
    expect(products.querySelector('ui-pill')!.textContent!.trim()).toBe('24');
    expect(el.querySelector('img')!.getAttribute('alt')).toBe('Trébol Roses');
    expect(el.querySelector('nav')!.getAttribute('aria-label')).toBe('Main menu');
  });
});
