import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

@Injectable()
export class ZodValidationPipe<TOutput> implements PipeTransform<unknown, TOutput> {
  constructor(private readonly schema: ZodType<TOutput>) {}

  transform(value: unknown): TOutput {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const path = firstIssue?.path.join('.') ?? '';
      const message = firstIssue
        ? path
          ? `${path}: ${firstIssue.message}`
          : firstIssue.message
        : 'Validation failed.';
      throw new BadRequestException(message);
    }
    return result.data;
  }
}
