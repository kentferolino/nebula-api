import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../../modules/auth/entities/user.entity';
import { Logger } from '@nestjs/common';

async function seed() {
  const logger = new Logger('Seed');

  // Create application context
  const app = await NestFactory.createApplicationContext(AppModule);

  // Get the DataSource
  const dataSource = app.get(DataSource);

  try {
    logger.log('Starting database seed...');

    // Clear existing data (be careful in production!)
    await dataSource.query('DELETE FROM refresh_tokens');
    await dataSource.query('DELETE FROM users');
    logger.log('Cleared existing data');

    // Create users
    const userRepository = dataSource.getRepository(User);

    // Hash passwords
    const defaultPassword = await bcrypt.hash('Password123!', 10);

    // Super Admin
    const superAdmin = userRepository.create({
      email: 'superadmin@nebula.com',
      password: defaultPassword,
      firstName: 'Super',
      lastName: 'Admin',
      role: UserRole.SUPER_ADMIN,
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(superAdmin);
    logger.log('Created Super Admin user');

    // Organization Admin (Acme Corp)
    const orgAdmin = userRepository.create({
      email: 'admin@acmecorp.com',
      password: defaultPassword,
      firstName: 'John',
      lastName: 'Smith',
      role: UserRole.ORGANIZATION_ADMIN,
      organizationId: 'org_acme_001',
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(orgAdmin);
    logger.log('Created Organization Admin for Acme Corp');

    // Company Admin (Acme Corp - Store 1)
    const companyAdmin = userRepository.create({
      email: 'manager@acmestore1.com',
      password: defaultPassword,
      firstName: 'Jane',
      lastName: 'Doe',
      role: UserRole.COMPANY_ADMIN,
      organizationId: 'org_acme_001',
      companyId: 'comp_acme_store1',
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(companyAdmin);
    logger.log('Created Company Admin for Acme Store 1');

    // Company User (Acme Corp - Store 1)
    const companyUser = userRepository.create({
      email: 'staff@acmestore1.com',
      password: defaultPassword,
      firstName: 'Bob',
      lastName: 'Wilson',
      role: UserRole.COMPANY_USER,
      organizationId: 'org_acme_001',
      companyId: 'comp_acme_store1',
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(companyUser);
    logger.log('Created Company User for Acme Store 1');

    // Customer 1
    const customer1 = userRepository.create({
      email: 'customer1@example.com',
      password: defaultPassword,
      firstName: 'Alice',
      lastName: 'Johnson',
      role: UserRole.CUSTOMER,
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(customer1);
    logger.log('Created Customer 1');

    // Customer 2
    const customer2 = userRepository.create({
      email: 'customer2@example.com',
      password: defaultPassword,
      firstName: 'Charlie',
      lastName: 'Brown',
      role: UserRole.CUSTOMER,
      emailVerified: false,
      isActive: true,
    });
    await userRepository.save(customer2);
    logger.log('Created Customer 2');

    // Organization Admin (TechStart Inc)
    const techOrgAdmin = userRepository.create({
      email: 'admin@techstart.com',
      password: defaultPassword,
      firstName: 'Sarah',
      lastName: 'Connor',
      role: UserRole.ORGANIZATION_ADMIN,
      organizationId: 'org_tech_001',
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(techOrgAdmin);
    logger.log('Created Organization Admin for TechStart Inc');

    // Company Admin (TechStart - Online Store)
    const techCompanyAdmin = userRepository.create({
      email: 'manager@techstart-online.com',
      password: defaultPassword,
      firstName: 'Mike',
      lastName: 'Ross',
      role: UserRole.COMPANY_ADMIN,
      organizationId: 'org_tech_001',
      companyId: 'comp_tech_online',
      emailVerified: true,
      isActive: true,
    });
    await userRepository.save(techCompanyAdmin);
    logger.log('Created Company Admin for TechStart Online Store');

    // Inactive user
    const inactiveUser = userRepository.create({
      email: 'inactive@example.com',
      password: defaultPassword,
      firstName: 'Inactive',
      lastName: 'User',
      role: UserRole.CUSTOMER,
      emailVerified: true,
      isActive: false,
    });
    await userRepository.save(inactiveUser);
    logger.log('Created Inactive User');

    logger.log('✅ Database seed completed successfully!');
    logger.log('');
    logger.log('📝 Test Credentials:');
    logger.log('====================');
    logger.log('All users have the password: Password123!');
    logger.log('');
    logger.log('Super Admin:');
    logger.log('  Email: superadmin@nebula.com');
    logger.log('');
    logger.log('Organization Admins:');
    logger.log('  Email: admin@acmecorp.com (Acme Corp)');
    logger.log('  Email: admin@techstart.com (TechStart Inc)');
    logger.log('');
    logger.log('Company Admins:');
    logger.log('  Email: manager@acmestore1.com (Acme Store 1)');
    logger.log('  Email: manager@techstart-online.com (TechStart Online)');
    logger.log('');
    logger.log('Company User:');
    logger.log('  Email: staff@acmestore1.com');
    logger.log('');
    logger.log('Customers:');
    logger.log('  Email: customer1@example.com (verified)');
    logger.log('  Email: customer2@example.com (not verified)');
    logger.log('  Email: inactive@example.com (inactive account)');
    logger.log('====================');
  } catch (error) {
    logger.error('Error seeding database:', error);
    throw error;
  } finally {
    await app.close();
  }
}

// Run the seed
seed()
  .then(() => {
    console.log('Seed completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
