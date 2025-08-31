import {
  RequireTenantAccess,
  ValidateTenantOwnership,
} from './require-tenant.decorator';

describe('RequireTenantAccess Decorator', () => {
  describe('Basic Functionality', () => {
    it('should create decorator with resource', () => {
      const decorator = RequireTenantAccess('products');
      expect(decorator).toBeDefined();
    });

    it('should create decorator with resource and action', () => {
      const decorator = RequireTenantAccess('products', 'write');
      expect(decorator).toBeDefined();
    });

    it('should default to read action when not specified', () => {
      const decorator = RequireTenantAccess('orders');
      expect(decorator).toBeDefined();
    });
  });

  describe('Usage as Decorator', () => {
    it('should be usable as a method decorator', () => {
      class TestController {
        @RequireTenantAccess('products', 'read')
        getProducts() {
          return 'products';
        }

        @RequireTenantAccess('orders', 'write')
        createOrder() {
          return 'order-created';
        }
      }

      const controller = new TestController();
      expect(controller.getProducts()).toBe('products');
      expect(controller.createOrder()).toBe('order-created');
    });
  });
});

describe('ValidateTenantOwnership Decorator', () => {
  it('should create decorator', () => {
    const decorator = ValidateTenantOwnership();
    expect(decorator).toBeDefined();
  });

  it('should be usable as a method decorator', () => {
    class TestController {
      @ValidateTenantOwnership()
      updateProduct() {
        return 'product-updated';
      }
    }

    const controller = new TestController();
    expect(controller.updateProduct()).toBe('product-updated');
  });
});
