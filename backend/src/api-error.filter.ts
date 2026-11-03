import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      response.status(error.getStatus()).json({ message: error.message });
      return;
    }
    // Database errors may contain SQL, connection credentials or test data.
    response.status(503).json({
      message:
        'The library database is unavailable. Check the Neon connection and run npm run db:migrate.',
    });
  }
}
