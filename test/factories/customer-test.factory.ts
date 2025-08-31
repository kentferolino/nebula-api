import {
  CustomerProfile,
  CustomerStatus,
  CustomerPreferences,
} from '../../src/modules/customer/entities/customer-profile.entity';
import {
  CustomerAddress,
  AddressType,
} from '../../src/modules/customer/entities/customer-address.entity';
import {
  RegisterCustomerInput,
  CustomerPreferencesInput,
} from '../../src/modules/customer/dto/register-customer.input';
import { UpdateCustomerProfileInput } from '../../src/modules/customer/dto/update-customer-profile.input';
import { CreateAddressInput } from '../../src/modules/customer/dto/create-address.input';
import { UpdateAddressInput } from '../../src/modules/customer/dto/update-address.input';
import { User, UserRole } from '../../src/modules/auth/entities/user.entity';
import { AuthResponse } from '../../src/modules/auth/dto/auth.response';
import {
  toUserId,
  toCompanyId,
  toOrganizationId,
} from '../../src/common/types/branded-types';
import { ITenantContext } from '../../src/common/tenant/interfaces/tenant-context.interface';

export class CustomerTestFactory {
  private static idCounter = 1;

  static createUser(overrides?: Partial<User>): User {
    const id = overrides?.id || `user-${this.idCounter++}`;
    const user = new User();

    Object.assign(user, {
      id,
      email: `customer${id}@test.com`,
      firstName: 'Test',
      lastName: 'Customer',
      role: UserRole.CUSTOMER,
      organizationId: toOrganizationId('org-1'),
      companyId: toCompanyId('comp-1'),
      emailVerified: true,
      isActive: true,
      password: 'hashedPassword123',
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });

    return user;
  }

  static createCustomerProfile(
    overrides?: Partial<CustomerProfile>,
  ): CustomerProfile {
    const profile = new CustomerProfile();
    const userId = overrides?.userId || toUserId(`user-${this.idCounter++}`);

    Object.assign(profile, {
      id: `profile-${this.idCounter++}`,
      userId,
      companyId: toCompanyId('comp-1'),
      phone: '+1234567890',
      preferences: this.createPreferences(),
      dateOfBirth: new Date('1990-01-01'),
      marketingOptIn: true,
      status: CustomerStatus.ACTIVE,
      version: 1,
      user: this.createUser({ id: userId as string }),
      addresses: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });

    return profile;
  }

  static createPreferences(
    overrides?: Partial<CustomerPreferences>,
  ): CustomerPreferences {
    return {
      marketing: {
        email: true,
        sms: false,
        push: false,
      },
      currency: 'USD',
      language: 'en',
      timezone: 'America/New_York',
      ...overrides,
    };
  }

  static createCustomerAddress(
    overrides?: Partial<CustomerAddress>,
  ): CustomerAddress {
    const address = new CustomerAddress();

    Object.assign(address, {
      id: `address-${this.idCounter++}`,
      customerProfileId: `profile-1`,
      companyId: toCompanyId('comp-1'),
      type: AddressType.BOTH,
      label: 'Home',
      firstName: 'Test',
      lastName: 'Customer',
      company: 'Test Company',
      street: '123 Main St',
      street2: 'Apt 4B',
      city: 'New York',
      state: 'NY',
      postalCode: '10001',
      country: 'US',
      phone: '+1234567890',
      isDefault: false,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });

    return address;
  }

  static createRegisterCustomerInput(
    overrides?: Partial<RegisterCustomerInput>,
  ): RegisterCustomerInput {
    const input = new RegisterCustomerInput();

    Object.assign(input, {
      email: `customer${this.idCounter++}@test.com`,
      password: 'Test123!@#',
      firstName: 'Test',
      lastName: 'Customer',
      phone: '+1234567890',
      preferences: this.createCustomerPreferencesInput(),
      marketingOptIn: true,
      ...overrides,
    });

    return input;
  }

  static createCustomerPreferencesInput(
    overrides?: Partial<CustomerPreferencesInput>,
  ): CustomerPreferencesInput {
    const prefs = new CustomerPreferencesInput();

    Object.assign(prefs, {
      emailMarketing: true,
      smsMarketing: false,
      pushNotifications: false,
      currency: 'USD',
      language: 'en',
      timezone: 'America/New_York',
      ...overrides,
    });

    return prefs;
  }

  static createUpdateCustomerProfileInput(
    overrides?: Partial<UpdateCustomerProfileInput>,
  ): UpdateCustomerProfileInput {
    const input = new UpdateCustomerProfileInput();

    Object.assign(input, {
      firstName: 'Updated',
      lastName: 'Name',
      phone: '+9876543210',
      dateOfBirth: '1995-05-15',
      preferences: this.createCustomerPreferencesInput(),
      marketingOptIn: false,
      ...overrides,
    });

    return input;
  }

  static createCreateAddressInput(
    overrides?: Partial<CreateAddressInput>,
  ): CreateAddressInput {
    const input = new CreateAddressInput();

    Object.assign(input, {
      type: AddressType.SHIPPING,
      label: 'Office',
      firstName: 'John',
      lastName: 'Doe',
      company: 'Acme Corp',
      street: '456 Oak Ave',
      street2: 'Suite 200',
      city: 'Los Angeles',
      state: 'CA',
      postalCode: '90001',
      country: 'US',
      phone: '+3105551234',
      isDefault: false,
      ...overrides,
    });

    return input;
  }

  static createUpdateAddressInput(
    overrides?: Partial<UpdateAddressInput>,
  ): UpdateAddressInput {
    const input = new UpdateAddressInput();

    Object.assign(input, {
      id: `address-${this.idCounter++}`,
      street: '789 Pine Rd',
      city: 'Chicago',
      state: 'IL',
      postalCode: '60601',
      ...overrides,
    });

    return input;
  }

  static createAuthResponse(user?: User): AuthResponse {
    const authUser = user || this.createUser();
    return {
      accessToken: 'mock-jwt-token',
      refreshToken: 'mock-refresh-token',
      user: authUser,
    };
  }

  static createTenantContext(
    overrides?: Partial<ITenantContext>,
  ): ITenantContext {
    return {
      organizationId: toOrganizationId('org-1'),
      companyId: toCompanyId('comp-1'),
      ...overrides,
    };
  }

  static createMockRepository() {
    return {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getOne: jest.fn(),
        getMany: jest.fn(),
      })),
      manager: {
        transaction: jest.fn(),
        findOne: jest.fn(),
        save: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
    };
  }

  static resetIdCounter() {
    this.idCounter = 1;
  }
}
