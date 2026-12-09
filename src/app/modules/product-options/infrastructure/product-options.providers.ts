import { HttpClient } from '@angular/common/http';
import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';
import { API_BASE_URL } from '@core/config/api.config';
import {
  BoxTypesUseCase,
  ColorsUseCase,
  StemLengthsUseCase,
} from '../application/use-cases/option-catalog.use-cases';
import { BOX_TYPE_SPEC, COLOR_SPEC, STEM_LENGTH_SPEC } from '../domain/models/product-option';
import { BoxTypeRepository, ColorRepository, StemLengthRepository } from '../domain/ports/option.repository';
import { HttpOptionRepository, toBoxType, toColor, toStemLength } from './adapters/http-option.repository';

/** Composition root de product-options: cada puerto → el adaptador HTTP de su recurso, y sus casos de uso. */
export function provideProductOptions(): EnvironmentProviders {
  const api = () => ({ http: inject(HttpClient), url: inject(API_BASE_URL) });
  return makeEnvironmentProviders([
    {
      provide: ColorRepository,
      useFactory: () => {
        const { http, url } = api();
        return new HttpOptionRepository(http, `${url}/colors`, COLOR_SPEC.noun, toColor);
      },
    },
    {
      provide: StemLengthRepository,
      useFactory: () => {
        const { http, url } = api();
        return new HttpOptionRepository(http, `${url}/stem-lengths`, STEM_LENGTH_SPEC.noun, toStemLength);
      },
    },
    {
      provide: BoxTypeRepository,
      useFactory: () => {
        const { http, url } = api();
        return new HttpOptionRepository(http, `${url}/box-types`, BOX_TYPE_SPEC.noun, toBoxType);
      },
    },
    { provide: ColorsUseCase, useFactory: (r: ColorRepository) => new ColorsUseCase(r), deps: [ColorRepository] },
    {
      provide: StemLengthsUseCase,
      useFactory: (r: StemLengthRepository) => new StemLengthsUseCase(r),
      deps: [StemLengthRepository],
    },
    { provide: BoxTypesUseCase, useFactory: (r: BoxTypeRepository) => new BoxTypesUseCase(r), deps: [BoxTypeRepository] },
  ]);
}
