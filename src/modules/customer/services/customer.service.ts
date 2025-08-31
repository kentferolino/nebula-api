import {
  Injectable,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthService } from '../../auth/auth.service';
import { User } from '../../auth/entities/user.entity';
import { CustomerProfileService } from './customer-profile.service';
import { RegisterCustomerInput } from '../dto/register-customer.input';
import { UpdateCustomerProfileInput } from '../dto/update-customer-profile.input';
import { AuthResponse } from '../../auth/dto/auth.response';
import type { ITenantContext } from '../../../common/tenant/interfaces/tenant-context.interface';
import { toUserId, toCompanyId } from '../../../common/types/branded-types';
import { UserRole } from '../../auth/entities/user.entity';
import { CustomerProfile } from '../entities/customer-profile.entity';

@Injectable()
export class CustomerService {
  private readonly logger = new Logger(CustomerService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly authService: AuthService,
    private readonly profileService: CustomerProfileService,
  ) {}

  async registerCustomer(
    input: RegisterCustomerInput,
    tenantContext: ITenantContext,
  ): Promise<AuthResponse> {
    const {
      email,
      password,
      firstName,
      lastName,
      phone,
      preferences,
      marketingOptIn,
    } = input;

    // Use database transaction for atomicity
    return this.userRepository.manager.transaction(async (manager) => {
      try {
        // Check if email already exists for this company
        const existingUser = await manager.findOne(User, {
          where: {
            email,
            companyId: tenantContext.companyId,
          },
        });

        if (existingUser) {
          throw new ConflictException(
            'Email already registered for this company',
          );
        }

        // Create user with CUSTOMER role
        const authResponse = await this.authService.register({
          email,
          password,
          firstName,
          lastName,
          organizationId: tenantContext.organizationId as string,
          companyId: tenantContext.companyId as string,
        });

        // Update user role to CUSTOMER
        await manager.update(User, authResponse.user.id, {
          role: UserRole.CUSTOMER,
        });

        // Create customer profile
        const profileData = {
          phone,
          marketingOptIn,
          preferences: preferences
            ? {
                marketing: {
                  email: preferences.emailMarketing,
                  sms: preferences.smsMarketing,
                  push: preferences.pushNotifications,
                },
                currency: preferences.currency,
                language: preferences.language,
                timezone: preferences.timezone,
              }
            : undefined,
        };

        if (!tenantContext.companyId) {
          throw new Error('Company context is required');
        }

        await this.profileService.createProfile(
          toUserId(authResponse.user.id),
          tenantContext.companyId,
          profileData,
        );

        this.logger.log(`Customer registered: ${email}`, {
          userId: authResponse.user.id,
          companyId: tenantContext.companyId,
        });

        return authResponse;
      } catch (error) {
        this.logger.error(
          'Customer registration failed',
          error instanceof Error ? error.stack : String(error),
        );
        if (error instanceof ConflictException) {
          throw error;
        }
        throw new InternalServerErrorException('Registration failed');
      }
    });
  }

  async getCustomerProfile(
    userId: string,
    companyId: string,
  ): Promise<CustomerProfile> {
    const profile = await this.profileService.getProfileWithAddresses(
      toUserId(userId),
      toCompanyId(companyId),
    );

    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    return profile;
  }

  async updateCustomerProfile(
    userId: string,
    companyId: string,
    updates: UpdateCustomerProfileInput,
  ): Promise<CustomerProfile> {
    return this.userRepository.manager.transaction(async (manager) => {
      // Update user fields if provided
      if (updates.firstName || updates.lastName) {
        const user = await manager.findOne(User, {
          where: { id: userId, companyId: toCompanyId(companyId) },
        });

        if (!user) {
          throw new NotFoundException('User not found');
        }

        if (updates.firstName) user.firstName = updates.firstName;
        if (updates.lastName) user.lastName = updates.lastName;

        await manager.save(User, user);
      }

      // Update customer profile
      return this.profileService.updateProfile(
        toUserId(userId),
        toCompanyId(companyId),
        updates,
      );
    });
  }

  async deactivateCustomer(userId: string, companyId: string): Promise<void> {
    return this.userRepository.manager.transaction(async (manager) => {
      // Deactivate user
      const user = await manager.findOne(User, {
        where: { id: userId, companyId: toCompanyId(companyId) },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      user.isActive = false;
      await manager.save(User, user);

      // Deactivate profile
      await this.profileService.deactivateProfile(
        toUserId(userId),
        toCompanyId(companyId),
      );

      this.logger.log(`Customer deactivated: ${userId}`);
    });
  }
}
