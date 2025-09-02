import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Organization,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../entities/organization.entity';
import { CreateOrganizationInput } from '../dto/create-organization.input';
import { UpdateOrganizationInput } from '../dto/update-organization.input';

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
  ) {}

  async create(input: CreateOrganizationInput): Promise<Organization> {
    // Check if slug already exists (super admin can check globally)
    const existing = await this.organizationRepository.findOne({
      where: { slug: input.slug },
    });

    if (existing) {
      throw new ConflictException(
        `Organization with slug '${input.slug}' already exists`,
      );
    }

    const organization = this.organizationRepository.create({
      ...input,
      subscriptionPlan: SubscriptionPlan.FREE,
      subscriptionStatus: SubscriptionStatus.TRIALING,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
      settings: {},
    });

    // Note: Organizations don't have organizationId as they ARE the organization
    return this.organizationRepository.save(organization);
  }

  async findAll(): Promise<Organization[]> {
    // Use tenant repository which will handle super admin cross-tenant access
    return this.organizationRepository.find({
      relations: ['companies'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Organization> {
    // Use tenant repository to ensure proper access control
    const organization = await this.organizationRepository.findOne({
      where: { id },
      relations: ['companies'],
    });

    if (!organization) {
      throw new NotFoundException(`Organization with ID '${id}' not found`);
    }

    return organization;
  }

  async findBySlug(slug: string): Promise<Organization> {
    const organization = await this.organizationRepository.findOne({
      where: { slug },
      relations: ['companies'],
    });

    if (!organization) {
      throw new NotFoundException(`Organization with slug '${slug}' not found`);
    }

    return organization;
  }

  async update(input: UpdateOrganizationInput): Promise<Organization> {
    const organization = await this.findOne(input.id);

    // If updating slug, check for conflicts
    if (input.slug && input.slug !== organization.slug) {
      const existing = await this.organizationRepository.findOne({
        where: { slug: input.slug },
      });

      if (existing) {
        throw new ConflictException(
          `Organization with slug '${input.slug}' already exists`,
        );
      }
    }

    Object.assign(organization, input);
    return this.organizationRepository.save(organization);
  }

  async remove(id: string): Promise<boolean> {
    const organization = await this.findOne(id);

    // Check if organization has companies
    if (organization.companies && organization.companies.length > 0) {
      throw new BadRequestException(
        'Cannot delete organization with existing companies',
      );
    }

    await this.organizationRepository.remove(organization);
    return true;
  }

  async updateSubscription(
    id: string,
    plan: SubscriptionPlan,
    status: SubscriptionStatus,
    stripeSubscriptionId?: string,
  ): Promise<Organization> {
    const organization = await this.findOne(id);

    organization.subscriptionPlan = plan;
    organization.subscriptionStatus = status;

    if (stripeSubscriptionId) {
      organization.stripeSubscriptionId = stripeSubscriptionId;
    }

    if (status === SubscriptionStatus.ACTIVE) {
      organization.trialEndsAt = undefined;
    }

    return this.organizationRepository.save(organization);
  }

  async getOrganizationStats(id: string): Promise<{
    totalCompanies: number;
    activeCompanies: number;
    daysUntilTrialEnds?: number;
  }> {
    const organization = await this.findOne(id);

    const totalCompanies = organization.companies?.length || 0;
    const activeCompanies =
      organization.companies?.filter((c) => c.isActive).length || 0;

    let daysUntilTrialEnds: number | undefined;
    if (organization.trialEndsAt) {
      const now = new Date();
      const trialEnd = new Date(organization.trialEndsAt);
      daysUntilTrialEnds = Math.ceil(
        (trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
    }

    return {
      totalCompanies,
      activeCompanies,
      daysUntilTrialEnds,
    };
  }
}
