import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder, DataSource } from 'typeorm';
import { ProductService } from '../../services/product.service';
import { Product } from '../../entities/product.entity';
import { InventoryItem } from '../../entities/inventory-item.entity';
import { TenantContextService } from '../../../../common/tenant/services/tenant-context.service';
import { TenantQueryBuilderService } from '../../../../common/tenant/services/tenant-query-builder.service';
import {
  ProductTestFactory,
  ProductStatus,
} from '../factories/product-test.factory';
import {
  toOrganizationId,
  toCompanyId,
} from '../../../../common/types/branded-types';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';

describe('ProductService', () => {
  let service: ProductService;
  let productRepository: jest.Mocked<Repository<Product>>;
  let inventoryRepository: jest.Mocked<Repository<InventoryItem>>;
  let tenantContext: jest.Mocked<TenantContextService>;
  let cacheManager: jest.Mocked<Cache>;
  let dataSource: jest.Mocked<DataSource>;

  beforeEach(async () => {
    productRepository = ProductTestFactory.createMockProductRepository();
    inventoryRepository = ProductTestFactory.createMockInventoryRepository();

    // Mock DataSource for transactions
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: any) => Promise<any>) => {
          const manager = {
            create: jest.fn().mockImplementation((entity: any, data: any) => {
              if (entity === Product) {
                if (Array.isArray(data)) {
                  return data.map((item) => productRepository.create(item));
                }
                const created = productRepository.create(data);
                return created;
              }
              if (entity === InventoryItem) {
                if (Array.isArray(data)) {
                  return data.map((item) => inventoryRepository.create(item));
                }
                const created = inventoryRepository.create(data);
                return created;
              }
              return data;
            }),
            save: jest
              .fn()
              .mockImplementation(async (entity: any, data: any) => {
                if (Array.isArray(data)) {
                  return Promise.resolve(data);
                }
                if (entity === Product) {
                  return productRepository.save(data as Product);
                }
                if (entity === InventoryItem) {
                  return inventoryRepository.save(data as InventoryItem);
                }
                return Promise.resolve(data);
              }),
            findOne: jest.fn(),
          };
          return cb(manager);
        }),
    } as unknown as jest.Mocked<DataSource>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductService,
        {
          provide: getRepositoryToken(Product),
          useValue: productRepository,
        },
        {
          provide: getRepositoryToken(InventoryItem),
          useValue: inventoryRepository,
        },
        {
          provide: TenantContextService,
          useValue: {
            getTenantContext: jest.fn(),
            getOrganizationId: jest.fn(),
            getCompanyId: jest.fn(),
          },
        },
        {
          provide: TenantQueryBuilderService,
          useValue: {
            createQueryBuilder: jest.fn(),
            applyTenantFilter: jest.fn(),
          },
        },
        {
          provide: CACHE_MANAGER,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
            reset: jest.fn(),
          },
        },
        {
          provide: DataSource,
          useValue: dataSource,
        },
      ],
    }).compile();

    service = module.get<ProductService>(ProductService);
    tenantContext = module.get(TenantContextService);
    cacheManager = module.get(CACHE_MANAGER);
  });

  describe('Tenant Isolation', () => {
    it('should only return products for current tenant', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const products = [
        ProductTestFactory.createProduct({ organizationId: orgId, companyId }),
        ProductTestFactory.createProduct({ organizationId: orgId, companyId }),
      ];

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);
      (productRepository.find as jest.Mock).mockResolvedValue(
        products as Product[],
      );

      const result = await service.findAll();

      expect(productRepository.find).toHaveBeenCalledWith({
        where: {
          organizationId: orgId,
          companyId,
        },
        relations: ['category', 'inventory', 'variants'],
      });
      expect(result).toHaveLength(2);
      expect(result[0].organizationId).toBe(orgId);
      expect(result[0].companyId).toBe(companyId);
    });

    it('should prevent cross-tenant product access', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      // const otherCompanyId = toCompanyId('comp-2');

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      // Create product in different company (not accessible)
      // const product = ProductTestFactory.createProduct({
      //   id: 'product-1',
      //   organizationId: orgId,
      //   companyId: otherCompanyId,
      // });

      (productRepository.findOne as jest.Mock).mockResolvedValue(null);

      const result = await service.findOne('product-1');

      expect(productRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: 'product-1',
          organizationId: orgId,
          companyId,
        },
        relations: ['category', 'inventory', 'variants'],
      });
      expect(result).toBeNull();
    });

    it('should apply company filter when creating products', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const createDto = {
        sku: 'NEW-PRODUCT',
        name: 'New Product',
        price: 99.99,
        status: ProductStatus.DRAFT,
      };

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const savedProduct = {
        ...createDto,
        id: 'product-new',
        organizationId: orgId,
        companyId,
      };

      (productRepository.create as jest.Mock).mockReturnValue(
        savedProduct as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue(
        savedProduct as Product,
      );

      const result = await service.create(createDto);

      expect(productRepository.create).toHaveBeenCalledWith({
        ...createDto,
        organizationId: orgId,
        companyId,
      });
      expect(result.organizationId).toBe(orgId);
      expect(result.companyId).toBe(companyId);
    });
  });

  describe('CRUD Operations', () => {
    it('should create product with valid data', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const createDto = {
        sku: 'NEW-SKU',
        name: 'New Product',
        description: 'Product description',
        price: 149.99,
        cost: 75.0,
        trackInventory: true,
      };

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const product = {
        ...createDto,
        id: 'product-new',
        organizationId: orgId,
        companyId,
      };
      const inventory = {
        id: 'inv-1',
        productId: 'product-new',
        companyId,
        quantityAvailable: 0,
        quantityReserved: 0,
        quantityIncoming: 0,
      };

      (productRepository.create as jest.Mock).mockReturnValue(
        product as any as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue(
        product as any as Product,
      );
      (inventoryRepository.create as jest.Mock).mockReturnValue(
        inventory as InventoryItem,
      );
      (inventoryRepository.save as jest.Mock).mockResolvedValue(
        inventory as InventoryItem,
      );

      const result = await service.create(createDto);

      expect(productRepository.save).toHaveBeenCalled();
      expect(result.sku).toBe(createDto.sku);
      expect(result.name).toBe(createDto.name);
      expect(result.price).toBe(createDto.price);
    });

    it('should reject duplicate SKUs within company', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const existingSku = 'EXISTING-SKU';

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      (productRepository.findOne as jest.Mock).mockResolvedValue({
        id: 'existing-product',
        sku: existingSku,
      } as Product);

      const createDto = {
        sku: existingSku,
        name: 'Duplicate Product',
        price: 99.99,
      };

      await expect(service.create(createDto)).rejects.toThrow(
        'SKU already exists',
      );

      expect(productRepository.findOne).toHaveBeenCalledWith({
        where: {
          sku: existingSku,
          companyId,
        },
      });
    });

    it('should update product maintaining tenant scope', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const productId = 'product-1';

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const existingProduct = ProductTestFactory.createProduct({
        id: productId,
        organizationId: orgId,
        companyId,
      });

      const updateDto = {
        name: 'Updated Name',
        price: 199.99,
      };

      (productRepository.findOne as jest.Mock).mockResolvedValue(
        existingProduct as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue({
        ...existingProduct,
        ...updateDto,
      } as Product);

      const result = await service.update(productId, updateDto);

      expect(productRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: productId,
          organizationId: orgId,
          companyId,
        },
      });
      expect(result.name).toBe(updateDto.name);
      expect(result.price).toBe(updateDto.price);
      expect(result.organizationId).toBe(orgId);
      expect(result.companyId).toBe(companyId);
    });

    it('should soft delete (archive) products', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const productId = 'product-1';

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const product = ProductTestFactory.createProduct({
        id: productId,
        organizationId: orgId,
        companyId,
        status: ProductStatus.ACTIVE,
      });

      (productRepository.findOne as jest.Mock).mockResolvedValue(
        product as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue({
        ...product,
        status: ProductStatus.ARCHIVED,
      } as Product);

      const result = await service.archive(productId);

      expect(result.status).toBe(ProductStatus.ARCHIVED);
      expect(productRepository.save).toHaveBeenCalledWith({
        ...product,
        status: ProductStatus.ARCHIVED,
      });
    });
  });

  describe('Search & Filter', () => {
    it('should filter by category', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const categoryId = 'category-1';

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<Product>;

      (productRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      await service.findByCategory(categoryId);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'product.categoryId = :categoryId',
        { categoryId },
      );
    });

    it('should filter by price range', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<Product>;

      (productRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      await service.findByPriceRange(50, 150);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'product.price BETWEEN :minPrice AND :maxPrice',
        { minPrice: 50, maxPrice: 150 },
      );
    });

    it('should search by name and description', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const searchTerm = 'laptop';

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<Product>;

      (productRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      await service.search(searchTerm);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        '(product.name ILIKE :search OR product.description ILIKE :search)',
        { search: `%${searchTerm}%` },
      );
    });

    it('should handle pagination correctly', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const page = 2;
      const limit = 10;

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 25]),
      } as unknown as SelectQueryBuilder<Product>;

      (productRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      const result = await service.findPaginated(page, limit);

      expect(mockQueryBuilder.skip).toHaveBeenCalledWith((page - 1) * limit);
      expect(mockQueryBuilder.take).toHaveBeenCalledWith(limit);
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('total', 25);
      expect(result).toHaveProperty('page', page);
      expect(result).toHaveProperty('limit', limit);
    });
  });

  describe('Inventory Integration', () => {
    it('should create inventory item with product', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const createDto = {
        sku: 'NEW-SKU',
        name: 'New Product',
        price: 99.99,
        trackInventory: true,
        initialStock: 100,
      };

      const product = {
        ...createDto,
        id: 'product-new',
        organizationId: orgId,
        companyId,
      };

      (productRepository.create as jest.Mock).mockReturnValue(
        product as any as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue(
        product as any as Product,
      );

      const inventory = {
        id: 'inv-1',
        productId: 'product-new',
        companyId,
        quantityAvailable: createDto.initialStock,
        quantityReserved: 0,
        quantityIncoming: 0,
      };

      (inventoryRepository.create as jest.Mock).mockReturnValue(
        inventory as InventoryItem,
      );
      (inventoryRepository.save as jest.Mock).mockResolvedValue(
        inventory as InventoryItem,
      );

      await service.create(createDto);

      expect(inventoryRepository.create).toHaveBeenCalledWith({
        productId: 'product-new',
        companyId,
        quantityAvailable: createDto.initialStock,
        quantityReserved: 0,
        quantityIncoming: 0,
      });
      expect(inventoryRepository.save).toHaveBeenCalled();
    });

    it('should update inventory on variant changes', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const productId = 'product-1';

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const product = ProductTestFactory.createProduct({
        id: productId,
        organizationId: orgId,
        companyId,
        trackInventory: false,
      });

      (productRepository.findOne as jest.Mock).mockResolvedValue(
        product as Product,
      );
      (inventoryRepository.findOne as jest.Mock).mockResolvedValue(null);

      const updateDto = {
        trackInventory: true,
      };

      (productRepository.save as jest.Mock).mockResolvedValue({
        ...product,
        ...updateDto,
      } as Product);

      const inventory = {
        id: 'inv-new',
        productId,
        companyId,
        quantityAvailable: 0,
        quantityReserved: 0,
        quantityIncoming: 0,
      };

      (inventoryRepository.create as jest.Mock).mockReturnValue(
        inventory as InventoryItem,
      );
      (inventoryRepository.save as jest.Mock).mockResolvedValue(
        inventory as InventoryItem,
      );

      await service.update(productId, updateDto);

      expect(inventoryRepository.create).toHaveBeenCalled();
      expect(inventoryRepository.save).toHaveBeenCalled();
    });

    it('should track stock levels accurately', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const products = [
        ProductTestFactory.createProduct({
          id: 'p1',
          organizationId: orgId,
          companyId,
          trackInventory: true,
        }),
        ProductTestFactory.createProduct({
          id: 'p2',
          organizationId: orgId,
          companyId,
          trackInventory: false,
        }),
      ];

      const inventory = [
        {
          productId: 'p1',
          quantityAvailable: 50,
          quantityReserved: 10,
        },
      ];

      (productRepository.find as jest.Mock).mockResolvedValue(
        products as Product[],
      );
      (inventoryRepository.find as jest.Mock).mockResolvedValue(
        inventory as InventoryItem[],
      );

      const result = await service.findWithStock();

      expect(result[0]).toHaveProperty('availableStock', 40); // 50 - 10
      expect(result[1]).toHaveProperty('availableStock', null); // Not tracking
    });
  });

  describe('Caching', () => {
    it('should cache frequently accessed products', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const productId = 'product-1';
      const cacheKey = `product:${companyId}:${productId}`;

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const product = ProductTestFactory.createProduct({
        id: productId,
        organizationId: orgId,
        companyId,
      });

      cacheManager.get.mockResolvedValue(null);
      (productRepository.findOne as jest.Mock).mockResolvedValue(
        product as Product,
      );

      await service.findOne(productId);

      expect(cacheManager.get).toHaveBeenCalledWith(cacheKey);
      expect(cacheManager.set).toHaveBeenCalledWith(
        cacheKey,
        product,
        300000, // 5 minutes
      );
    });

    it('should invalidate cache on product update', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');
      const productId = 'product-1';
      const cacheKey = `product:${companyId}:${productId}`;

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const product = ProductTestFactory.createProduct({
        id: productId,
        organizationId: orgId,
        companyId,
      });

      (productRepository.findOne as jest.Mock).mockResolvedValue(
        product as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue(
        product as Product,
      );

      await service.update(productId, { name: 'Updated' });

      expect(cacheManager.del).toHaveBeenCalledWith(cacheKey);
    });
  });

  describe('Bulk Operations', () => {
    it('should handle bulk product import', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const productsData = [
        { sku: 'BULK-1', name: 'Product 1', price: 99.99 },
        { sku: 'BULK-2', name: 'Product 2', price: 149.99 },
        { sku: 'BULK-3', name: 'Product 3', price: 199.99 },
      ];

      const products = productsData.map((data, index) => ({
        ...data,
        id: `product-bulk-${index}`,
        organizationId: orgId,
        companyId,
      }));

      // Mock for bulk SKU check - no existing products found
      (productRepository.find as jest.Mock).mockResolvedValue([]);

      (productRepository.create as jest.Mock).mockImplementation(
        (data) => data as Product,
      );
      (productRepository.save as jest.Mock).mockResolvedValue(
        products as Product[],
      );

      const result = await service.bulkCreate(productsData);

      expect(dataSource.transaction).toHaveBeenCalled();
      expect(productRepository.create).toHaveBeenCalled();
      expect(result).toHaveLength(3);
    });

    it('should validate SKU uniqueness in bulk operations', async () => {
      const orgId = toOrganizationId('org-1');
      const companyId = toCompanyId('comp-1');

      tenantContext.getOrganizationId.mockReturnValue(orgId);
      tenantContext.getCompanyId.mockReturnValue(companyId);

      const productsData = [
        { sku: 'DUPLICATE', name: 'Product 1', price: 99.99 },
        { sku: 'DUPLICATE', name: 'Product 2', price: 149.99 },
      ];

      await expect(service.bulkCreate(productsData)).rejects.toThrow(
        'Duplicate SKUs found in bulk import',
      );
    });
  });
});
