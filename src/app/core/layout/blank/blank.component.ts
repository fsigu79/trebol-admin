import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MaterialModule } from '@shared/ui/material.module';

/** Layout without sidebar or header (login and public pages). */
@Component({
  selector: 'app-blank',
  templateUrl: './blank.component.html',
  imports: [RouterOutlet, MaterialModule],
})
export class BlankComponent {}
