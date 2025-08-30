import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Product, ProductStatus } from '../entities/product.entity';
import { InventoryItem } from '../entities/inventory-item.entity';
import { CreateProductDto } from '../dto/create-product.dto';
import { UpdateProductDto } from '../dto/update-product.dto';
import { ProductFilterDto } from '../dto/product-filter.dto';
import { TenantContextService } from '../../../common/tenant/services/tenant-context.service';
// import { TenantQueryBuilderService } from '../../../common/tenant/services/tenant-query-builder.service';

interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

interface ProductWithStock extends Product {
  availableStock: number | null;
}

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(InventoryItem)
    private readonly inventoryRepository: Repository<InventoryItem>,
    private readonly tenantContext: TenantContextService,
    // private readonly queryBuilder: TenantQueryBuilderService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(): Promise<Product[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    return this.productRepository.find({
      where: {
        organizationId: organizationId as any,
        companyId: companyId as any,
      } as any,
      relations: ['category', 'inventory', 'variants'],
    });
  }

  async findOne(id: string): Promise<Product | null> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();
    const cacheKey = this.getCacheKey(id);

    // Check cache first
    const cached = await this.cacheManager.get<Product>(cacheKey);
    if (cached) {
      return cached;
    }

    const product = await this.productRepository.findOne({
      where: {
        id,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['category', 'inventory', 'variants'],
    });

    if (product) {
      // Cache for 5 minutes
      await this.cacheManager.set(cacheKey, product, 300000);
    }

    return product;
  }

  async create(dto: CreateProductDto): Promise<Product> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    // Check for duplicate SKU
    const existing = await this.productRepository.findOne({
      where: {
        sku: dto.sku,
        companyId: companyId as any,
      },
    });

    if (existing) {
      throw new BadRequestException('SKU already exists');
    }

    return this.dataSource.transaction(async (manager) => {
      // Create product
      const product = manager.create(Product, {
        ...dto,
        organizationId: organizationId as any,
        companyId: companyId as any,
      });

      const savedProduct = await manager.save(Product, product);

      // Create inventory item if tracking inventory
      if (dto.trackInventory !== false) {
        const inventory = manager.create(InventoryItem, {
          productId: savedProduct.id,
          companyId: companyId as any,
          quantityAvailable: dto.initialStock || 0,
          quantityReserved: 0,
          quantityIncoming: 0,
        });

        await manager.save(InventoryItem, inventory);
        savedProduct.inventory = inventory;
      }

      return savedProduct;
    });
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const product = await this.productRepository.findOne({
      where: {
        id,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    // Check SKU uniqueness if updating SKU
    if (dto.sku && dto.sku !== product.sku) {
      const existing = await this.productRepository.findOne({
        where: {
          sku: dto.sku,
          companyId: companyId as any,
        },
      });

      if (existing) {
        throw new BadRequestException('SKU already exists');
      }
    }

    // Handle inventory tracking changes
    if (
      dto.trackInventory !== undefined &&
      dto.trackInventory !== product.trackInventory
    ) {
      if (dto.trackInventory) {
        // Create inventory item
        const existingInventory = await this.inventoryRepository.findOne({
          where: { productId: id },
        });

        if (!existingInventory) {
          const inventory = this.inventoryRepository.create({
            productId: id,
            companyId: companyId as any,
            quantityAvailable: 0,
            quantityReserved: 0,
            quantityIncoming: 0,
          });
          await this.inventoryRepository.save(inventory);
        }
      }
    }

    // Update product
    Object.assign(product, dto);
    const updatedProduct = await this.productRepository.save(product);

    // Invalidate cache
    const cacheKey = this.getCacheKey(id);
    await this.cacheManager.del(cacheKey);

    return updatedProduct;
  }

  async archive(id: string): Promise<Product> {
    return this.update(id, { status: ProductStatus.ARCHIVED });
  }

  async findByCategory(categoryId: string): Promise<Product[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const queryBuilder = this.productRepository.createQueryBuilder('product');

    queryBuilder
      .where('product.organizationId = :organizationId', { organizationId })
      .andWhere('product.companyId = :companyId', { companyId })
      .andWhere('product.categoryId = :categoryId', { categoryId })
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.inventory', 'inventory')
      .leftJoinAndSelect('product.variants', 'variants');

    return queryBuilder.getMany();
  }

  async findByPriceRange(
    minPrice: number,
    maxPrice: number,
  ): Promise<Product[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const queryBuilder = this.productRepository.createQueryBuilder('product');

    queryBuilder
      .where('product.organizationId = :organizationId', { organizationId })
      .andWhere('product.companyId = :companyId', { companyId })
      .andWhere('product.price BETWEEN :minPrice AND :maxPrice', {
        minPrice,
        maxPrice,
      })
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.inventory', 'inventory')
      .leftJoinAndSelect('product.variants', 'variants');

    return queryBuilder.getMany();
  }

  async search(searchTerm: string): Promise<Product[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const queryBuilder = this.productRepository.createQueryBuilder('product');

    queryBuilder
      .where('product.organizationId = :organizationId', { organizationId })
      .andWhere('product.companyId = :companyId', { companyId })
      .andWhere(
        '(product.name ILIKE :search OR product.description ILIKE :search)',
        {
          search: `%${searchTerm}%`,
        },
      )
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.inventory', 'inventory')
      .leftJoinAndSelect('product.variants', 'variants');

    return queryBuilder.getMany();
  }

  async findPaginated(
    page: number,
    limit: number,
    filter?: ProductFilterDto,
  ): Promise<PaginatedResult<Product>> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const queryBuilder = this.productRepository.createQueryBuilder('product');

    queryBuilder
      .where('product.organizationId = :organizationId', { organizationId })
      .andWhere('product.companyId = :companyId', { companyId })
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.inventory', 'inventory')
      .leftJoinAndSelect('product.variants', 'variants');

    // Apply filters
    if (filter) {
      if (filter.status) {
        queryBuilder.andWhere('product.status = :status', {
          status: filter.status,
        });
      }
      if (filter.categoryId) {
        queryBuilder.andWhere('product.categoryId = :categoryId', {
          categoryId: filter.categoryId,
        });
      }
      if (filter.search) {
        queryBuilder.andWhere(
          '(product.name ILIKE :search OR product.description ILIKE :search)',
          { search: `%${filter.search}%` },
        );
      }
      if (filter.minPrice !== undefined) {
        queryBuilder.andWhere('product.price >= :minPrice', {
          minPrice: filter.minPrice,
        });
      }
      if (filter.maxPrice !== undefined) {
        queryBuilder.andWhere('product.price <= :maxPrice', {
          maxPrice: filter.maxPrice,
        });
      }
    }

    const skip = (page - 1) * limit;
    queryBuilder.skip(skip).take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
    };
  }

  async findWithStock(): Promise<ProductWithStock[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const products = await this.productRepository.find({
      where: {
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['inventory'],
    });

    const inventory = await this.inventoryRepository.find({
      where: {
        companyId: companyId as any,
      },
    });

    const inventoryMap = new Map(inventory.map((inv) => [inv.productId, inv]));

    return products.map((product) => {
      const inv = inventoryMap.get(product.id);
      const availableStock =
        product.trackInventory && inv
          ? inv.quantityAvailable - inv.quantityReserved
          : null;

      return {
        ...product,
        availableStock,
      };
    });
  }

  async bulkCreate(productsData: CreateProductDto[]): Promise<Product[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    // Check for duplicate SKUs in the batch
    const skus = productsData.map((p) => p.sku);
    const uniqueSkus = new Set(skus);
    if (skus.length !== uniqueSkus.size) {
      throw new BadRequestException('Duplicate SKUs found in bulk import');
    }

    // Check for existing SKUs in database
    const existingProducts = await this.productRepository.find({
      where: skus.map((sku) => ({ sku, companyId: companyId as any })),
      select: ['sku'],
    });

    if (existingProducts.length > 0) {
      const existingSkus = existingProducts.map((p) => p.sku);
      throw new BadRequestException(
        `SKUs already exist: ${existingSkus.join(', ')}`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const products = productsData.map((data) =>
        manager.create(Product, {
          ...data,
          organizationId: organizationId as any,
          companyId: companyId as any,
        }),
      );

      const savedProducts = await manager.save(Product, products);

      // Create inventory items for products that track inventory
      const inventoryItems = savedProducts
        .filter((_p, index) => productsData[index].trackInventory !== false)
        .map((product, index) =>
          manager.create(InventoryItem, {
            productId: product.id,
            companyId: companyId as any,
            quantityAvailable: productsData[index].initialStock || 0,
            quantityReserved: 0,
            quantityIncoming: 0,
          }),
        );

      if (inventoryItems.length > 0) {
        await manager.save(InventoryItem, inventoryItems);
      }

      return savedProducts;
    });
  }

  private getCacheKey(productId: string): string {
    const companyId = this.tenantContext.getCompanyId();
    return `product:${companyId}:${productId}`;
  }
}
