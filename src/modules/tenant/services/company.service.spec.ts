import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { CompanyService } from './company.service';
import { Company } from '../entities/company.entity';
import { OrganizationService } from './organization.service';
import { CreateCompanyInput } from '../dto/create-company.input';
import { UpdateCompanyInput } from '../dto/update-company.input';
import { SubscriptionPlan, SubscriptionStatus } from '../entities/organization.entity';

describe('CompanyService', () => {
  let service: CompanyService;
  let repository: Repository<Company>;
  let organizationService: OrganizationService;

  const mockOrganization = {
    id: 'org-id',
    slug: 'test-org',
    name: 'Test Organization',
    subscriptionPlan: SubscriptionPlan.FREE,
    subscriptionStatus: SubscriptionStatus.ACTIVE,
  };

  const mockCompany: Partial<Company> = {
    id: 'company-id',
    organizationId: 'org-id',
    code: 'COMP-001',
    name: 'Test Company',
    currency: 'USD',
    timezone: 'UTC',
    isActive: true,
    settings: {},
    organization: mockOrganization as any,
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

  const mockOrganizationService = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyService,
        {
          provide: getRepositoryToken(Company),
          useValue: mockRepository,
        },
        {
          provide: OrganizationService,
          useValue: mockOrganizationService,
        },
      ],
    }).compile();

    service = module.get<CompanyService>(CompanyService);
    repository = module.get<Repository<Company>>(getRepositoryToken(Company));
    organizationService = module.get<OrganizationService>(OrganizationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createInput: CreateCompanyInput = {
      organizationId: 'org-id',
      code: 'NEW-COMP',
      name: 'New Company',
      currency: 'USD',
      timezone: 'America/New_York',
    };

    it('should create a new company', async () => {
      mockOrganizationService.findOne.mockResolvedValue(mockOrganization);
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockReturnValue(mockCompany);
      mockRepository.save.mockResolvedValue(mockCompany);

      const result = await service.create(createInput);

      expect(mockOrganizationService.findOne).toHaveBeenCalledWith(
        createInput.organizationId,
      );
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          organizationId: createInput.organizationId,
          code: createInput.code,
        },
      });
      expect(mockRepository.create).toHaveBeenCalledWith({
        ...createInput,
        settings: {},
        isActive: true,
      });
      expect(mockRepository.save).toHaveBeenCalledWith(mockCompany);
      expect(result).toEqual(mockCompany);
    });

    it('should throw ConflictException if code already exists in organization', async () => {
      mockOrganizationService.findOne.mockResolvedValue(mockOrganization);
      mockRepository.findOne.mockResolvedValue(mockCompany);

      await expect(service.create(createInput)).rejects.toThrow(
        ConflictException,
      );
      expect(mockRepository.create).not.toHaveBeenCalled();
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all companies', async () => {
      const companies = [mockCompany];
      mockRepository.find.mockResolvedValue(companies);

      const result = await service.findAll();

      expect(mockRepository.find).toHaveBeenCalledWith({
        where: {},
        relations: ['organization'],
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual(companies);
    });

    it('should filter companies by organizationId', async () => {
      const companies = [mockCompany];
      mockRepository.find.mockResolvedValue(companies);

      const result = await service.findAll('org-id');

      expect(mockRepository.find).toHaveBeenCalledWith({
        where: { organizationId: 'org-id' },
        relations: ['organization'],
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual(companies);
    });
  });

  describe('findAllByOrganization', () => {
    it('should return all companies for an organization', async () => {
      const companies = [mockCompany, { ...mockCompany, id: '2' }];
      mockRepository.find.mockResolvedValue(companies);

      const result = await service.findAllByOrganization('org-id');

      expect(mockRepository.find).toHaveBeenCalledWith({
        where: { organizationId: 'org-id' },
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual(companies);
    });
  });

  describe('findOne', () => {
    it('should return company by id', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);

      const result = await service.findOne('company-id');

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'company-id' },
        relations: ['organization'],
      });
      expect(result).toEqual(mockCompany);
    });

    it('should throw NotFoundException if company not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByCode', () => {
    it('should return company by code and organizationId', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);

      const result = await service.findByCode('org-id', 'COMP-001');

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { organizationId: 'org-id', code: 'COMP-001' },
        relations: ['organization'],
      });
      expect(result).toEqual(mockCompany);
    });

    it('should throw NotFoundException if company not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findByCode('org-id', 'non-existent'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    const updateInput: UpdateCompanyInput = {
      id: 'company-id',
      name: 'Updated Company',
    };

    it('should update company', async () => {
      const updatedCompany = { ...mockCompany, ...updateInput };
      mockRepository.findOne.mockResolvedValue(mockCompany);
      mockRepository.save.mockResolvedValue(updatedCompany);

      const result = await service.update(updateInput);

      expect(result).toEqual(updatedCompany);
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should check for code conflicts when updating code', async () => {
      const updateWithCode: UpdateCompanyInput = {
        id: 'company-id',
        code: 'NEW-CODE',
      };

      mockRepository.findOne
        .mockResolvedValueOnce(mockCompany) // First call - findOne
        .mockResolvedValueOnce(null); // Second call - check for code conflict

      const updatedCompany = { ...mockCompany, code: 'NEW-CODE' };
      mockRepository.save.mockResolvedValue(updatedCompany);

      const result = await service.update(updateWithCode);

      expect(mockRepository.findOne).toHaveBeenCalledTimes(2);
      expect(result).toEqual(updatedCompany);
    });

    it('should throw ConflictException if new code already exists', async () => {
      const updateWithCode: UpdateCompanyInput = {
        id: 'company-id',
        code: 'EXISTING-CODE',
      };

      mockRepository.findOne
        .mockResolvedValueOnce(mockCompany) // First call - findOne
        .mockResolvedValueOnce({ id: 'other-id' }); // Second call - code exists

      await expect(service.update(updateWithCode)).rejects.toThrow(
        ConflictException,
      );
      expect(mockRepository.save).not.toHaveBeenCalled();
    });

    it('should prevent changing organizationId', async () => {
      const updateWithOrgId: UpdateCompanyInput = {
        id: 'company-id',
        organizationId: 'new-org-id',
      };

      mockRepository.findOne.mockResolvedValue(mockCompany);

      await expect(service.update(updateWithOrgId)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should remove company', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);

      const result = await service.remove('company-id');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockCompany);
      expect(result).toBe(true);
    });

    it('should throw NotFoundException if company not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.remove('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepository.remove).not.toHaveBeenCalled();
    });
  });

  describe('toggleActive', () => {
    it('should toggle company active status', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);
      const toggledCompany = { ...mockCompany, isActive: false };
      mockRepository.save.mockResolvedValue(toggledCompany);

      const result = await service.toggleActive('company-id');

      expect(result.isActive).toBe(false);
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should toggle from inactive to active', async () => {
      const inactiveCompany = { ...mockCompany, isActive: false };
      mockRepository.findOne.mockResolvedValue(inactiveCompany);
      const toggledCompany = { ...inactiveCompany, isActive: true };
      mockRepository.save.mockResolvedValue(toggledCompany);

      const result = await service.toggleActive('company-id');

      expect(result.isActive).toBe(true);
      expect(mockRepository.save).toHaveBeenCalled();
    });
  });

  describe('updateSettings', () => {
    it('should update company settings', async () => {
      const newSettings = { theme: 'dark', language: 'en' };
      mockRepository.findOne.mockResolvedValue(mockCompany);
      const updatedCompany = {
        ...mockCompany,
        settings: { ...mockCompany.settings, ...newSettings },
      };
      mockRepository.save.mockResolvedValue(updatedCompany);

      const result = await service.updateSettings('company-id', newSettings);

      expect(result.settings).toEqual(newSettings);
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should merge with existing settings', async () => {
      const companyWithSettings = {
        ...mockCompany,
        settings: { existingKey: 'value' },
      };
      const newSettings = { theme: 'dark' };
      mockRepository.findOne.mockResolvedValue(companyWithSettings);
      const updatedCompany = {
        ...companyWithSettings,
        settings: { existingKey: 'value', theme: 'dark' },
      };
      mockRepository.save.mockResolvedValue(updatedCompany);

      const result = await service.updateSettings('company-id', newSettings);

      expect(result.settings).toEqual({
        existingKey: 'value',
        theme: 'dark',
      });
    });
  });

  describe('validateCompanyAccess', () => {
    it('should return true if company belongs to organization', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);

      const result = await service.validateCompanyAccess(
        'company-id',
        'org-id',
      );

      expect(result).toBe(true);
    });

    it('should return false if company does not belong to organization', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);

      const result = await service.validateCompanyAccess(
        'company-id',
        'different-org-id',
      );

      expect(result).toBe(false);
    });
  });

  describe('getCompanyStats', () => {
    it('should return company statistics', async () => {
      mockRepository.findOne.mockResolvedValue(mockCompany);

      const result = await service.getCompanyStats('company-id');

      expect(result).toEqual({
        isActive: mockCompany.isActive,
        daysSinceCreation: expect.any(Number),
        organization: {
          id: 'org-id',
          name: 'Test Organization',
          subscriptionPlan: SubscriptionPlan.FREE,
        },
      });
    });

    it('should calculate days since creation correctly', async () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 30); // 30 days ago
      const oldCompany = { ...mockCompany, createdAt: oldDate };
      mockRepository.findOne.mockResolvedValue(oldCompany);

      const result = await service.getCompanyStats('company-id');

      expect(result.daysSinceCreation).toBe(30);
    });
  });
});