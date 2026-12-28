export type DomainErrorKind = "not-found" | "invalid" | "conflict" | "unauthorized";

/** A rule was broken in a way the caller can understand. Knows nothing about HTTP. */
export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
