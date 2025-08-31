import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CustomerAddressService } from './customer-address.service';
import { CustomerAddress } from '../entities/customer-address.entity';
import { CustomerTestFactory } from '../../../../test/factories/customer-test.factory';
import { toCompanyId } from '../../../common/types/branded-types';

describe('CustomerAddressService', () => {
  let service: CustomerAddressService;

  const mockRepository = CustomerTestFactory.createMockRepository();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerAddressService,
        {
          provide: getRepositoryToken(CustomerAddress),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<CustomerAddressService>(CustomerAddressService);

    jest.clearAllMocks();
    CustomerTestFactory.resetIdCounter();
  });

  describe('createAddress', () => {
    const customerProfileId = 'profile-1';
    const companyId = toCompanyId('comp-1');
    const addressInput = CustomerTestFactory.createCreateAddressInput();

    it('should create a new address successfully', async () => {
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        customerProfileId,
        companyId,
        ...addressInput,
      });
      mockRepository.create.mockReturnValue(mockAddress);
      mockRepository.save.mockResolvedValue(mockAddress);
      mockRepository.update.mockResolvedValue({ affected: 0 });

      const result = await service.createAddress(
        customerProfileId,
        companyId,
        addressInput,
      );

      expect(result).toEqual(mockAddress);
      expect(mockRepository.create).toHaveBeenCalledWith({
        ...addressInput,
        customerProfileId,
        companyId,
        isActive: true,
      });
      expect(mockRepository.save).toHaveBeenCalledWith(mockAddress);
    });

    it('should unset other default addresses when creating a default address', async () => {
      const defaultAddressInput = { ...addressInput, isDefault: true };
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        customerProfileId,
        companyId,
        isDefault: true,
      });
      mockRepository.create.mockReturnValue(mockAddress);
      mockRepository.save.mockResolvedValue(mockAddress);
      mockRepository.update.mockResolvedValue({ affected: 1 });

      await service.createAddress(
        customerProfileId,
        companyId,
        defaultAddressInput,
      );

      expect(mockRepository.update).toHaveBeenCalledWith(
        { customerProfileId, companyId, isDefault: true },
        { isDefault: false },
      );
      expect(mockRepository.create).toHaveBeenCalled();
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should not update other addresses if new address is not default', async () => {
      const nonDefaultInput = { ...addressInput, isDefault: false };
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        customerProfileId,
        companyId,
        isDefault: false,
      });
      mockRepository.create.mockReturnValue(mockAddress);
      mockRepository.save.mockResolvedValue(mockAddress);

      await service.createAddress(
        customerProfileId,
        companyId,
        nonDefaultInput,
      );

      expect(mockRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('findAllByCustomer', () => {
    const customerProfileId = 'profile-1';
    const companyId = toCompanyId('comp-1');

    it('should return all active addresses for a customer', async () => {
      const mockAddresses = [
        CustomerTestFactory.createCustomerAddress({ isDefault: true }),
        CustomerTestFactory.createCustomerAddress({ isDefault: false }),
      ];
      mockRepository.find.mockResolvedValue(mockAddresses);

      const result = await service.findAllByCustomer(
        customerProfileId,
        companyId,
      );

      expect(result).toEqual(mockAddresses);
      expect(mockRepository.find).toHaveBeenCalledWith({
        where: {
          customerProfileId,
          companyId,
          isActive: true,
        },
        order: {
          isDefault: 'DESC',
          createdAt: 'DESC',
        },
      });
    });

    it('should return empty array if no addresses found', async () => {
      mockRepository.find.mockResolvedValue([]);

      const result = await service.findAllByCustomer(
        customerProfileId,
        companyId,
      );

      expect(result).toEqual([]);
    });

    it('should order addresses with default first', async () => {
      const defaultAddress = CustomerTestFactory.createCustomerAddress({
        id: 'addr-1',
        isDefault: true,
        createdAt: new Date('2024-01-02'),
      });
      const oldAddress = CustomerTestFactory.createCustomerAddress({
        id: 'addr-2',
        isDefault: false,
        createdAt: new Date('2024-01-01'),
      });
      const newAddress = CustomerTestFactory.createCustomerAddress({
        id: 'addr-3',
        isDefault: false,
        createdAt: new Date('2024-01-03'),
      });

      mockRepository.find.mockResolvedValue([
        defaultAddress,
        newAddress,
        oldAddress,
      ]);

      await service.findAllByCustomer(customerProfileId, companyId);

      expect(mockRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          order: {
            isDefault: 'DESC',
            createdAt: 'DESC',
          },
        }),
      );
    });
  });

  describe('findById', () => {
    const addressId = 'address-1';
    const companyId = toCompanyId('comp-1');

    it('should find address by id and companyId', async () => {
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
      });
      mockRepository.findOne.mockResolvedValue(mockAddress);

      const result = await service.findById(addressId, companyId);

      expect(result).toEqual(mockAddress);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: addressId, companyId },
      });
    });

    it('should throw NotFoundException if address not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findById(addressId, companyId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateAddress', () => {
    const addressId = 'address-1';
    const companyId = toCompanyId('comp-1');
    const customerProfileId = 'profile-1';
    const updateInput = CustomerTestFactory.createUpdateAddressInput({
      id: addressId,
    });

    it('should update address successfully', async () => {
      const existingAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        customerProfileId,
        isDefault: false,
      });
      const updatedAddress = { ...existingAddress, ...updateInput };

      mockRepository.findOne.mockResolvedValue(existingAddress);
      mockRepository.save.mockResolvedValue(updatedAddress);
      mockRepository.update.mockResolvedValue({ affected: 0 });

      const result = await service.updateAddress(
        addressId,
        companyId,
        updateInput,
      );

      expect(result).toEqual(updatedAddress);
      expect(mockRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          ...updateInput,
        }),
      );
    });

    it('should unset other defaults when setting address as default', async () => {
      const existingAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        customerProfileId,
        isDefault: false,
      });
      const updateToDefault = { ...updateInput, isDefault: true };

      mockRepository.findOne.mockResolvedValue(existingAddress);
      mockRepository.save.mockResolvedValue({
        ...existingAddress,
        isDefault: true,
      });
      mockRepository.update.mockResolvedValue({ affected: 1 });

      await service.updateAddress(addressId, companyId, updateToDefault);

      expect(mockRepository.update).toHaveBeenCalledWith(
        {
          customerProfileId: existingAddress.customerProfileId,
          companyId,
          isDefault: true,
        },
        { isDefault: false },
      );
    });

    it('should not update other addresses if already default', async () => {
      const existingAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        isDefault: true,
      });
      const updateToDefault = { ...updateInput, isDefault: true };

      mockRepository.findOne.mockResolvedValue(existingAddress);
      mockRepository.save.mockResolvedValue(existingAddress);

      await service.updateAddress(addressId, companyId, updateToDefault);

      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if address not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.updateAddress(addressId, companyId, updateInput),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteAddress', () => {
    const addressId = 'address-1';
    const companyId = toCompanyId('comp-1');

    it('should soft delete address by setting isActive to false', async () => {
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        isDefault: false,
        isActive: true,
      });
      mockRepository.findOne.mockResolvedValue(mockAddress);
      mockRepository.save.mockResolvedValue({
        ...mockAddress,
        isActive: false,
      });

      await service.deleteAddress(addressId, companyId);

      expect(mockAddress.isActive).toBe(false);
      expect(mockRepository.save).toHaveBeenCalledWith(mockAddress);
    });

    it('should throw BadRequestException if trying to delete default address', async () => {
      const defaultAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        isDefault: true,
      });
      mockRepository.findOne.mockResolvedValue(defaultAddress);

      await expect(service.deleteAddress(addressId, companyId)).rejects.toThrow(
        BadRequestException,
      );

      expect(mockRepository.save).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if address not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.deleteAddress(addressId, companyId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('setDefaultAddress', () => {
    const addressId = 'address-1';
    const companyId = toCompanyId('comp-1');
    const customerProfileId = 'profile-1';

    it('should set address as default successfully', async () => {
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        customerProfileId,
        isDefault: false,
      });
      mockRepository.findOne.mockResolvedValue(mockAddress);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockRepository.save.mockResolvedValue({
        ...mockAddress,
        isDefault: true,
      });

      const result = await service.setDefaultAddress(
        addressId,
        companyId,
        customerProfileId,
      );

      expect(result.isDefault).toBe(true);
      expect(mockRepository.update).toHaveBeenCalledWith(
        { customerProfileId, companyId, isDefault: true },
        { isDefault: false },
      );
      expect(mockRepository.save).toHaveBeenCalledWith(mockAddress);
    });

    it('should throw BadRequestException if address belongs to different customer', async () => {
      const mockAddress = CustomerTestFactory.createCustomerAddress({
        id: addressId,
        companyId,
        customerProfileId: 'different-profile',
      });
      mockRepository.findOne.mockResolvedValue(mockAddress);

      await expect(
        service.setDefaultAddress(addressId, companyId, customerProfileId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if address not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.setDefaultAddress(addressId, companyId, customerProfileId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getDefaultAddress', () => {
    const customerProfileId = 'profile-1';
    const companyId = toCompanyId('comp-1');

    it('should return default address if exists', async () => {
      const defaultAddress = CustomerTestFactory.createCustomerAddress({
        customerProfileId,
        companyId,
        isDefault: true,
        isActive: true,
      });
      mockRepository.findOne.mockResolvedValue(defaultAddress);

      const result = await service.getDefaultAddress(
        customerProfileId,
        companyId,
      );

      expect(result).toEqual(defaultAddress);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          customerProfileId,
          companyId,
          isDefault: true,
          isActive: true,
        },
      });
    });

    it('should return null if no default address exists', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await service.getDefaultAddress(
        customerProfileId,
        companyId,
      );

      expect(result).toBeNull();
    });
  });
});
