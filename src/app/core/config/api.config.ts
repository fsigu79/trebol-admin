import { InjectionToken } from '@angular/core';
import { environment } from '@env/environment';

/** URL base de la API. Los adaptadores HTTP la inyectan en vez de leer `environment`. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});
