import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CartConfigService } from './cart-config.service';

describe('CartConfigService', () => {
  let service: CartConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartConfigService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              const config: Record<string, any> = {
                CART_EXPIRY_DAYS: 7,
                DEFAULT_TAX_RATE: 0.08,
                DEFAULT_SHIPPING_RATE: 10,
                SESSION_CACHE_TTL: 604800,
                MAX_ITEMS_PER_CART: 100,
                MAX_QUANTITY_PER_ITEM: 999,
                RESERVATION_TTL_MINUTES: 15,
                ABANDONED_CART_THRESHOLD_HOURS: 24,
                ENABLE_CART_AUTO_MERGE: true,
                ENABLE_PRICE_TRACKING: true,
                ENABLE_INVENTORY_RESERVATION: true,
              };
              return config[key] ?? defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<CartConfigService>(CartConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get', () => {
    it('should return cart expiry days', () => {
      expect(service.get('cartExpiryDays')).toBe(7);
    });

    it('should return default tax rate', () => {
      expect(service.get('defaultTaxRate')).toBe(0.08);
    });

    it('should return max items per cart', () => {
      expect(service.get('maxItemsPerCart')).toBe(100);
    });
  });

  describe('getAll', () => {
    it('should return all configuration values', () => {
      const config = service.getAll();
      expect(config).toMatchObject({
        cartExpiryDays: 7,
        defaultTaxRate: 0.08,
        defaultShippingRate: 10,
        maxItemsPerCart: 100,
        maxQuantityPerItem: 999,
      });
    });

    it('should return frozen configuration object', () => {
      const config = service.getAll();
      expect(Object.isFrozen(config)).toBe(true);
    });
  });

  describe('isFeatureEnabled', () => {
    it('should return true for enabled auto merge', () => {
      expect(service.isFeatureEnabled('autoMerge')).toBe(true);
    });

    it('should return true for enabled price tracking', () => {
      expect(service.isFeatureEnabled('priceTracking')).toBe(true);
    });

    it('should return true for enabled inventory reservation', () => {
      expect(service.isFeatureEnabled('inventoryReservation')).toBe(true);
    });
  });

  describe('getCartExpiryDate', () => {
    it('should return expiry date 7 days from now', () => {
      const now = new Date();
      const expiryDate = service.getCartExpiryDate();
      const daysDiff = Math.round(
        (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      expect(daysDiff).toBe(7);
    });
  });

  describe('getReservationTTLSeconds', () => {
    it('should return reservation TTL in seconds', () => {
      expect(service.getReservationTTLSeconds()).toBe(15 * 60); // 15 minutes in seconds
    });
  });

  describe('isCartAbandoned', () => {
    it('should return false for recent cart', () => {
      const recentDate = new Date();
      expect(service.isCartAbandoned(recentDate)).toBe(false);
    });

    it('should return true for old cart', () => {
      const oldDate = new Date();
      oldDate.setHours(oldDate.getHours() - 25); // 25 hours ago
      expect(service.isCartAbandoned(oldDate)).toBe(true);
    });
  });

  describe('validateItemQuantity', () => {
    it('should validate positive quantity', () => {
      const result = service.validateItemQuantity(5);
      expect(result.valid).toBe(true);
      expect(result.message).toBeUndefined();
    });

    it('should reject zero quantity', () => {
      const result = service.validateItemQuantity(0);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('greater than 0');
    });

    it('should reject negative quantity', () => {
      const result = service.validateItemQuantity(-1);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('greater than 0');
    });

    it('should reject quantity exceeding maximum', () => {
      const result = service.validateItemQuantity(1000);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('exceeds maximum');
    });
  });

  describe('validateCartSize', () => {
    it('should validate cart size within limit', () => {
      const result = service.validateCartSize(50);
      expect(result.valid).toBe(true);
      expect(result.message).toBeUndefined();
    });

    it('should reject cart size at limit', () => {
      const result = service.validateCartSize(100);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('cannot exceed');
    });

    it('should reject cart size exceeding limit', () => {
      const result = service.validateCartSize(101);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('cannot exceed');
    });
  });

  describe('getConfigSummary', () => {
    it('should return formatted configuration summary', () => {
      const summary = service.getConfigSummary();
      expect(typeof summary).toBe('string');
      const parsed = JSON.parse(summary);
      expect(parsed).toHaveProperty('cartExpiryDays');
      expect(parsed).toHaveProperty('defaultTaxRate');
    });
  });
});
