import { SetMetadata } from '@nestjs/common';
import {
  RequireTenantAccess,
  REQUIRE_TENANT_ACCESS_KEY,
} from './require-tenant.decorator';

// Mock SetMetadata
jest.mock('@nestjs/common', () => ({
  ...jest.requireActual('@nestjs/common'),
  SetMetadata: jest.fn(),
}));

describe('RequireTenantAccess Decorator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call SetMetadata with correct key and value', () => {
    const mockSetMetadataReturn = jest.fn();
    (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

    const result = RequireTenantAccess();

    expect(SetMetadata).toHaveBeenCalledWith(REQUIRE_TENANT_ACCESS_KEY, true);
    expect(result).toBe(mockSetMetadataReturn);
  });

  it('should export the correct metadata key', () => {
    expect(REQUIRE_TENANT_ACCESS_KEY).toBe('require-tenant-access');
  });

  it('should be usable as a decorator', () => {
    const mockSetMetadataReturn = jest.fn();
    (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

    class TestClass {
      @RequireTenantAccess()
      testMethod() {
        return 'test';
      }
    }

    expect(SetMetadata).toHaveBeenCalledWith(REQUIRE_TENANT_ACCESS_KEY, true);
  });

  it('should work with multiple decorators', () => {
    const mockSetMetadataReturn = jest.fn();
    (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

    class TestClass {
      @RequireTenantAccess()
      method1() {
        return 'method1';
      }

      @RequireTenantAccess()
      method2() {
        return 'method2';
      }
    }

    expect(SetMetadata).toHaveBeenCalledTimes(2);
    expect(SetMetadata).toHaveBeenCalledWith(REQUIRE_TENANT_ACCESS_KEY, true);
  });

  it('should be composable with other decorators', () => {
    const mockSetMetadataReturn = jest.fn();
    (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

    const OtherDecorator = () => SetMetadata('other-key', 'other-value');

    class TestClass {
      @RequireTenantAccess()
      @OtherDecorator()
      testMethod() {
        return 'test';
      }
    }

    expect(SetMetadata).toHaveBeenCalledWith(REQUIRE_TENANT_ACCESS_KEY, true);
    expect(SetMetadata).toHaveBeenCalledWith('other-key', 'other-value');
  });
});