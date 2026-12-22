import { DomainError } from '@shared/domain/domain-error';
import { GalleryItem, PRODUCT_SLUG_TAKEN, Product, ProductWrite, contentOf, pageOf } from '../../domain/models/product';
import { ProductRepository } from '../../domain/ports/product.repository';
import {
  CheckProductSlugUseCase,
  MoveProductUseCase,
  SaveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
  SetProductsActiveUseCase,
} from './products.use-cases';

const png = (size = 10) => new Blob([new Uint8Array(size)], { type: 'image/png' });

/** Stateful fake repository that follows the backend rule (active ⇒ has photos). */
function fakeRepository(initial: Product | null = null) {
  let current = initial;
  let seq = 0;
  const calls: string[] = [];
  const lastContent: ProductWrite[] = [];
  const require = () => {
    if (!current) throw new Error('no product');
    return current;
  };
  const save = (next: Product) => (current = { ...next, images: [...next.images] });
  const repo = {
    calls,
    lastContent,
    list: vi.fn(async () => (current ? [current] : [])),
    get: vi.fn(async () => require()),
    create: vi.fn(async (c: ProductWrite) => {
      calls.push(`create:${c.isActive}`);
      if (c.slug === 'taken') throw new DomainError('Another product already uses that slug.', PRODUCT_SLUG_TAKEN);
      return save({
        ...contentOf(c),
        slug: c.slug ?? 'generado',
        subtitle: c.subtitle ?? null,
        description: c.description ?? null,
        longDescription: c.longDescription ?? null,
        specs: c.specs ?? [],
        id: 'p1',
        position: 0,
        images: [],
        category: null,
        colors: [],
        stemLengths: [],
        boxes: [],
        updatedAt: new Date(),
      });
    }),
    update: vi.fn(async (_id: string, c: ProductWrite) => {
      calls.push(`update:${c.isActive}`);
      lastContent.push(c);
      if (c.isActive && require().images.length === 0) throw new DomainError('no photos', 'X');
      const page = Object.fromEntries(
        (['slug', 'subtitle', 'description', 'specs'] as const).filter((k) => k in c).map((k) => [k, c[k]]),
      );
      return save({ ...require(), ...contentOf(c), ...page });
    }),
    slugAvailability: vi.fn(async (slug: string, excludeId?: string) => ({
      slug,
      valid: true,
      available: slug !== 'cupid-love' || excludeId === 'cupid',
    })),
    remove: vi.fn(),
    reorder: vi.fn(async (ids: string[]) => ids.map((id, position) => ({ ...product([], false), id, position }))),
    uploadImage: vi.fn(async (_id: string, file: Blob) => {
      calls.push('upload');
      if (file.size === 999) throw new DomainError('upload failed', 'UPLOAD');
      const p = require();
      return save({ ...p, images: [...p.images, { id: `img${++seq}`, url: `u${seq}` }] });
    }),
    removeImage: vi.fn(async (_id: string, imageId: string) => {
      calls.push(`remove:${imageId}`);
      const p = require();
      if (p.isActive && p.images.length === 1) throw new DomainError('only photo', 'X');
      return save({ ...p, images: p.images.filter((i) => i.id !== imageId) });
    }),
    reorderImages: vi.fn(async (_id: string, ids: string[]) => {
      calls.push(`order:${ids.join(',')}`);
      const p = require();
      return save({ ...p, images: ids.map((id) => p.images.find((i) => i.id === id)!) });
    }),
  } satisfies ProductRepository & { calls: string[]; lastContent: ProductWrite[] };
  return repo;
}

const saved = (id: string): GalleryItem => ({ kind: 'saved', id, url: id });
const fresh = (file = png()): GalleryItem => ({ kind: 'new', id: crypto.randomUUID(), url: 'blob:x', file });
const product = (images: string[], isActive: boolean): Product => ({
  id: 'p1',
  name: 'Rosa',
  isActive,
  isBestSeller: false,
  categoryId: null,
  category: null,
  position: 0,
  images: images.map((id) => ({ id, url: id })),
  colors: [{ id: 'red', name: 'Rojo', hex: '#C8102E', isActive: true }],
  stemLengths: [{ id: 's50', label: '50 CM', detail: '20 inches', isActive: true }],
  boxes: [{ boxTypeId: 'eb', name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 100, stemsPerBunch: null }],
  slug: 'rosa',
  subtitle: 'Una rosa',
  description: 'Texto',
  longDescription: 'Texto largo',
  specs: [{ label: 'Type', value: 'Rose' }],
  updatedAt: new Date(),
});

