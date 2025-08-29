import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { OrganizationService } from './organization.service';
import {
  Organization,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../entities/organization.entity';
import { Company } from '../entities/company.entity';
import { CreateOrganizationInput } from '../dto/create-organization.input';
import { UpdateOrganizationInput } from '../dto/update-organization.input';

describe('OrganizationService', () => {
  let service: OrganizationService;

  const mockOrganization: Partial<Organization> = {
    id: 'test-id',
    slug: 'test-org',
    name: 'Test Organization',
    email: 'test@example.com',
    subscriptionPlan: SubscriptionPlan.FREE,
    subscriptionStatus: SubscriptionStatus.TRIALING,
    trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    settings: {},
    companies: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationService,
        {
          provide: getRepositoryToken(Organization),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<OrganizationService>(OrganizationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createInput: CreateOrganizationInput = {
      slug: 'new-org',
      name: 'New Organization',
      email: 'new@example.com',
    };

    it('should create a new organization', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockReturnValue(mockOrganization);
      mockRepository.save.mockResolvedValue(mockOrganization);

      const result = await service.create(createInput);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { slug: createInput.slug },
      });
      expect(mockRepository.create).toHaveBeenCalledWith({
        ...createInput,
        subscriptionPlan: SubscriptionPlan.FREE,
        subscriptionStatus: SubscriptionStatus.TRIALING,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        trialEndsAt: expect.any(Date),
        settings: {},
      });
      expect(mockRepository.save).toHaveBeenCalledWith(mockOrganization);
      expect(result).toEqual(mockOrganization);
    });

    it('should throw ConflictException if slug already exists', async () => {
      mockRepository.findOne.mockResolvedValue(mockOrganization);

      await expect(service.create(createInput)).rejects.toThrow(
        ConflictException,
      );
      expect(mockRepository.create).not.toHaveBeenCalled();
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all organizations', async () => {
      const organizations = [
        mockOrganization,
        { ...mockOrganization, id: '2' },
      ];
      mockRepository.find.mockResolvedValue(organizations);

      const result = await service.findAll();

      expect(mockRepository.find).toHaveBeenCalledWith({
        relations: ['companies'],
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual(organizations);
    });
  });

  describe('findOne', () => {
    it('should return organization by id', async () => {
      mockRepository.findOne.mockResolvedValue(mockOrganization);

      const result = await service.findOne('test-id');

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'test-id' },
        relations: ['companies'],
      });
      expect(result).toEqual(mockOrganization);
    });

    it('should throw NotFoundException if organization not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBySlug', () => {
    it('should return organization by slug', async () => {
      mockRepository.findOne.mockResolvedValue(mockOrganization);

      const result = await service.findBySlug('test-org');

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { slug: 'test-org' },
        relations: ['companies'],
      });
      expect(result).toEqual(mockOrganization);
    });

    it('should throw NotFoundException if organization not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findBySlug('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    const updateInput: UpdateOrganizationInput = {
      id: 'test-id',
      name: 'Updated Organization',
    };

    it('should update organization', async () => {
      const updatedOrg = { ...mockOrganization, ...updateInput };
      mockRepository.findOne.mockResolvedValue(mockOrganization);
      mockRepository.save.mockResolvedValue(updatedOrg);

      const result = await service.update(updateInput);

      expect(result).toEqual(updatedOrg);
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should check for slug conflicts when updating slug', async () => {
      const updateWithSlug: UpdateOrganizationInput = {
        id: 'test-id',
        slug: 'new-slug',
      };

      mockRepository.findOne
        .mockResolvedValueOnce(mockOrganization) // First call - findOne
        .mockResolvedValueOnce(null); // Second call - check for slug conflict

      const updatedOrg = { ...mockOrganization, slug: 'new-slug' };
      mockRepository.save.mockResolvedValue(updatedOrg);

      const result = await service.update(updateWithSlug);

      expect(mockRepository.findOne).toHaveBeenCalledTimes(2);
      expect(result).toEqual(updatedOrg);
    });

    it('should throw ConflictException if new slug already exists', async () => {
      const updateWithSlug: UpdateOrganizationInput = {
        id: 'test-id',
        slug: 'existing-slug',
      };

      mockRepository.findOne
        .mockResolvedValueOnce(mockOrganization) // First call - findOne
        .mockResolvedValueOnce({ id: 'other-id' }); // Second call - slug exists

      await expect(service.update(updateWithSlug)).rejects.toThrow(
        ConflictException,
      );
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should remove organization without companies', async () => {
      const orgWithoutCompanies = { ...mockOrganization, companies: [] };
      mockRepository.findOne.mockResolvedValue(orgWithoutCompanies);

      const result = await service.remove('test-id');

      expect(mockRepository.remove).toHaveBeenCalledWith(orgWithoutCompanies);
      expect(result).toBe(true);
    });

    it('should throw BadRequestException if organization has companies', async () => {
      const orgWithCompanies = {
        ...mockOrganization,
        companies: [{ id: 'company-1' }],
      };
      mockRepository.findOne.mockResolvedValue(orgWithCompanies);

      await expect(service.remove('test-id')).rejects.toThrow(
        BadRequestException,
      );
      expect(mockRepository.remove).not.toHaveBeenCalled();
    });
  });

  describe('updateSubscription', () => {
    it('should update subscription details', async () => {
      mockRepository.findOne.mockResolvedValue(mockOrganization);
      const updatedOrg = {
        ...mockOrganization,
        subscriptionPlan: SubscriptionPlan.GROWTH,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        stripeSubscriptionId: 'sub_123',
        trialEndsAt: undefined,
      };
      mockRepository.save.mockResolvedValue(updatedOrg);

      const result = await service.updateSubscription(
        'test-id',
        SubscriptionPlan.GROWTH,
        SubscriptionStatus.ACTIVE,
        'sub_123',
      );

      expect(result).toEqual(updatedOrg);
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should clear trial end date when status is active', async () => {
      const orgWithTrial = {
        ...mockOrganization,
        trialEndsAt: new Date(),
      };
      mockRepository.findOne.mockResolvedValue(orgWithTrial);

      await service.updateSubscription(
        'test-id',
        SubscriptionPlan.STARTER,
        SubscriptionStatus.ACTIVE,
      );

      expect(mockRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          trialEndsAt: undefined,
        }),
      );
    });
  });

  describe('getOrganizationStats', () => {
    it('should return organization statistics', async () => {
      const orgWithCompanies = {
        ...mockOrganization,
        companies: [
          { id: '1', isActive: true } as Company,
          { id: '2', isActive: true } as Company,
          { id: '3', isActive: false } as Company,
        ],
        trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      };
      mockRepository.findOne.mockResolvedValue(orgWithCompanies);

      const result = await service.getOrganizationStats('test-id');

      expect(result).toEqual({
        totalCompanies: 3,
        activeCompanies: 2,
        daysUntilTrialEnds: 7,
      });
    });

    it('should handle organizations without companies', async () => {
      const orgWithEmptyCompanies = {
        ...mockOrganization,
        companies: [],
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      };
      mockRepository.findOne.mockResolvedValue(orgWithEmptyCompanies);

      const result = await service.getOrganizationStats('test-id');

      expect(result).toEqual({
        totalCompanies: 0,
        activeCompanies: 0,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        daysUntilTrialEnds: expect.any(Number),
      });
    });

    it('should handle organizations without trial end date', async () => {
      const orgWithoutTrial = {
        ...mockOrganization,
        trialEndsAt: undefined,
      };
      mockRepository.findOne.mockResolvedValue(orgWithoutTrial);

      const result = await service.getOrganizationStats('test-id');

      expect(result).toEqual({
        totalCompanies: 0,
        activeCompanies: 0,
        daysUntilTrialEnds: undefined,
      });
    });
  });
});
