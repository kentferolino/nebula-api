import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CustomerService } from './customer.service';
import { CustomerProfileService } from './customer-profile.service';
import { AuthService } from '../../auth/auth.service';
import { User, UserRole } from '../../auth/entities/user.entity';
import { CustomerTestFactory } from '../../../../test/factories/customer-test.factory';
import {
  toUserId,
  toCompanyId,
  toOrganizationId,
} from '../../../common/types/branded-types';

describe('CustomerService', () => {
  let service: CustomerService;

  const mockUserRepository = CustomerTestFactory.createMockRepository();
  const mockAuthService = {
    register: jest.fn(),
  };
  const mockProfileService = {
    createProfile: jest.fn(),
    getProfileWithAddresses: jest.fn(),
    updateProfile: jest.fn(),
    deactivateProfile: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        {
          provide: CustomerProfileService,
          useValue: mockProfileService,
        },
      ],
    }).compile();

    service = module.get<CustomerService>(CustomerService);

    // Reset all mocks
    jest.clearAllMocks();
    CustomerTestFactory.resetIdCounter();
  });

  describe('registerCustomer', () => {
    const tenantContext = CustomerTestFactory.createTenantContext();
    const registerInput = CustomerTestFactory.createRegisterCustomerInput();
    const mockUser = CustomerTestFactory.createUser();
    const mockAuthResponse = CustomerTestFactory.createAuthResponse(mockUser);
    const mockManager = {
      findOne: jest.fn(),
      update: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };

    beforeEach(() => {
      mockUserRepository.manager.transaction.mockImplementation((fn) =>
        fn(mockManager),
      );
    });

    it('should successfully register a new customer', async () => {
      mockManager.findOne.mockResolvedValue(null);
      mockAuthService.register.mockResolvedValue(mockAuthResponse);
      mockManager.update.mockResolvedValue({ affected: 1 });
      mockProfileService.createProfile.mockResolvedValue({});

      const result = await service.registerCustomer(
        registerInput,
        tenantContext,
      );

      expect(result).toEqual(mockAuthResponse);
      expect(mockManager.findOne).toHaveBeenCalledWith(User, {
        where: {
          email: registerInput.email,
          companyId: tenantContext.companyId,
        },
      });
      expect(mockAuthService.register).toHaveBeenCalledWith({
        email: registerInput.email,
        password: registerInput.password,
        firstName: registerInput.firstName,
        lastName: registerInput.lastName,
        organizationId: tenantContext.organizationId,
        companyId: tenantContext.companyId,
      });
      expect(mockManager.update).toHaveBeenCalledWith(User, mockUser.id, {
        role: UserRole.CUSTOMER,
      });
      expect(mockProfileService.createProfile).toHaveBeenCalled();
    });

    it('should throw ConflictException if email already exists for the company', async () => {
      const existingUser = CustomerTestFactory.createUser();
      mockManager.findOne.mockResolvedValue(existingUser);

      await expect(
        service.registerCustomer(registerInput, tenantContext),
      ).rejects.toThrow(ConflictException);

      expect(mockAuthService.register).not.toHaveBeenCalled();
      expect(mockProfileService.createProfile).not.toHaveBeenCalled();
    });

    it('should throw error if company context is missing', async () => {
      const invalidContext = { organizationId: toOrganizationId('org-1') };
      mockManager.findOne.mockResolvedValue(null);
      mockAuthService.register.mockResolvedValue(mockAuthResponse);
      mockManager.update.mockResolvedValue({ affected: 1 });

      await expect(
        service.registerCustomer(registerInput, invalidContext as any),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should rollback transaction if profile creation fails', async () => {
      mockManager.findOne.mockResolvedValue(null);
      mockAuthService.register.mockResolvedValue(mockAuthResponse);
      mockManager.update.mockResolvedValue({ affected: 1 });
      mockProfileService.createProfile.mockRejectedValue(
        new Error('Profile creation failed'),
      );

      await expect(
        service.registerCustomer(registerInput, tenantContext),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should map customer preferences correctly', async () => {
      mockManager.findOne.mockResolvedValue(null);
      mockAuthService.register.mockResolvedValue(mockAuthResponse);
      mockManager.update.mockResolvedValue({ affected: 1 });
      mockProfileService.createProfile.mockResolvedValue({});

      await service.registerCustomer(registerInput, tenantContext);

      expect(mockProfileService.createProfile).toHaveBeenCalledWith(
        toUserId(mockUser.id),
        tenantContext.companyId,
        expect.objectContaining({
          phone: registerInput.phone,
          marketingOptIn: registerInput.marketingOptIn,
          preferences: expect.objectContaining({
            marketing: {
              email: registerInput.preferences?.emailMarketing,
              sms: registerInput.preferences?.smsMarketing,
              push: registerInput.preferences?.pushNotifications,
            },
          }),
        }),
      );
    });
  });

  describe('getCustomerProfile', () => {
    const userId = 'user-1';
    const companyId = 'comp-1';
    const mockProfile = CustomerTestFactory.createCustomerProfile();

    it('should return customer profile with addresses', async () => {
      mockProfileService.getProfileWithAddresses.mockResolvedValue(mockProfile);

      const result = await service.getCustomerProfile(userId, companyId);

      expect(result).toEqual(mockProfile);
      expect(mockProfileService.getProfileWithAddresses).toHaveBeenCalledWith(
        toUserId(userId),
        toCompanyId(companyId),
      );
    });

    it('should throw NotFoundException if profile not found', async () => {
      mockProfileService.getProfileWithAddresses.mockResolvedValue(null);

      await expect(
        service.getCustomerProfile(userId, companyId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateCustomerProfile', () => {
    const userId = 'user-1';
    const companyId = 'comp-1';
    const updateInput = CustomerTestFactory.createUpdateCustomerProfileInput();
    const mockUser = CustomerTestFactory.createUser();
    const mockProfile = CustomerTestFactory.createCustomerProfile();
    const mockManager = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    };

    beforeEach(() => {
      mockUserRepository.manager.transaction.mockImplementation((fn) =>
        fn(mockManager),
      );
    });

    it('should update customer profile successfully', async () => {
      mockManager.findOne.mockResolvedValue(mockUser);
      mockManager.save.mockResolvedValue(mockUser);
      mockProfileService.updateProfile.mockResolvedValue(mockProfile);

      const result = await service.updateCustomerProfile(
        userId,
        companyId,
        updateInput,
      );

      expect(result).toEqual(mockProfile);
      expect(mockManager.save).toHaveBeenCalledWith(
        User,
        expect.objectContaining({
          firstName: updateInput.firstName,
          lastName: updateInput.lastName,
        }),
      );
      expect(mockProfileService.updateProfile).toHaveBeenCalledWith(
        toUserId(userId),
        toCompanyId(companyId),
        updateInput,
      );
    });

    it('should update only profile if no user fields provided', async () => {
      const profileOnlyUpdate = { phone: '+1111111111' };
      mockProfileService.updateProfile.mockResolvedValue(mockProfile);

      const result = await service.updateCustomerProfile(
        userId,
        companyId,
        profileOnlyUpdate,
      );

      expect(result).toEqual(mockProfile);
      expect(mockManager.findOne).not.toHaveBeenCalled();
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if user not found', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(
        service.updateCustomerProfile(userId, companyId, updateInput),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deactivateCustomer', () => {
    const userId = 'user-1';
    const companyId = 'comp-1';
    const mockUser = CustomerTestFactory.createUser();
    const mockManager = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    };

    beforeEach(() => {
      mockUserRepository.manager.transaction.mockImplementation((fn) =>
        fn(mockManager),
      );
    });

    it('should deactivate customer and profile', async () => {
      mockManager.findOne.mockResolvedValue(mockUser);
      mockManager.save.mockResolvedValue({ ...mockUser, isActive: false });
      mockProfileService.deactivateProfile.mockResolvedValue(undefined);

      await service.deactivateCustomer(userId, companyId);

      expect(mockManager.save).toHaveBeenCalledWith(
        User,
        expect.objectContaining({
          isActive: false,
        }),
      );
      expect(mockProfileService.deactivateProfile).toHaveBeenCalledWith(
        toUserId(userId),
        toCompanyId(companyId),
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(
        service.deactivateCustomer(userId, companyId),
      ).rejects.toThrow(NotFoundException);

      expect(mockProfileService.deactivateProfile).not.toHaveBeenCalled();
    });

    it('should rollback transaction if profile deactivation fails', async () => {
      mockManager.findOne.mockResolvedValue(mockUser);
      mockManager.save.mockResolvedValue({ ...mockUser, isActive: false });
      mockProfileService.deactivateProfile.mockRejectedValue(
        new Error('Deactivation failed'),
      );

      await expect(
        service.deactivateCustomer(userId, companyId),
      ).rejects.toThrow('Deactivation failed');
    });
  });
});
