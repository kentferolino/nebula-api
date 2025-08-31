import { TenantScope, TenantScopeOptions } from './tenant-scope.decorator';

describe('TenantScope Decorator', () => {
  describe('Basic Functionality', () => {
    it('should create decorator with default options', () => {
      const decorator = TenantScope();
      expect(decorator).toBeDefined();
    });

    it('should accept custom options', () => {
      const options: TenantScopeOptions = {
        requireCompany: false,
        allowCrossOrganization: true,
      };
      const decorator = TenantScope(options);
      expect(decorator).toBeDefined();
    });
  });

  describe('Option Combinations', () => {
    it('should handle requireCompany option', () => {
      const decorator = TenantScope({ requireCompany: false });
      expect(decorator).toBeDefined();
    });

    it('should handle allowCrossOrganization option', () => {
      const decorator = TenantScope({ allowCrossOrganization: true });
      expect(decorator).toBeDefined();
    });

    it('should handle both options', () => {
      const decorator = TenantScope({
        requireCompany: true,
        allowCrossOrganization: false,
      });
      expect(decorator).toBeDefined();
    });
  });

  describe('Usage as Decorator', () => {
    it('should be usable as a method decorator', () => {
      class TestController {
        @TenantScope({ requireCompany: true })
        getCompanyData() {
          return 'company-data';
        }
      }

      const controller = new TestController();
      expect(controller.getCompanyData()).toBe('company-data');
    });

    it('should be usable as a class decorator', () => {
      @TenantScope({ allowCrossOrganization: false })
      class TestController {
        getData() {
          return 'data';
        }
      }

      const controller = new TestController();
      expect(controller.getData()).toBe('data');
    });
  });
});
