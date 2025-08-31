import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../entities/category.entity';
import { Product } from '../entities/product.entity';
import { CreateCategoryDto } from '../dto/create-category.dto';
import { TenantContextService } from '../../../common/tenant/services/tenant-context.service';

export interface CategoryTree extends Category {
  children: CategoryTree[];
  productCount?: number;
}

export type UpdateCategoryDto = Partial<CreateCategoryDto>;

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly tenantContext: TenantContextService,
  ) {}

  async create(dto: CreateCategoryDto): Promise<Category> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    // Check for duplicate slug
    const existing = await this.categoryRepository.findOne({
      where: {
        slug: dto.slug,
        companyId: companyId as any,
      },
    });

    if (existing) {
      throw new ConflictException('Category with this slug already exists');
    }

    // Validate parent if provided
    if (dto.parentId) {
      const parent = await this.categoryRepository.findOne({
        where: {
          id: dto.parentId,
          companyId: companyId as any,
        },
      });

      if (!parent) {
        throw new NotFoundException('Parent category not found');
      }

      // Check for circular reference (new category doesn't have an ID yet)
      // So we just need to validate the parent exists (already done above)
    }

    const category = this.categoryRepository.create({
      ...dto,
      organizationId: organizationId as any,
      companyId: companyId as any,
    });

    return this.categoryRepository.save(category);
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const category = await this.categoryRepository.findOne({
      where: {
        id,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    // Check slug uniqueness if updating
    if (dto.slug && dto.slug !== category.slug) {
      const existing = await this.categoryRepository.findOne({
        where: {
          slug: dto.slug,
          companyId: companyId as any,
        },
      });

      if (existing) {
        throw new ConflictException('Category with this slug already exists');
      }
    }

    // Validate parent change
    if (dto.parentId !== undefined && dto.parentId !== category.parentId) {
      if (dto.parentId) {
        // Check if new parent exists
        const parent = await this.categoryRepository.findOne({
          where: {
            id: dto.parentId,
            companyId: companyId as any,
          },
        });

        if (!parent) {
          throw new NotFoundException('Parent category not found');
        }

        // Prevent setting self as parent
        if (dto.parentId === id) {
          throw new BadRequestException('Category cannot be its own parent');
        }

        // Check for circular reference
        await this.validateHierarchy(id, dto.parentId);
      }
    }

    Object.assign(category, dto);
    return this.categoryRepository.save(category);
  }

  async findAll(): Promise<Category[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    return this.categoryRepository.find({
      where: {
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['parent', 'children'],
      order: {
        displayOrder: 'ASC',
        name: 'ASC',
      },
    });
  }

  async findOne(id: string): Promise<Category | null> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    return this.categoryRepository.findOne({
      where: {
        id,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['parent', 'children', 'products'],
    });
  }

  async findBySlug(slug: string): Promise<Category | null> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    return this.categoryRepository.findOne({
      where: {
        slug,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['parent', 'children', 'products'],
    });
  }

  async delete(id: string): Promise<void> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const category = await this.categoryRepository.findOne({
      where: {
        id,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['children', 'products'],
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    // Check if category has children
    if (category.children && category.children.length > 0) {
      throw new BadRequestException(
        'Cannot delete category with subcategories',
      );
    }

    // Check if category has products
    const productCount = await this.productRepository.count({
      where: {
        categoryId: id,
        companyId: companyId as any,
      },
    });

    if (productCount > 0) {
      throw new BadRequestException(
        'Cannot delete category with products. Please reassign or delete products first.',
      );
    }

    await this.categoryRepository.remove(category);
  }

  async getTree(parentId?: string): Promise<CategoryTree[]> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const categories = await this.categoryRepository.find({
      where: {
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
      relations: ['children'],
      order: {
        displayOrder: 'ASC',
        name: 'ASC',
      },
    });

    return this.buildCategoryTree(categories, parentId || null);
  }

  async getProductCount(categoryId: string): Promise<number> {
    const companyId = this.tenantContext.getCompanyId();

    const category = await this.categoryRepository.findOne({
      where: {
        id: categoryId,
        companyId: companyId as any,
      },
      relations: ['children'],
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    // Get all category IDs (including subcategories)
    const categoryIds = await this.getAllCategoryIds(categoryId);

    return this.productRepository.count({
      where: categoryIds.map((catId) => ({
        categoryId: catId,
        companyId: companyId as any,
      })),
    });
  }

  async generateSlug(name: string): Promise<string> {
    const companyId = this.tenantContext.getCompanyId();

    // Basic slug generation
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    // Check uniqueness and add suffix if needed
    let suffix = 0;
    let finalSlug = slug;

    while (true) {
      const existing = await this.categoryRepository.findOne({
        where: {
          slug: finalSlug,
          companyId: companyId as any,
        },
      });

      if (!existing) {
        break;
      }

      suffix++;
      finalSlug = `${slug}-${suffix}`;
    }

    return finalSlug;
  }

  async validateHierarchy(
    categoryId: string,
    newParentId: string,
  ): Promise<void> {
    if (categoryId === newParentId) {
      throw new BadRequestException('Category cannot be its own parent');
    }

    // Check if newParentId is a descendant of categoryId
    const descendants = await this.getAllDescendantIds(categoryId);
    if (descendants.includes(newParentId)) {
      throw new BadRequestException(
        'Circular reference detected in category hierarchy',
      );
    }
  }

  private buildCategoryTree(
    categories: Category[],
    parentId: string | null,
  ): CategoryTree[] {
    const map = new Map<string, CategoryTree>();
    const roots: CategoryTree[] = [];

    // First pass: create map with all categories
    categories.forEach((cat) => {
      map.set(cat.id, { ...cat, children: [] } as CategoryTree);
    });

    // Second pass: build tree structure
    categories.forEach((cat) => {
      const node = map.get(cat.id)!;

      if (cat.parentId === parentId) {
        roots.push(node);
      } else if (cat.parentId && map.has(cat.parentId)) {
        const parent = map.get(cat.parentId)!;
        parent.children.push(node);
      }
    });

    return roots;
  }

  private async getAllCategoryIds(categoryId: string): Promise<string[]> {
    const companyId = this.tenantContext.getCompanyId();
    const ids = [categoryId];

    const children = await this.categoryRepository.find({
      where: {
        parentId: categoryId,
        companyId: companyId as any,
      },
      select: ['id'],
    });

    for (const child of children) {
      const childIds = await this.getAllCategoryIds(child.id);
      ids.push(...childIds);
    }

    return ids;
  }

  private async getAllDescendantIds(categoryId: string): Promise<string[]> {
    const companyId = this.tenantContext.getCompanyId();
    const descendants: string[] = [];

    const children = await this.categoryRepository.find({
      where: {
        parentId: categoryId,
        companyId: companyId as any,
      },
      select: ['id'],
    });

    for (const child of children) {
      descendants.push(child.id);
      const childDescendants = await this.getAllDescendantIds(child.id);
      descendants.push(...childDescendants);
    }

    return descendants;
  }

  async moveCategory(
    categoryId: string,
    newParentId: string | null,
    newDisplayOrder?: number,
  ): Promise<Category> {
    const organizationId = this.tenantContext.getOrganizationId();
    const companyId = this.tenantContext.getCompanyId();

    const category = await this.categoryRepository.findOne({
      where: {
        id: categoryId,
        organizationId: organizationId as any,
        companyId: companyId as any,
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (newParentId) {
      await this.validateHierarchy(categoryId, newParentId);
    }

    category.parentId = newParentId || undefined;
    if (newDisplayOrder !== undefined) {
      category.displayOrder = newDisplayOrder;
    }

    return this.categoryRepository.save(category);
  }
}
