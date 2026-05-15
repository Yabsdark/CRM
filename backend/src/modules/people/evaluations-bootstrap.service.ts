import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EvaluationsService } from './evaluations.service';

/**
 * Garantiza plantilla FED + ciclo OPEN de evaluación mensual sin intervención humana.
 */
@Injectable()
export class EvaluationsBootstrapService implements OnModuleInit {
  private readonly log = new Logger(EvaluationsBootstrapService.name);

  constructor(private readonly evaluations: EvaluationsService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.evaluations.ensureMonthlyEvaluationCycle();
      this.log.log('Ciclo de evaluación mensual FED listo.');
    } catch (e) {
      this.log.warn(
        `Evaluación mensual: no se pudo preparar ciclo/plantilla (${
          e instanceof Error ? e.message : String(e)
        })`,
      );
    }
  }
}
