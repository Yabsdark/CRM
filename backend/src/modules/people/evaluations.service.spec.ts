import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { EvaluationsService } from './evaluations.service';
import { EvaluationTemplate } from './entities/evaluation-template.entity';
import { EvaluationCriterion } from './entities/evaluation-criterion.entity';
import { EvaluationCycle } from './entities/evaluation-cycle.entity';
import { EvaluationAssignment } from './entities/evaluation-assignment.entity';
import { EvaluationResponse } from './entities/evaluation-response.entity';
import { User } from '../auth/entities/user.entity';
import { TeamService } from '../team/team.service';
import { UserRole } from '../../common/enums/user-role.enum';
import {
  FED_INSTITUTIONAL_CRITERIA_SEED,
  FED_TEMPLATE_NOMBRE,
} from './evaluation-fed-institutional.seed';

describe('EvaluationsService', () => {
  let service: EvaluationsService;
  const templates = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn(),
  };
  const criteria = {
    create: jest.fn((x) => x),
    save: jest.fn(),
    find: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    })),
  };
  const cycles = {
    findOne: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
  };
  const assignments = {
    findOne: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
  };
  const responses = {
    findOne: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
  };
  const users = {
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    find: jest.fn(),
  };
  const team = { assertSupervisorHasResponsable: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EvaluationsService,
        { provide: getRepositoryToken(EvaluationTemplate), useValue: templates },
        { provide: getRepositoryToken(EvaluationCriterion), useValue: criteria },
        { provide: getRepositoryToken(EvaluationCycle), useValue: cycles },
        { provide: getRepositoryToken(EvaluationAssignment), useValue: assignments },
        { provide: getRepositoryToken(EvaluationResponse), useValue: responses },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: TeamService, useValue: team },
      ],
    }).compile();
    service = module.get(EvaluationsService);
  });

  it('nextTemplateVersion returns 1 when no prior template', async () => {
    templates.find.mockResolvedValueOnce([]);
    await expect(service.nextTemplateVersion(FED_TEMPLATE_NOMBRE)).resolves.toBe(1);
  });

  it('nextTemplateVersion increments from latest row', async () => {
    templates.find.mockResolvedValueOnce([{ version: 2 }]);
    await expect(service.nextTemplateVersion(FED_TEMPLATE_NOMBRE)).resolves.toBe(3);
  });

  it('seedFedInstitutionalTemplate persists 12 criteria for direccion', async () => {
    const dir = { id: 'u1', rol: UserRole.DIRECCION } as User;
    templates.find.mockResolvedValueOnce([]);
    templates.save.mockResolvedValueOnce({
      id: 'tpl-1',
      nombre: FED_TEMPLATE_NOMBRE,
      version: 1,
    });
    criteria.save.mockResolvedValueOnce([]);
    templates.findOne.mockResolvedValueOnce({
      id: 'tpl-1',
      nombre: FED_TEMPLATE_NOMBRE,
      version: 1,
      criterios: [],
    });
    await service.seedFedInstitutionalTemplate(dir);
    expect(criteria.save).toHaveBeenCalled();
    const rows = criteria.save.mock.calls[0][0] as unknown[];
    expect(rows).toHaveLength(FED_INSTITUTIONAL_CRITERIA_SEED.length);
  });

  it('seedFedInstitutionalTemplate forbids responsable', async () => {
    const resp = { id: 'u2', rol: UserRole.RESPONSABLE } as User;
    await expect(service.seedFedInstitutionalTemplate(resp)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('resolvePeriodoMes defaults to first day of current UTC month', () => {
    const p = service.resolvePeriodoMes();
    expect(p).toMatch(/^\d{4}-\d{2}-01$/);
  });

  it('resolvePeriodoMes requires day 01', () => {
    expect(() => service.resolvePeriodoMes('2026-05-15')).toThrow();
  });

  it('listAssignmentsAsEvaluator filters activo for supervisor', async () => {
    assignments.find.mockResolvedValueOnce([]);
    await service.listAssignmentsAsEvaluator({
      id: 's1',
      rol: UserRole.SUPERVISOR,
    } as User);
    expect(assignments.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ activo: true, idEvaluador: 's1' }),
        relations: ['evaluado', 'ciclo', 'respuestas', 'respuestas.criterio'],
      }),
    );
  });

  it('listAssignmentsAsEvaluator superadmin incluirBajas omits activo filter', async () => {
    assignments.find.mockResolvedValueOnce([]);
    await service.listAssignmentsAsEvaluator(
      { id: 'a1', rol: UserRole.SUPERADMIN } as User,
      { incluirBajas: true },
    );
    const where = assignments.find.mock.calls[0][0].where as Record<
      string,
      unknown
    >;
    expect(where).not.toHaveProperty('activo');
    expect(where.idEvaluador).toBe('a1');
  });
});
