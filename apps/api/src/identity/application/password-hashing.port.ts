export abstract class PasswordHashing {
  abstract hash(password: string): Promise<string>;
  /** Takes as long without a hash as with one, so timing doesn't reveal who has an account. */
  abstract verify(password: string, hash: string | undefined): Promise<boolean>;
}
