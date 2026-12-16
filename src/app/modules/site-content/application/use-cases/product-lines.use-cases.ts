import { DomainError } from '@shared/domain/domain-error';
import {
  MAX_PRODUCT_LINES,
  ProductLine,
  ProductLineContent,
  ProductLinesHeader,
  canAddProductLine,
  normalizeProductLineContent,
  normalizeProductLinesHeader,
} from '../../domain/models/product-line';
import { assertValidSiteImage, moveItem } from '../../domain/models/site-rules';
import { ProductLineRepository } from '../../domain/ports/product-line.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetProductLinesHeaderUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  execute(): Promise<ProductLinesHeader> {
    return this.repository.getHeader();
  }
}

export class SaveProductLinesHeaderUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  async execute(header: ProductLinesHeader): Promise<ProductLinesHeader> {
    return this.repository.saveHeader(normalizeProductLinesHeader(header));
  }
}

export class ListProductLinesUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  execute(): Promise<ProductLine[]> {
    return this.repository.list();
  }
}

export class GetProductLineUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  execute(id: string): Promise<ProductLine> {
    return this.repository.get(id);
  }
}

export interface SaveProductLineInput {
  /** No id = new line (at the end of the grid). */
  id?: string;
  content: ProductLineContent;
  image: ImageChange;
  /** For a new line: how many there are, to respect the maximum. */
  currentCount?: number;
}

export interface SaveProductLineResult {
  line: ProductLine;
  /** Data saved but the image failed: the image can be retried. */
  imageError?: DomainError;
}

/** Publishes a line in one go: data and then the image (if it changed). */
export class SaveProductLineUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  async execute({ id, content, image, currentCount = 0 }: SaveProductLineInput): Promise<SaveProductLineResult> {
    const normalized = normalizeProductLineContent(content);
    if (image.kind === 'replace') assertValidSiteImage(image.file);
    if (!id && !canAddProductLine(currentCount)) {
      throw new DomainError(`The grid allows up to ${MAX_PRODUCT_LINES} product lines`, 'PRODUCT_LINES_LIMIT');
    }

    const line = id ? await this.repository.update(id, normalized) : await this.repository.create(normalized);

    try {
      if (image.kind === 'replace') return { line: await this.repository.uploadImage(line.id, image.file) };
      if (image.kind === 'remove' && line.imageUrl) return { line: await this.repository.removeImage(line.id) };
      return { line };
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return { line, imageError: error };
    }
  }
}

export class SetProductLineActiveUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  execute(line: ProductLine, isActive: boolean): Promise<ProductLine> {
    const { name, href, linkLabel } = line;
    return this.repository.update(line.id, { name, href, linkLabel, isActive });
  }
}

export class DeleteProductLineUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  execute(id: string): Promise<void> {
    return this.repository.remove(id);
  }
}

export class MoveProductLineUseCase {
  constructor(private readonly repository: ProductLineRepository) {}

  execute(lines: readonly ProductLine[], from: number, to: number): Promise<ProductLine[]> {
    return this.repository.reorder(moveItem(lines.map((l) => l.id), from, to));
  }
}
