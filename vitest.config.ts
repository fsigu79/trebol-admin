import { defineConfig } from 'vitest/config';

/**
 * Opciones extra para `ng test` (Angular la combina con su propia configuración).
 * El primer render de cada página monta Material completo: con la máquina cargada puede
 * pasar de los 5 s por defecto sin que la prueba esté mal.
 */
export default defineConfig({
  test: {
    testTimeout: 15_000,
  },
});
