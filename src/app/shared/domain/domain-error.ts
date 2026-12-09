/** Error de negocio. Lo lanzan las entidades/use cases; la presentación lo traduce a mensajes. */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
