import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Product } from '../../../domain/models/product';

export interface DeleteProductDialogData {
  product: Product;
}

/**
 * Asks before deleting a product, naming it. Closes with true to delete.
 * Cancel comes first and gets the focus: Enter on an open dialog never deletes by accident.
 */
@Component({
  selector: 'app-delete-product-dialog',
  imports: [MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Delete “{{ product.name }}”?</h2>
    <mat-dialog-content>
      <p class="m-0 text-sm text-ink-muted">
        The product is removed from the catalog and the site{{ photos ? ', together with its ' + photos : '' }}.
        This can't be undone.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="gap-2">
      <button type="button" class="ui-btn ui-btn-ghost" [mat-dialog-close]="false">Cancel</button>
      <button type="button" class="ui-btn bg-danger text-surface enabled:hover:opacity-90" [mat-dialog-close]="true">
        Delete product
      </button>
    </mat-dialog-actions>
  `,
})
export class DeleteProductDialog {
  protected readonly product = inject<DeleteProductDialogData>(MAT_DIALOG_DATA).product;
  protected readonly photos = photosText(this.product.images.length);
}

function photosText(count: number): string {
  if (count === 0) return '';
  return count === 1 ? 'photo' : `${count} photos`;
}

/** Opens the dialog; resolves true only if the user confirmed. */
export async function confirmDeleteProduct(dialog: MatDialog, product: Product): Promise<boolean> {
  const ref = dialog.open<DeleteProductDialog, DeleteProductDialogData, boolean>(DeleteProductDialog, {
    data: { product },
    width: '420px',
    maxWidth: 'calc(100vw - 32px)',
    autoFocus: 'first-tabbable',
    restoreFocus: true,
  });
  return (await firstValueFrom(ref.afterClosed())) === true;
}
