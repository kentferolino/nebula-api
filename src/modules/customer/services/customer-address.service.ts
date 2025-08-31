import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CustomerAddress } from '../entities/customer-address.entity';
import { CreateAddressInput } from '../dto/create-address.input';
import { UpdateAddressInput } from '../dto/update-address.input';
import type { CompanyId } from '../../../common/types/branded-types';

@Injectable()
export class CustomerAddressService {
  private readonly logger = new Logger(CustomerAddressService.name);

  constructor(
    @InjectRepository(CustomerAddress)
    private readonly addressRepository: Repository<CustomerAddress>,
  ) {}

  async createAddress(
    customerProfileId: string,
    companyId: CompanyId,
    input: CreateAddressInput,
  ): Promise<CustomerAddress> {
    // If this is set as default, unset other defaults
    if (input.isDefault) {
      await this.addressRepository.update(
        { customerProfileId, companyId, isDefault: true },
        { isDefault: false },
      );
    }

    const address = this.addressRepository.create({
      ...input,
      customerProfileId,
      companyId,
      isActive: true,
    });

    const savedAddress = await this.addressRepository.save(address);
    this.logger.log(
      `Address created for customer profile: ${customerProfileId}`,
    );
    return savedAddress;
  }

  async findAllByCustomer(
    customerProfileId: string,
    companyId: CompanyId,
  ): Promise<CustomerAddress[]> {
    return this.addressRepository.find({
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
  }

  async findById(id: string, companyId: CompanyId): Promise<CustomerAddress> {
    const address = await this.addressRepository.findOne({
      where: { id, companyId },
    });

    if (!address) {
      throw new NotFoundException('Address not found');
    }

    return address;
  }

  async updateAddress(
    id: string,
    companyId: CompanyId,
    input: UpdateAddressInput,
  ): Promise<CustomerAddress> {
    const address = await this.findById(id, companyId);

    // If setting as default, unset other defaults
    if (input.isDefault && !address.isDefault) {
      await this.addressRepository.update(
        {
          customerProfileId: address.customerProfileId,
          companyId,
          isDefault: true,
        },
        { isDefault: false },
      );
    }

    // Update address fields
    Object.assign(address, input);

    const updatedAddress = await this.addressRepository.save(address);
    this.logger.log(`Address updated: ${id}`);
    return updatedAddress;
  }

  async deleteAddress(id: string, companyId: CompanyId): Promise<void> {
    const address = await this.findById(id, companyId);

    if (address.isDefault) {
      throw new BadRequestException(
        'Cannot delete default address. Please set another address as default first.',
      );
    }

    // Soft delete by setting isActive to false
    address.isActive = false;
    await this.addressRepository.save(address);
    this.logger.log(`Address soft deleted: ${id}`);
  }

  async setDefaultAddress(
    id: string,
    companyId: CompanyId,
    customerProfileId: string,
  ): Promise<CustomerAddress> {
    const address = await this.findById(id, companyId);

    if (address.customerProfileId !== customerProfileId) {
      throw new BadRequestException('Address does not belong to this customer');
    }

    // Unset other defaults
    await this.addressRepository.update(
      { customerProfileId, companyId, isDefault: true },
      { isDefault: false },
    );

    // Set this as default
    address.isDefault = true;
    const updatedAddress = await this.addressRepository.save(address);
    this.logger.log(`Address set as default: ${id}`);
    return updatedAddress;
  }

  async getDefaultAddress(
    customerProfileId: string,
    companyId: CompanyId,
  ): Promise<CustomerAddress | null> {
    return this.addressRepository.findOne({
      where: {
        customerProfileId,
        companyId,
        isDefault: true,
        isActive: true,
      },
    });
  }
}
