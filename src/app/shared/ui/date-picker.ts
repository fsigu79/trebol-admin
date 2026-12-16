import { Injectable, Provider } from '@angular/core';
import { MAT_DATE_FORMATS, MAT_DATE_LOCALE, MatDateFormats, NativeDateAdapter, DateAdapter } from '@angular/material/core';
import { MatDatepickerIntl } from '@angular/material/datepicker';

/** How dates are shown in the field and in the calendar: "December 15, 2026". */
const DATE_FORMATS: MatDateFormats = {
  parse: { dateInput: null },
  display: {
    dateInput: { year: 'numeric', month: 'long', day: 'numeric' },
    monthLabel: { month: 'short' },
    monthYearLabel: { year: 'numeric', month: 'long' },
    dateA11yLabel: { year: 'numeric', month: 'long', day: 'numeric' },
    monthYearA11yLabel: { year: 'numeric', month: 'long' },
  },
};

/** Material calendar labels. */
@Injectable()
export class AppDatepickerIntl extends MatDatepickerIntl {
  override calendarLabel = 'Calendar';
  override openCalendarLabel = 'Open calendar';
  override closeCalendarLabel = 'Close calendar';
  override prevMonthLabel = 'Previous month';
  override nextMonthLabel = 'Next month';
  override prevYearLabel = 'Previous year';
  override nextYearLabel = 'Next year';
  override prevMultiYearLabel = 'Previous 24 years';
  override nextMultiYearLabel = 'Next 24 years';
  override switchToMonthViewLabel = 'Choose date';
  override switchToMultiYearViewLabel = 'Choose month and year';
  override startDateLabel = 'Start date';
  override endDateLabel = 'End date';
  override comparisonDateLabel = 'Comparison range';
}

/**
 * Material datepicker in English with native dates (`Date`). Add it to the `providers`
 * of the component that has a `<mat-datepicker>`.
 */
export function provideSpanishDatepicker(): Provider[] {
  return [
    { provide: DateAdapter, useClass: NativeDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en' },
    { provide: MAT_DATE_FORMATS, useValue: DATE_FORMATS },
    { provide: MatDatepickerIntl, useClass: AppDatepickerIntl },
  ];
}

/** 'YYYY-MM-DD' → `Date` at local midnight (what the datepicker uses). Empty or invalid: null. */
export function isoToLocalDate(iso: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

/** `Date` (local day) → 'YYYY-MM-DD'. */
export function localDateToIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
