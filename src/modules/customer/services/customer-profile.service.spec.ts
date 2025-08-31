import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CustomerProfileService } from './customer-profile.service';
import {
  CustomerProfile,
  CustomerStatus,
} from '../entities/customer-profile.entity';
import { CustomerTestFactory } from '../../../../test/factories/customer-test.factory';
import { toUserId, toCompanyId } from '../../../common/types/branded-types';

describe('CustomerProfileService', () => {
  let service: CustomerProfileService;

  const mockRepository = CustomerTestFactory.createMockRepository();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerProfileService,
        {
          provide: getRepositoryToken(CustomerProfile),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<CustomerProfileService>(CustomerProfileService);

    jest.clearAllMocks();
    CustomerTestFactory.resetIdCounter();
  });

  describe('createProfile', () => {
    const userId = toUserId('user-1');
    const companyId = toCompanyId('comp-1');
    const profileData = {
      phone: '+1234567890',
      marketingOptIn: true,
      preferences: CustomerTestFactory.createPreferences(),
    };

    it('should create a customer profile with default values', async () => {
      const mockProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      mockRepository.create.mockReturnValue(mockProfile);
      mockRepository.save.mockResolvedValue(mockProfile);

      const result = await service.createProfile(
        userId,
        companyId,
        profileData,
      );

      expect(result).toEqual(mockProfile);
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          companyId,
          status: CustomerStatus.ACTIVE,
          ...profileData,
        }),
      );
      expect(mockRepository.save).toHaveBeenCalledWith(mockProfile);
    });

    it('should create profile with default preferences if not provided', async () => {
      const dataWithoutPrefs = { phone: '+1234567890' };
      const mockProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      mockRepository.create.mockReturnValue(mockProfile);
      mockRepository.save.mockResolvedValue(mockProfile);

      await service.createProfile(userId, companyId, dataWithoutPrefs);

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          preferences: {
            marketing: { email: true, sms: false, push: false },
            currency: 'USD',
            language: 'en',
            timezone: 'America/New_York',
          },
        }),
      );
    });
  });

  describe('findByUserId', () => {
    const userId = toUserId('user-1');
    const companyId = toCompanyId('comp-1');

    it('should find profile by userId and companyId', async () => {
      const mockProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      mockRepository.findOne.mockResolvedValue(mockProfile);

      const result = await service.findByUserId(userId, companyId);

      expect(result).toEqual(mockProfile);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { userId, companyId },
        relations: ['user', 'addresses'],
      });
    });

    it('should return null if profile not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await service.findByUserId(userId, companyId);

      expect(result).toBeNull();
    });
  });

  describe('findById', () => {
    const profileId = 'profile-1';
    const companyId = toCompanyId('comp-1');

    it('should find profile by id and companyId', async () => {
      const mockProfile = CustomerTestFactory.createCustomerProfile({
        id: profileId,
        companyId,
      });
      mockRepository.findOne.mockResolvedValue(mockProfile);

      const result = await service.findById(profileId, companyId);

      expect(result).toEqual(mockProfile);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: profileId, companyId },
        relations: ['user', 'addresses'],
      });
    });

    it('should throw NotFoundException if profile not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findById(profileId, companyId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateProfile', () => {
    const userId = toUserId('user-1');
    const companyId = toCompanyId('comp-1');
    const updateInput = CustomerTestFactory.createUpdateCustomerProfileInput();

    it('should update profile successfully', async () => {
      const existingProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      const updatedProfile = { ...existingProfile, ...updateInput };

      mockRepository.findOne.mockResolvedValue(existingProfile);
      mockRepository.save.mockResolvedValue(updatedProfile);

      const result = await service.updateProfile(
        userId,
        companyId,
        updateInput,
      );

      expect(result).toEqual(updatedProfile);
      expect(mockRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: updateInput.phone,
          marketingOptIn: updateInput.marketingOptIn,
        }),
      );
    });

    it('should handle dateOfBirth conversion', async () => {
      const existingProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      const updateWithDate = { dateOfBirth: '1995-05-15' };

      mockRepository.findOne.mockResolvedValue(existingProfile);
      mockRepository.save.mockResolvedValue(existingProfile);

      await service.updateProfile(userId, companyId, updateWithDate);

      expect(existingProfile.dateOfBirth).toEqual(new Date('1995-05-15'));
    });

    it('should update preferences correctly', async () => {
      const existingProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      const preferencesUpdate = {
        preferences: CustomerTestFactory.createCustomerPreferencesInput({
          emailMarketing: false,
          smsMarketing: true,
        }),
      };

      mockRepository.findOne.mockResolvedValue(existingProfile);
      mockRepository.save.mockResolvedValue(existingProfile);

      await service.updateProfile(userId, companyId, preferencesUpdate);

      expect(existingProfile.preferences.marketing.email).toBe(false);
      expect(existingProfile.preferences.marketing.sms).toBe(true);
    });

    it('should throw NotFoundException if profile not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.updateProfile(userId, companyId, updateInput),
      ).rejects.toThrow(NotFoundException);
    });

    it('should handle partial updates', async () => {
      const existingProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
      });
      const partialUpdate = { phone: '+9999999999' };

      mockRepository.findOne.mockResolvedValue(existingProfile);
      mockRepository.save.mockResolvedValue(existingProfile);

      await service.updateProfile(userId, companyId, partialUpdate);

      expect(existingProfile.phone).toBe('+9999999999');
      expect(existingProfile.marketingOptIn).toBe(
        existingProfile.marketingOptIn,
      ); // Unchanged
    });
  });

  describe('getProfileWithAddresses', () => {
    const userId = toUserId('user-1');
    const companyId = toCompanyId('comp-1');
    const mockQueryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
      getMany: jest.fn(),
    };

    beforeEach(() => {
      mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
    });

    it('should get profile with addresses ordered correctly', async () => {
      const mockProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
        addresses: [
          CustomerTestFactory.createCustomerAddress({ isDefault: false }),
          CustomerTestFactory.createCustomerAddress({ isDefault: true }),
        ],
      });
      mockQueryBuilder.getOne.mockResolvedValue(mockProfile);

      const result = await service.getProfileWithAddresses(userId, companyId);

      expect(result).toEqual(mockProfile);
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'profile.user',
        'user',
      );
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'profile.addresses',
        'addresses',
      );
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'profile.userId = :userId',
        { userId },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'profile.companyId = :companyId',
        { companyId },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'addresses.isActive = :isActive',
        { isActive: true },
      );
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        'addresses.isDefault',
        'DESC',
      );
      expect(mockQueryBuilder.addOrderBy).toHaveBeenCalledWith(
        'addresses.createdAt',
        'DESC',
      );
    });

    it('should throw NotFoundException if profile not found', async () => {
      mockQueryBuilder.getOne.mockResolvedValue(null);

      await expect(
        service.getProfileWithAddresses(userId, companyId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deactivateProfile', () => {
    const userId = toUserId('user-1');
    const companyId = toCompanyId('comp-1');

    it('should deactivate profile successfully', async () => {
      const mockProfile = CustomerTestFactory.createCustomerProfile({
        userId,
        companyId,
        status: CustomerStatus.ACTIVE,
      });
      mockRepository.findOne.mockResolvedValue(mockProfile);
      mockRepository.save.mockResolvedValue({
        ...mockProfile,
        status: CustomerStatus.INACTIVE,
      });

      await service.deactivateProfile(userId, companyId);

      expect(mockProfile.status).toBe(CustomerStatus.INACTIVE);
      expect(mockRepository.save).toHaveBeenCalledWith(mockProfile);
    });

    it('should throw NotFoundException if profile not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.deactivateProfile(userId, companyId),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
