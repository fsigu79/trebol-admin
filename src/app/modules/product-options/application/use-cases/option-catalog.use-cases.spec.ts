import { DomainError } from '@shared/domain/domain-error';
import { BoxType, Color, OptionBase, StemLength, sortOptions, STEM_LENGTH_SPEC } from '../../domain/models/product-option';
import { OptionRepository } from '../../domain/ports/option.repository';
import { BoxTypesUseCase, ColorsUseCase, StemLengthsUseCase } from './option-catalog.use-cases';

/** Fake repository: records what it's asked and returns the option with what was sent. */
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

describe('Product option use cases', () => {
  it('colors: cleans up the name and requires a #RRGGBB hex (sent uppercase)', async () => {
    const repo = new FakeRepository(color);
    const colors = new ColorsUseCase(repo);
    await colors.create({ name: '  Rojo   pasión ', hex: '#c8102e' });
    expect(repo.calls).toEqual([['create', { name: 'Rojo pasión', hex: '#C8102E' }]]);
    await expect(colors.create({ name: 'Rojo', hex: 'C8102E' })).rejects.toThrow('#RRGGBB');
    await expect(colors.create({ name: 'Rojo', hex: '#C8102' })).rejects.toThrow(DomainError);
    await expect(colors.create({ name: '   ', hex: '#C8102E' })).rejects.toThrow('required');
    await expect(colors.create({ name: 'x'.repeat(41), hex: '#C8102E' })).rejects.toThrow('40');
    expect(repo.calls).toHaveLength(1);
  });

  it('stem lengths: free text (ranges) and optional detail (empty = null)', async () => {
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

  it('boxes: required name and optional description', async () => {
    const repo = new FakeRepository(box);
    const boxes = new BoxTypesUseCase(repo);
    await boxes.create({ name: 'QB', detail: 'Quarter box' });
    expect(repo.calls).toEqual([['create', { name: 'QB', detail: 'Quarter box' }]]);
    await expect(boxes.create({ name: '', detail: null })).rejects.toThrow('Box name is required');
  });

  it('activates and deactivates', async () => {
    const repo = new FakeRepository(box);
    expect((await new BoxTypesUseCase(repo).setActive(box, false)).isActive).toBe(false);
    expect(repo.calls).toEqual([['active', 'eb', false]]);
  });

  it('does not delete an option in use (says how many products use it)', async () => {
    const repo = new FakeRepository(box);
    const boxes = new BoxTypesUseCase(repo);
    await expect(boxes.remove({ ...box, productCount: 2 })).rejects.toThrow('Used by 2 products');
    await expect(new ColorsUseCase(new FakeRepository(color)).remove({ ...color, productCount: 1 })).rejects.toThrow(
      'Used by 1 product',
    );
    await boxes.remove(box);
    expect(repo.calls).toEqual([['remove', 'eb']]);
  });

  it('stem lengths sort naturally', () => {
    const labels = ['100 CM', '50-60 CM', '40 CM', '50 CM'].map((label, i) => ({ ...stem, id: `${i}`, label }));
    expect(sortOptions(STEM_LENGTH_SPEC, labels).map((s) => s.label)).toEqual(['40 CM', '50 CM', '50-60 CM', '100 CM']);
  });
});
