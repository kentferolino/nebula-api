import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../entities/company.entity';
import { CreateCompanyInput } from '../dto/create-company.input';
import { UpdateCompanyInput } from '../dto/update-company.input';
import { OrganizationService } from './organization.service';

@Injectable()
export class CompanyService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    private readonly organizationService: OrganizationService,
  ) {}

  async create(input: CreateCompanyInput): Promise<Company> {
    // Verify organization exists
    await this.organizationService.findOne(input.organizationId);

    // Check if code already exists for this organization
    const existing = await this.companyRepository.findOne({
      where: {
        organizationId: input.organizationId,
        code: input.code,
      },
    });

    if (existing) {
      throw new ConflictException(
        `Company with code '${input.code}' already exists in this organization`,
      );
    }

    const company = this.companyRepository.create({
      ...input,
      settings: {},
      isActive: true,
    });

    return this.companyRepository.save(company);
  }

  async findAll(organizationId?: string): Promise<Company[]> {
    const where = organizationId ? { organizationId } : {};

    // Use tenant repository which will automatically filter by tenant context
    return this.companyRepository.find({
      where,
      relations: ['organization'],
      order: { createdAt: 'DESC' },
    });
  }

  async findAllByOrganization(organizationId: string): Promise<Company[]> {
    return this.companyRepository.find({
      where: { organizationId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Company> {
    const company = await this.companyRepository.findOne({
      where: { id },
      relations: ['organization'],
    });

    if (!company) {
      throw new NotFoundException(`Company with ID '${id}' not found`);
    }

    return company;
  }

  async findByCode(organizationId: string, code: string): Promise<Company> {
    const company = await this.companyRepository.findOne({
      where: { organizationId, code },
      relations: ['organization'],
    });

    if (!company) {
      throw new NotFoundException(
        `Company with code '${code}' not found in organization`,
      );
    }

    return company;
  }

  async update(input: UpdateCompanyInput): Promise<Company> {
    const company = await this.findOne(input.id);

    // If updating code, check for conflicts within the organization
    if (input.code && input.code !== company.code) {
      const existing = await this.companyRepository.findOne({
        where: {
          organizationId: company.organizationId,
          code: input.code,
        },
      });

      if (existing) {
        throw new ConflictException(
          `Company with code '${input.code}' already exists in this organization`,
        );
      }
    }

    // Don't allow changing organizationId
    const { organizationId, ...updateData } = input;
    if (organizationId && organizationId !== company.organizationId) {
      throw new ForbiddenException('Cannot change company organization');
    }

    Object.assign(company, updateData);
    return this.companyRepository.save(company);
  }

  async remove(id: string): Promise<boolean> {
    const company = await this.findOne(id); // Verify company exists
    await this.companyRepository.remove(company);
    return true;
  }

  async toggleActive(id: string): Promise<Company> {
    const company = await this.findOne(id);
    company.isActive = !company.isActive;
    return this.companyRepository.save(company);
  }

  async updateSettings(
    id: string,
    settings: Record<string, any>,
  ): Promise<Company> {
    const company = await this.findOne(id);
    company.settings = { ...company.settings, ...settings };
    return this.companyRepository.save(company);
  }

  async validateCompanyAccess(
    companyId: string,
    organizationId: string,
  ): Promise<boolean> {
    const company = await this.findOne(companyId);
    return company.organizationId === organizationId;
  }

  async getCompanyStats(id: string): Promise<{
    isActive: boolean;
    daysSinceCreation: number;
    organization: {
      id: string;
      name: string;
      subscriptionPlan: string;
    };
  }> {
    const company = await this.findOne(id);

    const now = new Date();
    const created = new Date(company.createdAt);
    const daysSinceCreation = Math.floor(
      (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24),
    );

    return {
      isActive: company.isActive,
      daysSinceCreation,
      organization: {
        id: company.organization.id,
        name: company.organization.name,
        subscriptionPlan: company.organization.subscriptionPlan,
      },
    };
  }
}
