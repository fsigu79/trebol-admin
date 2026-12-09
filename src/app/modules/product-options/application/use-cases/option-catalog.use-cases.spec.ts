import { DomainError } from '@shared/domain/domain-error';
import { BoxType, Color, OptionBase, StemLength, sortOptions, STEM_LENGTH_SPEC } from '../../domain/models/product-option';
import { OptionRepository } from '../../domain/ports/option.repository';
import { BoxTypesUseCase, ColorsUseCase, StemLengthsUseCase } from './option-catalog.use-cases';

/** Repositorio falso: anota lo que se le pide y devuelve la opción con lo enviado. */
class FakeRepository<T extends OptionBase, I> extends OptionRepository<T, I> {
  readonly calls: unknown[] = [];
  constructor(private readonly sample: T) {
    super();
  }
  override async list() {
    return [this.sample];
  }
  override async create(input: I) {
    this.calls.push(['create', input]);
    return { ...this.sample, ...input };
  }
  override async update(id: string, input: I) {
    this.calls.push(['update', id, input]);
    return { ...this.sample, ...input };
  }
  override async setActive(id: string, isActive: boolean) {
    this.calls.push(['active', id, isActive]);
    return { ...this.sample, isActive };
  }
  override async remove(id: string) {
    this.calls.push(['remove', id]);
  }
}

const base = { isActive: true, productCount: 0, updatedAt: new Date() };
const color: Color = { id: 'red', name: 'Rojo', hex: '#C8102E', ...base };
const stem: StemLength = { id: 's50', label: '50 CM', detail: null, ...base };
const box: BoxType = { id: 'eb', name: 'EB 90CM', detail: 'Eight box', ...base };

describe('Casos de uso de opciones de producto', () => {
  it('colores: limpia el nombre y exige un hex #RRGGBB (lo envía en mayúsculas)', async () => {
    const repo = new FakeRepository(color);
    const colors = new ColorsUseCase(repo);
    await colors.create({ name: '  Rojo   pasión ', hex: '#c8102e' });
    expect(repo.calls).toEqual([['create', { name: 'Rojo pasión', hex: '#C8102E' }]]);
    await expect(colors.create({ name: 'Rojo', hex: 'C8102E' })).rejects.toThrow('#RRGGBB');
    await expect(colors.create({ name: 'Rojo', hex: '#C8102' })).rejects.toThrow(DomainError);
    await expect(colors.create({ name: '   ', hex: '#C8102E' })).rejects.toThrow('obligatorio');
    await expect(colors.create({ name: 'x'.repeat(41), hex: '#C8102E' })).rejects.toThrow('40');
    expect(repo.calls).toHaveLength(1);
  });

  it('longitudes: texto libre (rangos) y detalle opcional (vacío = null)', async () => {
    const repo = new FakeRepository(stem);
    const stems = new StemLengthsUseCase(repo);
    await stems.create({ label: ' 50-60 CM ', detail: '  ' });
    await stems.update(stem, { label: '50 CM', detail: ' 20 inches ' });
    expect(repo.calls).toEqual([
      ['create', { label: '50-60 CM', detail: null }],
      ['update', 's50', { label: '50 CM', detail: '20 inches' }],
    ]);
    await expect(stems.create({ label: '40 CM', detail: 'x'.repeat(61) })).rejects.toThrow('60');
  });

  it('cajas: nombre obligatorio y descripción opcional', async () => {
    const repo = new FakeRepository(box);
    const boxes = new BoxTypesUseCase(repo);
    await boxes.create({ name: 'QB', detail: 'Quarter box' });
    expect(repo.calls).toEqual([['create', { name: 'QB', detail: 'Quarter box' }]]);
    await expect(boxes.create({ name: '', detail: null })).rejects.toThrow('El nombre de la caja es obligatorio');
  });

  it('activa y desactiva', async () => {
    const repo = new FakeRepository(box);
    expect((await new BoxTypesUseCase(repo).setActive(box, false)).isActive).toBe(false);
    expect(repo.calls).toEqual([['active', 'eb', false]]);
  });

  it('no borra una opción en uso (avisa cuántos productos la usan)', async () => {
    const repo = new FakeRepository(box);
    const boxes = new BoxTypesUseCase(repo);
    await expect(boxes.remove({ ...box, productCount: 2 })).rejects.toThrow('2 productos la usan');
    await expect(new ColorsUseCase(new FakeRepository(color)).remove({ ...color, productCount: 1 })).rejects.toThrow(
      'Un producto lo usa',
    );
    await boxes.remove(box);
    expect(repo.calls).toEqual([['remove', 'eb']]);
  });

  it('las longitudes se ordenan de forma natural', () => {
    const labels = ['100 CM', '50-60 CM', '40 CM', '50 CM'].map((label, i) => ({ ...stem, id: `${i}`, label }));
    expect(sortOptions(STEM_LENGTH_SPEC, labels).map((s) => s.label)).toEqual(['40 CM', '50 CM', '50-60 CM', '100 CM']);
  });
});
