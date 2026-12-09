import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MaterialModule } from '@shared/ui/material.module';

/** Layout sin sidebar ni header (login y páginas públicas). */
@Component({
  selector: 'app-blank',
  templateUrl: './blank.component.html',
  imports: [RouterOutlet, MaterialModule],
})
export class BlankComponent {}
