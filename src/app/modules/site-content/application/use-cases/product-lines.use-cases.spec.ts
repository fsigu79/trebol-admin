import { DomainError } from '@shared/domain/domain-error';
import { MAX_PRODUCT_LINES, ProductLine, ProductLineContent } from '../../domain/models/product-line';
import { ProductLineRepository } from '../../domain/ports/product-line.repository';
import {
  MoveProductLineUseCase,
  SaveProductLineUseCase,
  SaveProductLinesHeaderUseCase,
  SetProductLineActiveUseCase,
} from './product-lines.use-cases';

const content: ProductLineContent = { name: ' Bouquets ', href: '/catalog/bouquets', linkLabel: 'View products', isActive: true };
const line = (id: string, overrides: Partial<ProductLine> = {}): ProductLine => ({
  ...content,
  name: 'Bouquets',
  id,
  position: 0,
  imageUrl: null,
  updatedAt: new Date(),
  ...overrides,
});

function fakeRepository() {
  return {
    getHeader: vi.fn(),
    saveHeader: vi.fn(async (h) => h),
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(async (c: ProductLineContent) => line('nueva', c)),
    update: vi.fn(async (id: string, c: ProductLineContent) => line(id, c)),
    remove: vi.fn(),
    reorder: vi.fn(async (ids: string[]) => ids.map((id, position) => line(id, { position }))),
    uploadImage: vi.fn(async (id: string) => line(id, { imageUrl: 'http://x/l.png' })),
    removeImage: vi.fn(async (id: string) => line(id, { imageUrl: null })),
  } satisfies ProductLineRepository;
}

const png = { type: 'image/png', size: 10 } as Blob & { type: string; size: number };

describe('Product lines (casos de uso del admin)', () => {
  it('crea la línea normalizada y sube su imagen', async () => {
    const repo = fakeRepository();
    const { line: saved } = await new SaveProductLineUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(repo.create).toHaveBeenCalledWith({ ...content, name: 'Bouquets' });
    expect(repo.uploadImage).toHaveBeenCalledWith('nueva', png);
    expect(saved.imageUrl).toBe('http://x/l.png');
  });

  it(`no crea más de ${MAX_PRODUCT_LINES} líneas`, async () => {
    const repo = fakeRepository();
    await expect(
      new SaveProductLineUseCase(repo).execute({ content, image: { kind: 'keep' }, currentCount: MAX_PRODUCT_LINES }),
    ).rejects.toThrow(/hasta 4/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza enlaces peligrosos antes de llamar al backend', async () => {
    const repo = fakeRepository();
    await expect(
      new SaveProductLineUseCase(repo).execute({ content: { ...content, href: 'javascript:x' }, image: { kind: 'keep' } }),
    ).rejects.toThrow(DomainError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('activar/desactivar conserva nombre y enlace', async () => {
    const repo = fakeRepository();
    await new SetProductLineActiveUseCase(repo).execute(line('a'), false);
    expect(repo.update).toHaveBeenCalledWith('a', {
      name: 'Bouquets',
      href: '/catalog/bouquets',
      linkLabel: 'View products',
      isActive: false,
    });
  });

  it('mover envía todos los ids en el nuevo orden', async () => {
    const repo = fakeRepository();
    await new MoveProductLineUseCase(repo).execute([line('a'), line('b'), line('c'), line('d')], 3, 0);
    expect(repo.reorder).toHaveBeenCalledWith(['d', 'a', 'b', 'c']);
  });

  it('el título y la descripción se recortan y son obligatorios', async () => {
    const repo = fakeRepository();
    await new SaveProductLinesHeaderUseCase(repo).execute({ title: ' Lines ', text: ' Text ' });
    expect(repo.saveHeader).toHaveBeenCalledWith({ title: 'Lines', text: 'Text' });
    await expect(new SaveProductLinesHeaderUseCase(repo).execute({ title: '', text: 'x' })).rejects.toThrow(DomainError);
  });
});
