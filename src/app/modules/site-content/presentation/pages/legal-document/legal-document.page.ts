import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { environment } from '@env/environment';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { isoToLocalDate, localDateToIso, provideSpanishDatepicker } from '@shared/ui/date-picker';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { GetLegalDocumentUseCase, SaveLegalDocumentUseCase } from '../../../application/use-cases/legal-documents.use-cases';
import {
  LEGAL_DOCUMENTS,
  LEGAL_LIMITS,
  LegalDocument,
  LegalDocumentKind,
  LegalSection,
  MAX_LEGAL_SECTIONS,
  MIN_LEGAL_DATE,
  formatLegalDate,
  isIsoDate,
  legalPlaceholders,
  todayIsoDate,
  previewLegalBody,
  unsafeLegalLinks,
} from '../../../domain/models/legal-document';

type SectionControls = { title: FormControl<string>; body: FormControl<string> };

function safeLinks(control: AbstractControl<string>): ValidationErrors | null {
  return unsafeLegalLinks(control.value ?? '').length ? { unsafeLink: true } : null;
}

/** Fecha real ('YYYY-MM-DD'), desde el año 2000 y no futura. Vacía la reporta `required`. */
function legalDateValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value ?? '';
  if (!value) return null;
  if (!isIsoDate(value) || value < MIN_LEGAL_DATE) return { invalidDate: true };
  return value > todayIsoDate() ? { futureDate: true } : null;
}

