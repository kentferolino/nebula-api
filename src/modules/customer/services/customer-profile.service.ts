import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CustomerProfile,
  CustomerStatus,
} from '../entities/customer-profile.entity';
import { UpdateCustomerProfileInput } from '../dto/update-customer-profile.input';
import type { UserId, CompanyId } from '../../../common/types/branded-types';

@Injectable()
export class CustomerProfileService {
  private readonly logger = new Logger(CustomerProfileService.name);

  constructor(
    @InjectRepository(CustomerProfile)
    private readonly profileRepository: Repository<CustomerProfile>,
  ) {}

  async createProfile(
    userId: UserId,
    companyId: CompanyId,
    data: Partial<CustomerProfile>,
  ): Promise<CustomerProfile> {
    const profile = this.profileRepository.create({
      ...data,
      userId,
      companyId,
      status: CustomerStatus.ACTIVE,
      preferences: data.preferences || {
        marketing: { email: true, sms: false, push: false },
        currency: 'USD',
        language: 'en',
        timezone: 'America/New_York',
      },
    });

    const savedProfile = await this.profileRepository.save(profile);
    this.logger.log(`Customer profile created for user: ${userId}`);
    return savedProfile;
  }

  async findByUserId(
    userId: UserId,
    companyId: CompanyId,
  ): Promise<CustomerProfile | null> {
    return this.profileRepository.findOne({
      where: { userId, companyId },
      relations: ['user', 'addresses'],
    });
  }

  async findById(id: string, companyId: CompanyId): Promise<CustomerProfile> {
    const profile = await this.profileRepository.findOne({
      where: { id, companyId },
      relations: ['user', 'addresses'],
    });

    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    return profile;
  }

  async updateProfile(
    userId: UserId,
    companyId: CompanyId,
    updates: UpdateCustomerProfileInput,
  ): Promise<CustomerProfile> {
    const profile = await this.findByUserId(userId, companyId);

    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    // Update profile fields
    if (updates.phone !== undefined) profile.phone = updates.phone;
    if (updates.dateOfBirth !== undefined) {
      profile.dateOfBirth = new Date(updates.dateOfBirth);
    }
    if (updates.marketingOptIn !== undefined) {
      profile.marketingOptIn = updates.marketingOptIn;
    }
    if (updates.preferences) {
      profile.preferences = {
        ...profile.preferences,
        marketing: {
          email: updates.preferences.emailMarketing,
          sms: updates.preferences.smsMarketing,
          push: updates.preferences.pushNotifications,
        },
        currency: updates.preferences.currency,
        language: updates.preferences.language,
        timezone: updates.preferences.timezone,
      };
    }

    const updatedProfile = await this.profileRepository.save(profile);
    this.logger.log(`Customer profile updated for user: ${userId}`);
    return updatedProfile;
  }

  async getProfileWithAddresses(
    userId: UserId,
    companyId: CompanyId,
  ): Promise<CustomerProfile> {
    const profile = await this.profileRepository
      .createQueryBuilder('profile')
      .leftJoinAndSelect('profile.user', 'user')
      .leftJoinAndSelect('profile.addresses', 'addresses')
      .where('profile.userId = :userId', { userId })
      .andWhere('profile.companyId = :companyId', { companyId })
      .andWhere('addresses.isActive = :isActive', { isActive: true })
      .orderBy('addresses.isDefault', 'DESC')
      .addOrderBy('addresses.createdAt', 'DESC')
      .getOne();

    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    return profile;
  }

  async deactivateProfile(userId: UserId, companyId: CompanyId): Promise<void> {
    const profile = await this.findByUserId(userId, companyId);

    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    profile.status = CustomerStatus.INACTIVE;
    await this.profileRepository.save(profile);
    this.logger.log(`Customer profile deactivated for user: ${userId}`);
  }
}
