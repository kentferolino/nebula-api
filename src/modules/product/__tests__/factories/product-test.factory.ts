import { Repository } from 'typeorm';
import {
  OrganizationId,
  CompanyId,
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../../../../common/types/branded-types';
import { ITenantContext } from '../../../../common/tenant/interfaces/tenant-context.interface';
import { UserRole } from '../../../../common/decorators/roles.decorator';

export enum ProductStatus {
  ACTIVE = 'active',
  DRAFT = 'draft',
  ARCHIVED = 'archived',
}

export interface Product {
  id: string;
  organizationId: OrganizationId;
  companyId: CompanyId;
  sku: string;
  name: string;
  description?: string;
  categoryId?: string;
  price: number;
  compareAtPrice?: number;
  cost?: number;
  taxRate: number;
  weight?: number;
  weightUnit: string;
  trackInventory: boolean;
  allowBackorder: boolean;
  status: ProductStatus;
  images: string[];
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Category {
  id: string;
  organizationId: OrganizationId;
  companyId: CompanyId;
  parentId?: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductVariant {
  id: string;
  productId: string;
  companyId: CompanyId;
  sku: string;
  name?: string;
  options: Record<string, string>;
  price?: number;
  compareAtPrice?: number;
  cost?: number;
  weight?: number;
  imageUrl?: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface InventoryItem {
  id: string;
  productId?: string;
  variantId?: string;
  companyId: CompanyId;
  quantityAvailable: number;
  quantityReserved: number;
  quantityIncoming: number;
  reorderPoint?: number;
  reorderQuantity?: number;
  updatedAt: Date;
}

export class ProductTestFactory {
  private static idCounter = 1;

  static resetIdCounter(): void {
    this.idCounter = 1;
  }

  static createProduct(overrides?: Partial<Product>): Product {
    const id = overrides?.id || `product-${this.idCounter++}`;
    const now = new Date();

    return {
      id,
      organizationId: toOrganizationId('org-1'),
      companyId: toCompanyId('comp-1'),
      sku: `SKU-${id}`,
      name: `Product ${id}`,
      description: `Description for ${id}`,
      price: 99.99,
      compareAtPrice: 129.99,
      cost: 50.0,
      taxRate: 0,
      weight: 1.5,
      weightUnit: 'kg',
      trackInventory: true,
      allowBackorder: false,
      status: ProductStatus.ACTIVE,
      images: [],
      metadata: {},
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  static createCategory(overrides?: Partial<Category>): Category {
    const id = overrides?.id || `category-${this.idCounter++}`;
    const now = new Date();

    return {
      id,
      organizationId: toOrganizationId('org-1'),
      companyId: toCompanyId('comp-1'),
      name: `Category ${id}`,
      slug: `category-${id}`,
      description: `Description for category ${id}`,
      displayOrder: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  static createProductVariant(
    overrides?: Partial<ProductVariant>,
  ): ProductVariant {
    const id = overrides?.id || `variant-${this.idCounter++}`;
    const now = new Date();

    return {
      id,
      productId: overrides?.productId || 'product-1',
      companyId: toCompanyId('comp-1'),
      sku: `SKU-VARIANT-${id}`,
      name: `Variant ${id}`,
      options: { size: 'M', color: 'Blue' },
      price: 99.99,
      compareAtPrice: 129.99,
      cost: 50.0,
      weight: 1.5,
      position: 0,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  static createInventoryItem(
    overrides?: Partial<InventoryItem>,
  ): InventoryItem {
    const id = overrides?.id || `inventory-${this.idCounter++}`;

    return {
      id,
      productId: overrides?.productId || 'product-1',
      companyId: toCompanyId('comp-1'),
      quantityAvailable: 100,
      quantityReserved: 0,
      quantityIncoming: 0,
      reorderPoint: 10,
      reorderQuantity: 50,
      updatedAt: new Date(),
      ...overrides,
    };
  }

  static createTenantContext(
    overrides?: Partial<ITenantContext>,
  ): ITenantContext {
    return {
      organizationId: toOrganizationId('org-1'),
      companyId: toCompanyId('comp-1'),
      userId: toUserId('user-1'),
      role: UserRole.COMPANY_USER,
      ...overrides,
    };
  }

  static createMockProductRepository<T = Product>(): jest.Mocked<
    Repository<T>
  > {
    const mockQueryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getOne: jest.fn().mockResolvedValue(null),
      getCount: jest.fn().mockResolvedValue(0),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      getRawMany: jest.fn().mockResolvedValue([]),
      getRawOne: jest.fn().mockResolvedValue(null),
      execute: jest.fn().mockResolvedValue({ affected: 0 }),
      delete: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
    };

    return {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      findOneBy: jest.fn().mockResolvedValue(null),
      findAndCount: jest.fn().mockResolvedValue([[], 0]),
      save: jest.fn().mockImplementation((entity) => Promise.resolve(entity)),
      remove: jest.fn().mockImplementation((entity) => Promise.resolve(entity)),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((entity: any) => entity as T),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
      merge: jest
        .fn()
        .mockImplementation((target: T, ...sources: Partial<T>[]) =>
          Object.assign(target, ...sources),
        ),
      preload: jest.fn().mockResolvedValue(null),
      query: jest.fn().mockResolvedValue([]),
      clear: jest.fn().mockResolvedValue(undefined),
      increment: jest.fn().mockResolvedValue({ affected: 1 }),
      decrement: jest.fn().mockResolvedValue({ affected: 1 }),
    } as jest.Mocked<Repository<T>>;
  }

  static createMockCategoryRepository(): jest.Mocked<Repository<Category>> {
    return this.createMockProductRepository<Category>();
  }

  static createMockInventoryRepository(): jest.Mocked<
    Repository<InventoryItem>
  > {
    return this.createMockProductRepository<InventoryItem>();
  }

  static createMockVariantRepository(): jest.Mocked<
    Repository<ProductVariant>
  > {
    return this.createMockProductRepository<ProductVariant>();
  }

  static createProductWithVariants(variantCount = 3): {
    product: Product;
    variants: ProductVariant[];
    inventory: InventoryItem[];
  } {
    const product = this.createProduct();
    const variants: ProductVariant[] = [];
    const inventory: InventoryItem[] = [];

    for (let i = 0; i < variantCount; i++) {
      const variant = this.createProductVariant({
        productId: product.id,
        options: {
          size: ['S', 'M', 'L'][i] || 'M',
          color: ['Red', 'Blue', 'Green'][i] || 'Blue',
        },
        position: i,
      });
      variants.push(variant);

      const inventoryItem = this.createInventoryItem({
        variantId: variant.id,
        productId: undefined,
        quantityAvailable: 50 + i * 10,
      });
      inventory.push(inventoryItem);
    }

    return { product, variants, inventory };
  }

  static createCategoryHierarchy(depth = 3): Category[] {
    const categories: Category[] = [];
    let parentId: string | undefined;

    for (let i = 0; i < depth; i++) {
      const category = this.createCategory({
        parentId,
        name: `Level ${i + 1} Category`,
        slug: `level-${i + 1}-category`,
        displayOrder: i,
      });
      categories.push(category);
      parentId = category.id;
    }

    return categories;
  }

  static createProductsInCategory(
    categoryId: string,
    count = 5,
  ): { products: Product[]; inventory: InventoryItem[] } {
    const products: Product[] = [];
    const inventory: InventoryItem[] = [];

    for (let i = 0; i < count; i++) {
      const product = this.createProduct({
        categoryId,
        name: `Product in Category ${i + 1}`,
        price: 50 + i * 10,
      });
      products.push(product);

      const inventoryItem = this.createInventoryItem({
        productId: product.id,
        quantityAvailable: 100 - i * 10,
      });
      inventory.push(inventoryItem);
    }

    return { products, inventory };
  }
}