describe('Products (admin use cases)', () => {
  it('new and active: creates inactive, uploads photos and activates it last', async () => {
    const repo = fakeRepository();
    const { product: p } = await new SaveProductUseCase(repo).execute({
      original: null,
      content: { name: ' Freedom ', isActive: true, isBestSeller: false, categoryId: null },
      gallery: [fresh(), fresh()],
    });
    expect(repo.calls).toEqual(['create:false', 'upload', 'upload', 'update:true']);
    expect(p).toMatchObject({ name: 'Freedom', isActive: true });
    expect(p.images.map((i) => i.id)).toEqual(['img1', 'img2']);
  });

  it('active: replacing all photos uploads first and removes after (never left without a photo)', async () => {
    const repo = fakeRepository(product(['a'], true));
    const { product: p, imageError } = await new SaveProductUseCase(repo).execute({
      original: product(['a'], true),
      content: { name: 'Rosa', isActive: true, isBestSeller: false, categoryId: null },
      gallery: [fresh()],
    });
    expect(imageError).toBeUndefined();
    expect(repo.calls).toEqual(['update:true', 'upload', 'remove:a']);
    expect(p.images.map((i) => i.id)).toEqual(['img1']);
  });

  it('reorders so the chosen photo becomes the main one', async () => {
    const repo = fakeRepository(product(['a', 'b'], false));
    const { product: p } = await new SaveProductUseCase(repo).execute({
      original: product(['a', 'b'], false),
      content: { name: 'Rosa', isActive: false, isBestSeller: false, categoryId: null },
      gallery: [fresh(), saved('b'), saved('a')],
    });
    expect(repo.calls).toEqual(['update:false', 'upload', 'order:img1,b,a']);
    expect(p.images.map((i) => i.id)).toEqual(['img1', 'b', 'a']);
  });

  it('does not allow saving as active without photos, or non-image files', async () => {
    const repo = fakeRepository();
    const save = new SaveProductUseCase(repo);
    await expect(save.execute({ original: null, content: { name: 'X', isActive: true, isBestSeller: false, categoryId: null }, gallery: [] })).rejects.toThrow(
      /at least one photo/,
    );
    const pdf = new Blob(['x'], { type: 'application/pdf' });
    await expect(
      save.execute({ original: null, content: { name: 'X', isActive: false, isBestSeller: false, categoryId: null }, gallery: [fresh(pdf)] }),
    ).rejects.toThrow(/JPG, PNG/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('if a photo fails, returns the saved product and the error (without activating it)', async () => {
    const repo = fakeRepository();
    const { product: p, imageError } = await new SaveProductUseCase(repo).execute({
      original: null,
      content: { name: 'X', isActive: true, isBestSeller: false, categoryId: null },
      gallery: [fresh(png(999))],
    });
    expect(imageError?.message).toBe('upload failed');
    expect(p).toMatchObject({ id: 'p1', isActive: false });
  });

  it('activating from the list requires photos', async () => {
    const repo = fakeRepository(product([], false));
    await expect(new SetProductActiveUseCase(repo).execute(product([], false), true)).rejects.toThrow(DomainError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('moving sends all ids in the new order', async () => {
    const repo = fakeRepository();
    const list = ['a', 'b', 'c'].map((id) => ({ ...product([], false), id }));
    await new MoveProductUseCase(repo).execute(list, 2, 0);
    expect(repo.reorder).toHaveBeenCalledWith(['c', 'a', 'b']);
  });

  it('saves the chosen category on create and edit', async () => {
    const repo = fakeRepository();
    const { product: p } = await new SaveProductUseCase(repo).execute({
      original: null,
      content: { name: 'Freedom', isActive: false, isBestSeller: false, categoryId: 'c1' },
      gallery: [],
    });
    expect(repo.create).toHaveBeenCalledWith({ name: 'Freedom', isActive: false, isBestSeller: false, categoryId: 'c1' });
    await new SaveProductUseCase(repo).execute({
      original: p,
      content: { name: 'Freedom', isActive: false, isBestSeller: false, categoryId: null },
      gallery: [],
    });
    expect(repo.lastContent.at(-1)).toEqual({ name: 'Freedom', isActive: false, isBestSeller: false, categoryId: null });
  });

  it('activating from the list keeps the category', async () => {
    const withCategory: Product = { ...product(['a'], false), categoryId: 'c1', category: { id: 'c1', name: 'Rosas' } };
    const repo = fakeRepository(withCategory);
    await new SetProductActiveUseCase(repo).execute(withCategory, true);
    expect(repo.lastContent.at(-1)).toEqual({ name: 'Rosa', isActive: true, isBestSeller: false, categoryId: 'c1' });
  });
  it('activating or marking best seller from the list does not send variations (omitted, the backend keeps them)', async () => {
    const p = product(['a'], false);
    const repo = fakeRepository(p);
    await new SetProductActiveUseCase(repo).execute(p, true);
    await new SetProductBestSellerUseCase(repo).execute(p, true);
    for (const sent of repo.lastContent) {
      expect(Object.keys(sent).sort()).toEqual(['categoryId', 'isActive', 'isBestSeller', 'name']);
    }
    expect(contentOf(p)).toEqual({ name: 'Rosa', isActive: false, isBestSeller: false, categoryId: null });
  });

  it('bulk activate: one PUT per product, skips the ones already active and reports each failure without stopping', async () => {
    const withPhoto = { ...product(['a'], false), id: 'p1', name: 'Rosa' };
    const noPhoto = { ...product([], false), id: 'p2', name: 'Sin foto' };
    const already = { ...product(['b'], true), id: 'p3', name: 'Activa' };
    const later = { ...product(['c'], false), id: 'p4', name: 'Otra' };
    const update = vi.fn(async (id: string, c: ProductWrite) => {
      if (id === 'p4') throw new Error('network');
      return { ...[withPhoto, later].find((p) => p.id === id)!, isActive: c.isActive };
    });
    const repo = { update } as unknown as ProductRepository;

    const result = await new SetProductsActiveUseCase(repo).execute([withPhoto, noPhoto, already, later], true);

    expect(update.mock.calls.map(([id]) => id)).toEqual(['p1', 'p4']);
    expect(result.updated.map((p) => [p.id, p.isActive])).toEqual([['p1', true]]);
    expect(result.unchanged.map((p) => p.id)).toEqual(['p3']);
    expect(result.failed).toEqual([
      { product: noPhoto, message: 'Add at least one photo before activating the product' },
      { product: later, message: 'Something went wrong. Please try again.' },
    ]);
  });

  it('bulk deactivate: sends isActive false and keeps the rest of the content', async () => {
    const p = { ...product(['a'], true), categoryId: 'c1', category: { id: 'c1', name: 'Rosas' }, isBestSeller: true };
    const repo = fakeRepository(p);
    const result = await new SetProductsActiveUseCase(repo).execute([p], false);
    expect(result.updated).toHaveLength(1);
    expect(repo.lastContent.at(-1)).toEqual({ name: 'Rosa', isActive: false, isBestSeller: true, categoryId: 'c1' });
  });

  it('saves variations with the data and does not repeat them on activation', async () => {
    const repo = fakeRepository();
    const variations = {
      colorIds: ['white', 'red', 'red'],
      stemLengthIds: ['s50'],
      boxes: [
        { boxTypeId: 'eb', stemsPerBox: 100, stemsPerBunch: null },
        { boxTypeId: 'eb', stemsPerBox: 120, stemsPerBunch: null },
      ],
    };
    await new SaveProductUseCase(repo).execute({
      original: null,
      content: { name: 'Freedom', isActive: true, isBestSeller: false, categoryId: null },
      gallery: [fresh()],
      variations,
    });
    expect(repo.create).toHaveBeenCalledWith({
      name: 'Freedom',
      isActive: false,
      isBestSeller: false,
      categoryId: null,
      colorIds: ['white', 'red'],
      stemLengthIds: ['s50'],
      boxes: variations.boxes,
    });
    // The final activation only carries the content.
    expect(repo.lastContent.at(-1)).toEqual({ name: 'Freedom', isActive: true, isBestSeller: false, categoryId: null });
  });

  it('does not save repeated boxes or invalid stem counts', async () => {
    const save = new SaveProductUseCase(fakeRepository());
    const input = (boxes: { boxTypeId: string; stemsPerBox: number; stemsPerBunch?: number | null }[]) => ({
      original: null,
      content: { name: 'X', isActive: false, isBestSeller: false, categoryId: null },
      gallery: [],
      variations: { colorIds: [], stemLengthIds: [], boxes },
    });
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 0 }]))).rejects.toThrow('between 1 and 10000');
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 1.5 }]))).rejects.toThrow(DomainError);
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 10001 }]))).rejects.toThrow(DomainError);
    await expect(
      save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 100 }, { boxTypeId: 'eb', stemsPerBox: 100 }])),
    ).rejects.toThrow('repeated');
    // Stems per bunch must divide the stems per box (25 × 14 bunches = 350).
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 350, stemsPerBunch: 30 }]))).rejects.toThrow(
      'divides the stems per box',
    );
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 350, stemsPerBunch: 0 }]))).rejects.toThrow(DomainError);
  });
  describe('product page (slug, subtitle, description, details)', () => {
    const content = { name: 'Freedom', isActive: false, isBestSeller: false, categoryId: null };

    it('on create sends it cleaned up: tidy slug, empty texts as null, details in order', async () => {
      const repo = fakeRepository();
      await new SaveProductUseCase(repo).execute({
        original: null,
        content,
        gallery: [],
        page: {
          slug: '  Freedom-Rose ',
          subtitle: '   ',
          description: ' Paragraph one.\n\nParagraph two. ',
          longDescription: '  Long text.  ',
          specs: [
            { label: ' Type ', value: 'Rose' },
            { label: 'Vase Life', value: ' 15 days ' },
          ],
        },
      });
      expect(repo.create).toHaveBeenCalledWith({
        ...content,
        slug: 'freedom-rose',
        subtitle: null,
        description: 'Paragraph one.\n\nParagraph two.',
        longDescription: 'Long text.',
        specs: [
          { label: 'Type', value: 'Rose' },
          { label: 'Vase Life', value: '15 days' },
        ],
      });
    });

    it('on edit replaces it; the final activation and the list switches do not send it', async () => {
      const original = product(['a'], false);
      const repo = fakeRepository(original);
      const page = { ...pageOf(original), slug: 'rosa-nueva', specs: [] };
      const { product: saved } = await new SaveProductUseCase(repo).execute({
        original,
        content: { ...contentOf(original), isActive: true },
        gallery: [{ kind: 'saved', id: 'a', url: 'a' }],
        page,
      });
      expect(repo.lastContent[0]).toMatchObject({ slug: 'rosa-nueva', subtitle: 'Una rosa', specs: [] });
      expect(Object.keys(repo.lastContent[1]).sort()).toEqual(['categoryId', 'isActive', 'isBestSeller', 'name']);
      expect(saved).toMatchObject({ slug: 'rosa-nueva', isActive: true });

      await new SetProductBestSellerUseCase(repo).execute(saved, true);
      expect(repo.lastContent.at(-1)).not.toHaveProperty('slug');
      expect(repo.lastContent.at(-1)).not.toHaveProperty('specs');
    });

    it('without a page (e.g. another flow) does not send those fields: the backend keeps or generates them', async () => {
      const repo = fakeRepository();
      await new SaveProductUseCase(repo).execute({ original: null, content, gallery: [] });
      expect(repo.create).toHaveBeenCalledWith(content);
    });

    it('rejects badly formatted slugs, incomplete details and more than 20 rows', async () => {
      const save = new SaveProductUseCase(fakeRepository());
      const input = (page: Partial<ReturnType<typeof pageOf>>) => ({
        original: null,
        content,
        gallery: [],
        page: { slug: 'ok', subtitle: null, description: null, longDescription: null, specs: [], ...page },
      });
      await expect(save.execute(input({ slug: '' }))).rejects.toThrow('required');
      await expect(save.execute(input({ slug: 'rosa_roja' }))).rejects.toThrow('lowercase');
      await expect(save.execute(input({ slug: '-rosa' }))).rejects.toThrow(DomainError);
      await expect(save.execute(input({ specs: [{ label: 'Type', value: ' ' }] }))).rejects.toThrow('a name and a value');
      const many = Array.from({ length: 21 }, (_, i) => ({ label: `L${i}`, value: 'v' }));
      await expect(save.execute(input({ specs: many }))).rejects.toThrow('Up to 20');
      await expect(save.execute(input({ longDescription: 'a'.repeat(6001) }))).rejects.toThrow(
        'Long description can be up to 6000 characters',
      );
    });

    it('a taken slug arrives as PRODUCT_SLUG_TAKEN', async () => {
      const save = new SaveProductUseCase(fakeRepository());
      await expect(
        save.execute({ original: null, content, gallery: [], page: { slug: 'taken', subtitle: null, description: null, longDescription: null, specs: [] } }),
      ).rejects.toMatchObject({ code: PRODUCT_SLUG_TAKEN });
    });

    it('checks availability excluding the product being edited', async () => {
      const repo = fakeRepository();
      const check = new CheckProductSlugUseCase(repo);
      expect(await check.execute('cupid-love')).toMatchObject({ available: false });
      expect(await check.execute('cupid-love', 'cupid')).toMatchObject({ available: true });
      expect(repo.slugAvailability).toHaveBeenLastCalledWith('cupid-love', 'cupid');
    });
  });
});
