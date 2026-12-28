import { type ArgumentsHost, Catch, HttpException, HttpStatus } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { DomainError, type DomainErrorKind } from "./domain-error.js";

const STATUS: Record<DomainErrorKind, HttpStatus> = {
  "not-found": HttpStatus.NOT_FOUND,
  invalid: HttpStatus.UNPROCESSABLE_ENTITY,
  conflict: HttpStatus.CONFLICT,
  unauthorized: HttpStatus.UNAUTHORIZED,
};

@Catch(DomainError)
export class DomainErrorFilter extends BaseExceptionFilter {
  override catch(error: DomainError, host: ArgumentsHost): void {
    const statusCode = STATUS[error.kind];
    super.catch(new HttpException({ statusCode, message: error.message, error: error.kind }, statusCode), host);
  }
}
