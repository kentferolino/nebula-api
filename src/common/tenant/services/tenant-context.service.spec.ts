import { Test, TestingModule } from '@nestjs/testing';
import { TenantContextService } from './tenant-context.service';
import { TenantTestFactory } from '../../../../test/factories/tenant-test.factory';
import {
  ITenantContext,
  ISystemContext,
  OrganizationId,
  CompanyId,
  toOrganizationId,
  toCompanyId,
} from '../types/tenant-context.types';
import {
  TenantContextMissingException,
  InvalidTenantContextException,
} from '../types/tenant-errors.types';
import { UserRole } from '../../decorators/roles.decorator';

describe('TenantContextService', () => {
  let service: TenantContextService;
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [TenantContextService],
    }).compile();

    service = module.get<TenantContextService>(TenantContextService);
    TenantTestFactory.resetIdCounter();
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Context Management', () => {
    describe('setTenantContext', () => {
      it('should set a valid tenant context in async local storage', async () => {
        const context = TenantTestFactory.createTenantContext();

        await service.runWithTenantContext(context, async () => {
          service.setTenantContext(context);
          const currentContext = service.getTenantContext();
          expect(currentContext).toEqual(context);
        });
      });

      it('should update existing context when called within a context', async () => {
        const initialContext = TenantTestFactory.createTenantContext();
        const updatedContext = TenantTestFactory.createTenantContext({
          companyId: toCompanyId('comp-999'),
          role: UserRole.MANAGER,
        });

        await service.runWithTenantContext(initialContext, async () => {
          service.setTenantContext(updatedContext);
          const currentContext = service.getTenantContext();
          expect(currentContext.companyId).toBe(toCompanyId('comp-999'));
          expect(currentContext.role).toBe(UserRole.MANAGER);
        });
      });

      it('should throw InvalidTenantContextException for invalid context', async () => {
        const invalidContext = {
          type: 'invalid',
          organizationId: 'org-1',
        } as any;

        await service.runWithTenantContext(
          TenantTestFactory.createTenantContext(),
          async () => {
            expect(() => service.setTenantContext(invalidContext)).toThrow(
              InvalidTenantContextException,
            );
          },
        );
      });

      it('should not set context when no async storage exists', () => {
        const context = TenantTestFactory.createTenantContext();
        // Called outside of runWithTenantContext
        service.setTenantContext(context);
        expect(() => service.getTenantContext()).toThrow(
          TenantContextMissingException,
        );
      });
    });

    describe('setSystemContext', () => {
      it('should set a valid system context', async () => {
        const context = TenantTestFactory.createSystemContext();

        await service.runWithSystemContext(context, async () => {
          service.setSystemContext(context);
          const currentContext = service.getContext();
          expect(currentContext).toEqual(context);
        });
      });

      it('should throw InvalidTenantContextException for invalid system context', async () => {
        const invalidContext = {
          type: 'invalid',
          systemId: 'test',
        } as any;

        await service.runWithSystemContext(
          TenantTestFactory.createSystemContext(),
          async () => {
            expect(() => service.setSystemContext(invalidContext)).toThrow(
              InvalidTenantContextException,
            );
          },
        );
      });
    });

    describe('getTenantContext', () => {
      it('should return tenant context when available', async () => {
        const context = TenantTestFactory.createTenantContext();

        await service.runWithTenantContext(context, async () => {
          const retrievedContext = service.getTenantContext();
          expect(retrievedContext).toEqual(context);
        });
      });

      it('should throw TenantContextMissingException when no context exists', () => {
        expect(() => service.getTenantContext()).toThrow(
          TenantContextMissingException,
        );
      });

      it('should throw when system context with type=system is active', async () => {
        const systemContext: ISystemContext = {
          type: 'system',
          systemOperation: 'test',
        };

        await service.runWithSystemContext(systemContext, async () => {
          expect(() => service.getTenantContext()).toThrow(
            InvalidTenantContextException,
          );
        });
      });
    });

    describe('getContext', () => {
      it('should return tenant context when active', async () => {
        const context = TenantTestFactory.createTenantContext();

        await service.runWithTenantContext(context, async () => {
          const currentContext = service.getContext();
          expect(currentContext).toEqual(context);
        });
      });

      it('should return system context when active', async () => {
        const context = TenantTestFactory.createSystemContext();

        await service.runWithSystemContext(context, async () => {
          const currentContext = service.getContext();
          expect(currentContext).toEqual(context);
        });
      });

      it('should return undefined when no context exists', () => {
        const context = service.getContext();
        expect(context).toBeUndefined();
      });
    });

    describe('hasTenantContext', () => {
      it('should return true when tenant context exists', async () => {
        const context = TenantTestFactory.createTenantContext();

        await service.runWithTenantContext(context, async () => {
          expect(service.hasTenantContext()).toBe(true);
        });
      });

      it('should return false when system context exists', async () => {
        const context: ISystemContext = {
          type: 'system',
          systemOperation: 'test',
        };

        await service.runWithSystemContext(context, async () => {
          expect(service.hasTenantContext()).toBe(false);
        });
      });

      it('should return false when no context exists', () => {
        expect(service.hasTenantContext()).toBe(false);
      });
    });

    describe('hasSystemContext', () => {
      it('should return true only for system context', async () => {
        const tenantContext = TenantTestFactory.createTenantContext();
        const systemContext = TenantTestFactory.createSystemContext();

        await service.runWithSystemContext(systemContext, async () => {
          expect(service.hasSystemContext()).toBe(true);
        });

        await service.runWithTenantContext(tenantContext, async () => {
          expect(service.hasSystemContext()).toBe(false);
        });

        expect(service.hasSystemContext()).toBe(false);
      });
    });
  });

  describe('Async Execution', () => {
    describe('runWithTenantContext', () => {
      it('should execute callback with tenant context', async () => {
        const context = TenantTestFactory.createTenantContext();
        const result = await service.runWithTenantContext(context, async () => {
          const currentContext = service.getTenantContext();
          expect(currentContext).toEqual(context);
          return 'success';
        });

        expect(result).toBe('success');
      });

      it('should handle async callbacks', async () => {
        const context = TenantTestFactory.createTenantContext();
        const result = await service.runWithTenantContext(context, async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
          const currentContext = service.getTenantContext();
          expect(currentContext).toEqual(context);
          return 'async-success';
        });

        expect(result).toBe('async-success');
      });

      it('should maintain context isolation between runs', async () => {
        const context1 = TenantTestFactory.createTenantContext({
          organizationId: toOrganizationId('org-1'),
        });
        const context2 = TenantTestFactory.createTenantContext({
          organizationId: toOrganizationId('org-2'),
        });

        await service.runWithTenantContext(context1, async () => {
          const current = service.getTenantContext();
          expect(current.organizationId).toBe(toOrganizationId('org-1'));
        });

        await service.runWithTenantContext(context2, async () => {
          const current = service.getTenantContext();
          expect(current.organizationId).toBe(toOrganizationId('org-2'));
        });

        // No context outside of runs
        expect(() => service.getTenantContext()).toThrow(
          TenantContextMissingException,
        );
      });

      it('should handle errors in callback', async () => {
        const context = TenantTestFactory.createTenantContext();
        const error = new Error('Test error');

        await expect(
          service.runWithTenantContext(context, async () => {
            throw error;
          }),
        ).rejects.toThrow(error);

        // Context should be cleaned up after error
        expect(() => service.getTenantContext()).toThrow(
          TenantContextMissingException,
        );
      });

      it('should support nested context runs', async () => {
        const outerContext = TenantTestFactory.createTenantContext({
          organizationId: toOrganizationId('org-outer'),
        });
        const innerContext = TenantTestFactory.createTenantContext({
          organizationId: toOrganizationId('org-inner'),
        });

        await service.runWithTenantContext(outerContext, async () => {
          expect(service.getTenantContext().organizationId).toBe(
            toOrganizationId('org-outer'),
          );

          await service.runWithTenantContext(innerContext, async () => {
            expect(service.getTenantContext().organizationId).toBe(
              toOrganizationId('org-inner'),
            );
          });

          // Should restore outer context after inner completes
          expect(service.getTenantContext().organizationId).toBe(
            toOrganizationId('org-outer'),
          );
        });
      });
    });

    describe('runWithSystemContext', () => {
      it('should execute callback with system context', async () => {
        const context = TenantTestFactory.createSystemContext();
        const result = await service.runWithSystemContext(context, async () => {
          const currentContext = service.getContext();
          expect(currentContext).toEqual(context);
          return 'system-success';
        });

        expect(result).toBe('system-success');
      });

      it('should handle async callbacks', async () => {
        const context = TenantTestFactory.createSystemContext();
        const result = await service.runWithSystemContext(context, async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
          const currentContext = service.getContext();
          expect(currentContext).toEqual(context);
          return 'async-system-success';
        });

        expect(result).toBe('async-system-success');
      });

      it('should handle errors in callback', async () => {
        const context = TenantTestFactory.createSystemContext();
        const error = new Error('System error');

        await expect(
          service.runWithSystemContext(context, async () => {
            throw error;
          }),
        ).rejects.toThrow(error);

        // Context should be cleaned up after error
        expect(service.getContext()).toBeUndefined();
      });
    });

    describe('runWithoutContext', () => {
      it('should execute callback without any context', async () => {
        const tenantContext = TenantTestFactory.createTenantContext();

        await service.runWithTenantContext(tenantContext, async () => {
          expect(service.hasTenantContext()).toBe(true);

          const result = await service.runWithoutContext(async () => {
            expect(service.getContext()).toBeUndefined();
            return 'no-context';
          });

          expect(result).toBe('no-context');
          expect(service.hasTenantContext()).toBe(true);
        });
      });

      it('should handle async callbacks', async () => {
        const result = await service.runWithoutContext(async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
          expect(service.getContext()).toBeUndefined();
          return 'async-no-context';
        });

        expect(result).toBe('async-no-context');
      });
    });
  });

  describe('Context Helper Methods', () => {
    describe('getOrganizationId', () => {
      it('should return organization ID from tenant context', async () => {
        const context = TenantTestFactory.createTenantContext({
          organizationId: toOrganizationId('org-test'),
        });

        await service.runWithTenantContext(context, async () => {
          expect(service.getOrganizationId()).toBe('org-test');
        });
      });

      it('should return organization ID from system context with type=tenant', async () => {
        const context: ISystemContext = {
          type: 'tenant',
          organizationId: toOrganizationId('org-system'),
        };

        await service.runWithSystemContext(context, async () => {
          expect(service.getOrganizationId()).toBe('org-system');
        });
      });

      it('should return undefined when no context exists', () => {
        expect(service.getOrganizationId()).toBeUndefined();
      });
    });

    describe('getCompanyId', () => {
      it('should return company ID from tenant context', async () => {
        const context = TenantTestFactory.createTenantContext({
          companyId: toCompanyId('comp-test'),
        });

        await service.runWithTenantContext(context, async () => {
          expect(service.getCompanyId()).toBe('comp-test');
        });
      });

      it('should return company ID from system context with type=tenant', async () => {
        const context: ISystemContext = {
          type: 'tenant',
          companyId: toCompanyId('comp-system'),
        };

        await service.runWithSystemContext(context, async () => {
          expect(service.getCompanyId()).toBe('comp-system');
        });
      });

      it('should return undefined when no context exists', () => {
        expect(service.getCompanyId()).toBeUndefined();
      });
    });

    describe('getUserId', () => {
      it('should return user ID from tenant context', async () => {
        const context = TenantTestFactory.createTenantContext();

        await service.runWithTenantContext(context, async () => {
          const userId = service.getUserId();
          expect(userId).toBeDefined();
          expect(typeof userId).toBe('string');
        });
      });

      it('should return undefined when no context exists', () => {
        expect(service.getUserId()).toBeUndefined();
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent context operations', async () => {
      const contexts = Array.from({ length: 10 }, (_, i) =>
        TenantTestFactory.createTenantContext({
          organizationId: toOrganizationId(`org-${i}`),
        }),
      );

      const results = await Promise.all(
        contexts.map((context, index) =>
          service.runWithTenantContext(context, async () => {
            // Simulate async work
            await new Promise((resolve) =>
              setTimeout(resolve, Math.random() * 10),
            );
            const current = service.getTenantContext();
            return current.organizationId === toOrganizationId(`org-${index}`);
          }),
        ),
      );

      expect(results.every((r) => r === true)).toBe(true);
    });

    it('should handle rapid context switching', async () => {
      const context1 = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
      });
      const context2 = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-2'),
      });

      for (let i = 0; i < 100; i++) {
        const context = i % 2 === 0 ? context1 : context2;
        await service.runWithTenantContext(context, async () => {
          const current = service.getTenantContext();
          expect(current.organizationId).toBe(context.organizationId);
        });
      }
    });

    it('should maintain context through promise chains', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-chain'),
      });

      await service.runWithTenantContext(context, async () => {
        const result = await Promise.resolve()
          .then(() => {
            expect(service.getTenantContext().organizationId).toBe(
              toOrganizationId('org-chain'),
            );
            return 'step1';
          })
          .then(async (val) => {
            await new Promise((resolve) => setTimeout(resolve, 10));
            expect(service.getTenantContext().organizationId).toBe(
              toOrganizationId('org-chain'),
            );
            return `${val}-step2`;
          })
          .then((val) => {
            expect(service.getTenantContext().organizationId).toBe(
              toOrganizationId('org-chain'),
            );
            return `${val}-step3`;
          });

        expect(result).toBe('step1-step2-step3');
      });
    });
  });
});