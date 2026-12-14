import { DomainError } from '@shared/domain/domain-error';
import { GalleryItem, PRODUCT_SLUG_TAKEN, Product, ProductWrite, contentOf, pageOf } from '../../domain/models/product';
import { ProductRepository } from '../../domain/ports/product.repository';
import {
  CheckProductSlugUseCase,
  MoveProductUseCase,
  SaveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
} from './products.use-cases';

const png = (size = 10) => new Blob([new Uint8Array(size)], { type: 'image/png' });

/** Repositorio falso con estado, que respeta la regla del backend (activo ⇒ con fotos). */
function fakeRepository(initial: Product | null = null) {
  let current = initial;
  let seq = 0;
  const calls: string[] = [];
  const lastContent: ProductWrite[] = [];
  const require = () => {
    if (!current) throw new Error('sin producto');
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
      if (c.slug === 'taken') throw new DomainError('Ese slug ya lo usa otro producto.', PRODUCT_SLUG_TAKEN);
      return save({
        ...contentOf(c),
        slug: c.slug ?? 'generado',
        subtitle: c.subtitle ?? null,
        description: c.description ?? null,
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
      if (c.isActive && require().images.length === 0) throw new DomainError('sin fotos', 'X');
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
      if (file.size === 999) throw new DomainError('falló la subida', 'UPLOAD');
      const p = require();
      return save({ ...p, images: [...p.images, { id: `img${++seq}`, url: `u${seq}` }] });
    }),
    removeImage: vi.fn(async (_id: string, imageId: string) => {
      calls.push(`remove:${imageId}`);
      const p = require();
      if (p.isActive && p.images.length === 1) throw new DomainError('única foto', 'X');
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
  boxes: [{ boxTypeId: 'eb', name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 100 }],
  slug: 'rosa',
  subtitle: 'Una rosa',
  description: 'Texto',
  specs: [{ label: 'Type', value: 'Rose' }],
  updatedAt: new Date(),
});

describe('Productos (casos de uso del admin)', () => {
  it('nuevo y activo: crea inactivo, sube las fotos y lo activa al final', async () => {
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

  it('activo: reemplazar todas las fotos sube primero y quita después (nunca queda sin foto)', async () => {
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

  it('reordena para que la foto elegida quede como principal', async () => {
    const repo = fakeRepository(product(['a', 'b'], false));
    const { product: p } = await new SaveProductUseCase(repo).execute({
      original: product(['a', 'b'], false),
      content: { name: 'Rosa', isActive: false, isBestSeller: false, categoryId: null },
      gallery: [fresh(), saved('b'), saved('a')],
    });
    expect(repo.calls).toEqual(['update:false', 'upload', 'order:img1,b,a']);
    expect(p.images.map((i) => i.id)).toEqual(['img1', 'b', 'a']);
  });

  it('no deja guardar como activo sin fotos, ni archivos que no son imagen', async () => {
    const repo = fakeRepository();
    const save = new SaveProductUseCase(repo);
    await expect(save.execute({ original: null, content: { name: 'X', isActive: true, isBestSeller: false, categoryId: null }, gallery: [] })).rejects.toThrow(
      /al menos una foto/,
    );
    const pdf = new Blob(['x'], { type: 'application/pdf' });
    await expect(
      save.execute({ original: null, content: { name: 'X', isActive: false, isBestSeller: false, categoryId: null }, gallery: [fresh(pdf)] }),
    ).rejects.toThrow(/JPG, PNG/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('si falla una foto, devuelve el producto guardado y el error (sin activarlo)', async () => {
    const repo = fakeRepository();
    const { product: p, imageError } = await new SaveProductUseCase(repo).execute({
      original: null,
      content: { name: 'X', isActive: true, isBestSeller: false, categoryId: null },
      gallery: [fresh(png(999))],
    });
    expect(imageError?.message).toBe('falló la subida');
    expect(p).toMatchObject({ id: 'p1', isActive: false });
  });

  it('activar desde la lista exige fotos', async () => {
    const repo = fakeRepository(product([], false));
    await expect(new SetProductActiveUseCase(repo).execute(product([], false), true)).rejects.toThrow(DomainError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('mover envía todos los ids en el nuevo orden', async () => {
    const repo = fakeRepository();
    const list = ['a', 'b', 'c'].map((id) => ({ ...product([], false), id }));
    await new MoveProductUseCase(repo).execute(list, 2, 0);
    expect(repo.reorder).toHaveBeenCalledWith(['c', 'a', 'b']);
  });

  it('guarda la categoría elegida al crear y al editar', async () => {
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

  it('activar desde la lista conserva la categoría', async () => {
    const withCategory: Product = { ...product(['a'], false), categoryId: 'c1', category: { id: 'c1', name: 'Rosas' } };
    const repo = fakeRepository(withCategory);
    await new SetProductActiveUseCase(repo).execute(withCategory, true);
    expect(repo.lastContent.at(-1)).toEqual({ name: 'Rosa', isActive: true, isBestSeller: false, categoryId: 'c1' });
  });
  it('activar o marcar best seller desde la lista no envía las variaciones (omitidas, el backend las conserva)', async () => {
    const p = product(['a'], false);
    const repo = fakeRepository(p);
    await new SetProductActiveUseCase(repo).execute(p, true);
    await new SetProductBestSellerUseCase(repo).execute(p, true);
    for (const sent of repo.lastContent) {
      expect(Object.keys(sent).sort()).toEqual(['categoryId', 'isActive', 'isBestSeller', 'name']);
    }
    expect(contentOf(p)).toEqual({ name: 'Rosa', isActive: false, isBestSeller: false, categoryId: null });
  });

  it('guarda las variaciones con los datos y no las repite al activar', async () => {
    const repo = fakeRepository();
    const variations = {
      colorIds: ['white', 'red', 'red'],
      stemLengthIds: ['s50'],
      boxes: [
        { boxTypeId: 'eb', stemsPerBox: 100 },
        { boxTypeId: 'eb', stemsPerBox: 120 },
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
    // La activación final solo lleva el contenido.
    expect(repo.lastContent.at(-1)).toEqual({ name: 'Freedom', isActive: true, isBestSeller: false, categoryId: null });
  });

  it('no guarda cajas repetidas ni cantidades de tallos inválidas', async () => {
    const save = new SaveProductUseCase(fakeRepository());
    const input = (boxes: { boxTypeId: string; stemsPerBox: number }[]) => ({
      original: null,
      content: { name: 'X', isActive: false, isBestSeller: false, categoryId: null },
      gallery: [],
      variations: { colorIds: [], stemLengthIds: [], boxes },
    });
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 0 }]))).rejects.toThrow('entre 1 y 10000');
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 1.5 }]))).rejects.toThrow(DomainError);
    await expect(save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 10001 }]))).rejects.toThrow(DomainError);
    await expect(
      save.execute(input([{ boxTypeId: 'eb', stemsPerBox: 100 }, { boxTypeId: 'eb', stemsPerBox: 100 }])),
    ).rejects.toThrow('repetidas');
  });
  describe('página del producto (slug, subtítulo, descripción, detalles)', () => {
    const content = { name: 'Freedom', isActive: false, isBestSeller: false, categoryId: null };

    it('al crear la envía limpia: slug ordenado, textos vacíos como null, detalles en orden', async () => {
      const repo = fakeRepository();
      await new SaveProductUseCase(repo).execute({
        original: null,
        content,
        gallery: [],
        page: {
          slug: '  Freedom-Rose ',
          subtitle: '   ',
          description: ' Párrafo uno.\n\nPárrafo dos. ',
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
        description: 'Párrafo uno.\n\nPárrafo dos.',
        specs: [
          { label: 'Type', value: 'Rose' },
          { label: 'Vase Life', value: '15 days' },
        ],
      });
    });

    it('al editar la reemplaza; la activación final y los switches de la lista no la envían', async () => {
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

    it('sin página (p. ej. otro flujo) no envía esos campos: el backend los conserva o los genera', async () => {
      const repo = fakeRepository();
      await new SaveProductUseCase(repo).execute({ original: null, content, gallery: [] });
      expect(repo.create).toHaveBeenCalledWith(content);
    });

    it('rechaza slugs con formato inválido, detalles incompletos y más de 20 filas', async () => {
      const save = new SaveProductUseCase(fakeRepository());
      const input = (page: Partial<ReturnType<typeof pageOf>>) => ({
        original: null,
        content,
        gallery: [],
        page: { slug: 'ok', subtitle: null, description: null, specs: [], ...page },
      });
      await expect(save.execute(input({ slug: '' }))).rejects.toThrow('obligatoria');
      await expect(save.execute(input({ slug: 'rosa_roja' }))).rejects.toThrow('minúsculas');
      await expect(save.execute(input({ slug: '-rosa' }))).rejects.toThrow(DomainError);
      await expect(save.execute(input({ specs: [{ label: 'Type', value: ' ' }] }))).rejects.toThrow('nombre y su valor');
      const many = Array.from({ length: 21 }, (_, i) => ({ label: `L${i}`, value: 'v' }));
      await expect(save.execute(input({ specs: many }))).rejects.toThrow('hasta 20');
    });

    it('un slug ocupado llega como PRODUCT_SLUG_TAKEN', async () => {
      const save = new SaveProductUseCase(fakeRepository());
      await expect(
        save.execute({ original: null, content, gallery: [], page: { slug: 'taken', subtitle: null, description: null, specs: [] } }),
      ).rejects.toMatchObject({ code: PRODUCT_SLUG_TAKEN });
    });

    it('consulta la disponibilidad excluyendo el producto que se edita', async () => {
      const repo = fakeRepository();
      const check = new CheckProductSlugUseCase(repo);
      expect(await check.execute('cupid-love')).toMatchObject({ available: false });
      expect(await check.execute('cupid-love', 'cupid')).toMatchObject({ available: true });
      expect(repo.slugAvailability).toHaveBeenLastCalledWith('cupid-love', 'cupid');
    });
  });
});
