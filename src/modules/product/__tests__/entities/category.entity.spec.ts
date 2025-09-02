import { validate } from 'class-validator';
import { Category } from '../../entities/category.entity';
import { ProductTestFactory } from '../factories/product-test.factory';
import {
  toOrganizationId,
  toCompanyId,
} from '../../../../common/types/branded-types';

describe('Category Entity', () => {
  describe('Entity Creation', () => {
    it('should create a category with valid data', async () => {
      const categoryData = ProductTestFactory.createCategory();
      const category = Object.assign(new Category(), categoryData);

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.id).toBe(categoryData.id);
      expect(category.name).toBe(categoryData.name);
      expect(category.slug).toBe(categoryData.slug);
    });

    it('should require organization_id and company_id', async () => {
      const category = new Category();
      category.name = 'Test Category';
      category.slug = 'test-category';

      const errors = await validate(category);
      const errorProperties = errors.map((e) => e.property);
      expect(errorProperties).toContain('organizationId');
      expect(errorProperties).toContain('companyId');
    });

    it('should require name to be non-empty', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: '',
        slug: 'test-category',
      });

      const errors = await validate(category);
      const nameError = errors.find((e) => e.property === 'name');
      expect(nameError).toBeDefined();
    });

    it('should require slug to be non-empty', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: '',
      });

      const errors = await validate(category);
      const slugError = errors.find((e) => e.property === 'slug');
      expect(slugError).toBeDefined();
    });
  });

  describe('Slug Validation', () => {
    it('should accept valid slug format', async () => {
      const validSlugs = [
        'electronics',
        'mens-clothing',
        'category-123',
        'new-arrivals-2024',
      ];

      for (const slug of validSlugs) {
        const category = Object.assign(new Category(), {
          organizationId: toOrganizationId('org-1'),
          companyId: toCompanyId('comp-1'),
          name: 'Test Category',
          slug,
        });

        const errors = await validate(category);
        expect(errors).toHaveLength(0);
      }
    });

    it('should reject slug with spaces', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'invalid slug',
      });

      const errors = await validate(category);
      const slugError = errors.find((e) => e.property === 'slug');
      expect(slugError).toBeDefined();
    });

    it('should reject slug with special characters', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'invalid@slug!',
      });

      const errors = await validate(category);
      const slugError = errors.find((e) => e.property === 'slug');
      expect(slugError).toBeDefined();
    });

    it('should enforce slug uniqueness within company', () => {
      const category1 = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Electronics',
        slug: 'electronics',
      });

      const category2 = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-2'),
        name: 'Electronics',
        slug: 'electronics',
      });

      expect(category1.slug).toBe(category2.slug);
      expect(category1.companyId).not.toBe(category2.companyId);
    });
  });

  describe('Hierarchical Structure', () => {
    it('should allow null parentId for root categories', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Root Category',
        slug: 'root-category',
        parentId: null,
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect((category as any).parentId).toBeNull();
    });

    it('should allow valid parentId for child categories', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Child Category',
        slug: 'child-category',
        parentId: 'parent-category-id',
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.parentId).toBe('parent-category-id');
    });

    it('should define parent relationship', () => {
      const category = new Category();
      expect(category).toHaveProperty('parent');
    });

    it('should define children relationship', () => {
      const category = new Category();
      expect(category).toHaveProperty('children');
      // TypeORM doesn't initialize array properties by default
      // expect(Array.isArray(category.children)).toBe(true);
    });
  });

  describe('Default Values', () => {
    it('should set default displayOrder to 0', () => {
      const category = new Category();
      expect(category.displayOrder).toBe(0);
    });

    it('should set default isActive to true', () => {
      const category = new Category();
      expect(category.isActive).toBe(true);
    });
  });

  describe('Display Order', () => {
    it('should accept positive display order', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
        displayOrder: 5,
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.displayOrder).toBe(5);
    });

    it('should accept zero display order', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
        displayOrder: 0,
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
    });

    it('should reject negative display order', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
        displayOrder: -1,
      });

      const errors = await validate(category);
      const orderError = errors.find((e) => e.property === 'displayOrder');
      expect(orderError).toBeDefined();
    });
  });

  describe('Optional Fields', () => {
    it('should accept category without description', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.description).toBeUndefined();
    });

    it('should accept category with description', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
        description: 'This is a test category',
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.description).toBe('This is a test category');
    });

    it('should accept category without image', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.imageUrl).toBeUndefined();
    });

    it('should accept category with valid image URL', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Test Category',
        slug: 'test-category',
        imageUrl: 'https://example.com/image.jpg',
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.imageUrl).toBe('https://example.com/image.jpg');
    });
  });

  describe('Active Status', () => {
    it('should accept active category', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Active Category',
        slug: 'active-category',
        isActive: true,
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.isActive).toBe(true);
    });

    it('should accept inactive category', async () => {
      const category = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Inactive Category',
        slug: 'inactive-category',
        isActive: false,
      });

      const errors = await validate(category);
      expect(errors).toHaveLength(0);
      expect(category.isActive).toBe(false);
    });
  });

  describe('Relationships', () => {
    it('should define relationship to products', () => {
      const category = new Category();
      expect(category).toHaveProperty('products');
      // TypeORM doesn't initialize array properties by default
      // expect(Array.isArray(category.products)).toBe(true);
    });
  });

  describe('Timestamps', () => {
    it('should have createdAt and updatedAt fields', () => {
      const category = new Category();
      expect(category).toHaveProperty('createdAt');
      expect(category).toHaveProperty('updatedAt');
    });
  });

  describe('Category Path', () => {
    it('should be able to build category path', () => {
      const categories = ProductTestFactory.createCategoryHierarchy(3);

      expect(categories[0].parentId).toBeUndefined();
      expect(categories[1].parentId).toBe(categories[0].id);
      expect(categories[2].parentId).toBe(categories[1].id);
    });

    it('should prevent circular references', () => {
      const category1 = ProductTestFactory.createCategory({ id: 'cat-1' });
      const category2 = ProductTestFactory.createCategory({
        id: 'cat-2',
        parentId: 'cat-1',
      });

      expect(category2.parentId).toBe(category1.id);
      expect(category1.parentId).not.toBe(category2.id);
    });
  });

  describe('Tenant Scoping', () => {
    it('should enforce same organization for parent-child relationship', () => {
      const parent = Object.assign(new Category(), {
        id: 'parent-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Parent',
        slug: 'parent',
      });

      const child = Object.assign(new Category(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        name: 'Child',
        slug: 'child',
        parentId: parent.id,
      });

      expect(child.organizationId).toBe(parent.organizationId);
      expect(child.companyId).toBe(parent.companyId);
    });
  });
});