/** Página web › Legal › Privacy Policy / Terms of Use: banner, fecha y secciones del documento. */
@Component({
  selector: 'app-legal-document-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, NgTemplateOutlet, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './legal-document.page.html',
  providers: [provideSpanishDatepicker()],
})
export class LegalDocumentPage {
  private readonly getDocument = inject(GetLegalDocumentUseCase);
  private readonly saveDocument = inject(SaveLegalDocumentUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** De la ruta (data.kind). */
  readonly kind = input.required<LegalDocumentKind>();

  protected readonly limits = LEGAL_LIMITS;
  /** Límites del calendario: desde el año 2000 hasta hoy. */
  protected readonly minDate = isoToLocalDate(MIN_LEGAL_DATE);
  protected readonly maxDate = isoToLocalDate(todayIsoDate());
  protected readonly formatLegalDate = formatLegalDate;
  protected readonly max = MAX_LEGAL_SECTIONS;
  protected readonly label = computed(() => LEGAL_DOCUMENTS[this.kind()].label);
  protected readonly siteLink = computed(() => {
    const base = environment.siteUrl.replace(/\/+$/, '');
    return base ? `${base}${LEGAL_DOCUMENTS[this.kind()].sitePath}` : null;
  });

  protected readonly document = signal<LegalDocument | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(LEGAL_LIMITS.title)]],
    subtitle: ['', [Validators.maxLength(LEGAL_LIMITS.subtitle)]],
    lastUpdated: ['', [Validators.required, legalDateValidator]],
    sections: this.fb.array<FormGroup<SectionControls>>([]),
  });

  protected get sections() {
    return this.form.controls.sections;
  }

  /** Valores del formulario en vivo, para la vista previa y los avisos. */
  protected readonly draft = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });
  protected readonly hasChanges = computed(() => this.formDirty());

  /** Datos entre corchetes que faltan completar ("[privacy email]"). */
  protected readonly placeholders = computed(() => legalPlaceholders(this.draft()));

  protected readonly preview = computed(() =>
    this.draft().sections.map((s) => ({ title: s.title, blocks: previewLegalBody(s.body) })),
  );

  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Cambios sin publicar', tone: 'caution' };
    return this.document()?.updatedAt ? { label: 'Publicado', tone: 'positive' } : { label: 'Por defecto', tone: 'neutral' };
  });

  /** Sección abierta para editar (las demás se ven resumidas). */
  protected readonly openIndex = signal<number | null>(null);

  constructor() {
    effect(() => {
      const kind = this.kind();
      untracked(() => void this.load(kind));
    });
  }

  protected async load(kind = this.kind()): Promise<void> {
    this.loadError.set(null);
    this.document.set(null);
    try {
      this.applySaved(await this.getDocument.execute(kind));
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected toggleSection(index: number): void {
    this.openIndex.update((open) => (open === index ? null : index));
  }

  /** La fecha del formulario ('YYYY-MM-DD') como `Date` para el calendario. */
  protected readonly lastUpdatedDate = computed(() => isoToLocalDate(this.draft().lastUpdated));

  protected pickLastUpdated(date: Date | null): void {
    const control = this.form.controls.lastUpdated;
    control.setValue(date ? localDateToIso(date) : '');
    control.markAsTouched();
    this.form.markAsDirty();
  }

  protected setToday(): void {
    this.form.controls.lastUpdated.setValue(todayIsoDate());
    this.form.controls.lastUpdated.markAsTouched();
    this.form.markAsDirty();
  }

  protected addSection(): void {
    if (this.sections.length >= MAX_LEGAL_SECTIONS) return;
    this.sections.push(this.sectionGroup({ title: '', body: '' }));
    this.form.markAsDirty();
    this.openIndex.set(this.sections.length - 1);
  }

  protected removeSection(index: number): void {
    if (this.sections.length <= 1) return;
    this.sections.removeAt(index);
    this.form.markAsDirty();
    this.openIndex.set(null);
  }

  protected moveSection(from: number, to: number): void {
    if (to < 0 || to >= this.sections.length) return;
    const control = this.sections.at(from);
    this.sections.removeAt(from, { emitEvent: false });
    this.sections.insert(to, control);
    this.form.markAsDirty();
    if (this.openIndex() === from) this.openIndex.set(to);
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const broken = this.sections.controls.findIndex((s) => s.invalid);
      if (broken >= 0) this.openIndex.set(broken);
      return;
    }
    this.saving.set(true);
    this.errorMessage.set(null);
    try {
      const value = this.form.getRawValue();
      const saved = await this.saveDocument.execute(this.kind(), {
        title: value.title,
        subtitle: value.subtitle,
        lastUpdated: value.lastUpdated,
        sections: value.sections.map((s) => ({ title: s.title, body: s.body })),
      });
      this.applySaved(saved);
      this.snackBar.open('Cambios publicados en el sitio', 'OK', { duration: 3000 });
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    const document = this.document();
    if (document) this.applySaved(document);
    this.errorMessage.set(null);
  }

  /** Primera línea del cuerpo, para el resumen de una sección cerrada. */
  protected excerpt(body: string): string {
    return body.replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1').replace(/^- /gm, '').replace(/\s+/g, ' ').trim();
  }

  protected sectionError(index: number): { title: boolean; body: string | null } | undefined {
    const group = this.sections.at(index);
    if (!group) return undefined;
    const { title, body } = group.controls;
    return {
      title: title.touched && title.hasError('required'),
      body:
        body.touched && body.hasError('required')
          ? 'El texto es obligatorio'
          : body.hasError('unsafeLink')
            ? 'Un enlace no es válido: usa /ruta, https://, mailto: o tel:'
            : null,
    };
  }

  private applySaved(document: LegalDocument): void {
    this.document.set(document);
    this.sections.clear({ emitEvent: false });
    for (const section of document.sections) this.sections.push(this.sectionGroup(section), { emitEvent: false });
    this.form.reset({
      title: document.title,
      subtitle: document.subtitle,
      lastUpdated: document.lastUpdated ?? '',
      sections: document.sections,
    });
  }

  private sectionGroup(section: LegalSection): FormGroup<SectionControls> {
    return this.fb.group({
      title: [section.title, [Validators.required, Validators.maxLength(LEGAL_LIMITS.sectionTitle)]],
      body: [section.body, [Validators.required, Validators.maxLength(LEGAL_LIMITS.sectionBody), safeLinks]],
    });
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }
}
