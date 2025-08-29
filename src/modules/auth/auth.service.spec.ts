import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { RegisterInput } from './dto/register.input';
import { LoginInput } from './dto/login.input';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let userRepository: Repository<User>;
  let refreshTokenRepository: Repository<RefreshToken>;
  let jwtService: JwtService;
  let configService: ConfigService;

  const mockUser: Partial<User> = {
    id: 'user-id',
    email: 'test@example.com',
    password: 'hashedPassword',
    firstName: 'Test',
    lastName: 'User',
    role: 'customer' as any,
    isActive: true,
    emailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRefreshToken: Partial<RefreshToken> = {
    id: 'token-id',
    token: 'refresh-token',
    userId: 'user-id',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    isRevoked: false,
  };

  const mockUserRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockRefreshTokenRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: mockRefreshTokenRepository,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userRepository = module.get<Repository<User>>(getRepositoryToken(User));
    refreshTokenRepository = module.get<Repository<RefreshToken>>(
      getRepositoryToken(RefreshToken),
    );
    jwtService = module.get<JwtService>(JwtService);
    configService = module.get<ConfigService>(ConfigService);

    // Reset mocks
    jest.clearAllMocks();
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    mockConfigService.get.mockReturnValue('test-secret');
  });

  describe('register', () => {
    const registerInput: RegisterInput = {
      email: 'new@example.com',
      password: 'SecurePass123!',
      firstName: 'New',
      lastName: 'User',
    };

    it('should register a new user successfully', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);
      mockUserRepository.create.mockReturnValue(mockUser);
      mockUserRepository.save.mockResolvedValue(mockUser);
      mockJwtService.signAsync.mockResolvedValue('access-token');
      mockJwtService.signAsync.mockResolvedValue('refresh-token');
      mockRefreshTokenRepository.create.mockReturnValue(mockRefreshToken);
      mockRefreshTokenRepository.save.mockResolvedValue(mockRefreshToken);

      const result = await service.register(registerInput);

      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { email: registerInput.email },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith(registerInput.password, 10);
      expect(mockUserRepository.create).toHaveBeenCalled();
      expect(mockUserRepository.save).toHaveBeenCalled();
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
    });

    it('should throw ConflictException if email already exists', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      await expect(service.register(registerInput)).rejects.toThrow(
        ConflictException,
      );
      expect(mockUserRepository.create).not.toHaveBeenCalled();
      expect(mockUserRepository.save).not.toHaveBeenCalled();
    });

    it('should validate password strength', async () => {
      const weakPasswordInput = {
        ...registerInput,
        password: '123', // Weak password
      };

      await expect(service.register(weakPasswordInput)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockUserRepository.findOne).not.toHaveBeenCalled();
    });

    it('should require uppercase letter in password', async () => {
      const noUppercaseInput = {
        ...registerInput,
        password: 'password123!',
      };

      await expect(service.register(noUppercaseInput)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should require special character in password', async () => {
      const noSpecialCharInput = {
        ...registerInput,
        password: 'Password123',
      };

      await expect(service.register(noSpecialCharInput)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('login', () => {
    const loginInput: LoginInput = {
      email: 'test@example.com',
      password: 'password',
    };

    it('should login user successfully', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockJwtService.signAsync.mockResolvedValue('access-token');
      mockJwtService.signAsync.mockResolvedValue('refresh-token');
      mockRefreshTokenRepository.create.mockReturnValue(mockRefreshToken);
      mockRefreshTokenRepository.save.mockResolvedValue(mockRefreshToken);

      const result = await service.login(loginInput);

      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { email: loginInput.email },
      });
      expect(bcrypt.compare).toHaveBeenCalledWith(
        loginInput.password,
        mockUser.password,
      );
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
    });

    it('should throw UnauthorizedException for non-existent user', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(service.login(loginInput)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for incorrect password', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(loginInput)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for inactive user', async () => {
      const inactiveUser = { ...mockUser, isActive: false };
      mockUserRepository.findOne.mockResolvedValue(inactiveUser);

      await expect(service.login(loginInput)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should update last login timestamp', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockJwtService.signAsync.mockResolvedValue('token');
      mockRefreshTokenRepository.create.mockReturnValue(mockRefreshToken);
      mockRefreshTokenRepository.save.mockResolvedValue(mockRefreshToken);

      await service.login(loginInput);

      expect(mockUserRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          lastLoginAt: expect.any(Date),
        }),
      );
    });
  });

  describe('logout', () => {
    it('should logout user successfully', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue(mockRefreshToken);
      mockRefreshTokenRepository.save.mockResolvedValue({
        ...mockRefreshToken,
        isRevoked: true,
      });

      const result = await service.logout('user-id', 'refresh-token');

      expect(mockRefreshTokenRepository.findOne).toHaveBeenCalledWith({
        where: { token: 'refresh-token', userId: 'user-id' },
      });
      expect(mockRefreshTokenRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ isRevoked: true }),
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('refreshTokens', () => {
    it('should refresh tokens successfully', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockRefreshTokenRepository.findOne.mockResolvedValue(mockRefreshToken);
      mockJwtService.signAsync.mockResolvedValue('new-access-token');
      mockJwtService.signAsync.mockResolvedValue('new-refresh-token');
      mockRefreshTokenRepository.create.mockReturnValue({
        ...mockRefreshToken,
        token: 'new-refresh-token',
      });
      mockRefreshTokenRepository.save.mockResolvedValue({
        ...mockRefreshToken,
        token: 'new-refresh-token',
      });

      const result = await service.refreshTokens('user-id', 'refresh-token');

      expect(mockRefreshTokenRepository.findOne).toHaveBeenCalledWith({
        where: { token: 'refresh-token', userId: 'user-id', isRevoked: false },
      });
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
    });

    it('should throw UnauthorizedException for invalid token', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockRefreshTokenRepository.findOne.mockResolvedValue(null);

      await expect(
        service.refreshTokens('user-id', 'invalid-token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for expired token', async () => {
      const expiredToken = {
        ...mockRefreshToken,
        expiresAt: new Date(Date.now() - 1000), // Expired
      };
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockRefreshTokenRepository.findOne.mockResolvedValue(expiredToken);

      await expect(
        service.refreshTokens('user-id', 'refresh-token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should revoke old token when refreshing', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockRefreshTokenRepository.findOne.mockResolvedValue(mockRefreshToken);
      mockJwtService.signAsync.mockResolvedValue('new-token');
      mockRefreshTokenRepository.create.mockReturnValue(mockRefreshToken);
      mockRefreshTokenRepository.save.mockResolvedValue(mockRefreshToken);

      await service.refreshTokens('user-id', 'refresh-token');

      expect(mockRefreshTokenRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          isRevoked: true,
        }),
      );
    });
  });

  describe('changePassword', () => {
    it('should change password successfully', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');
      mockRefreshTokenRepository.update.mockResolvedValue({ affected: 1 });

      const result = await service.changePassword(
        'user-id',
        'currentPassword',
        'NewPassword123!',
      );

      expect(bcrypt.compare).toHaveBeenCalledWith(
        'currentPassword',
        'hashedPassword',
      );
      expect(bcrypt.hash).toHaveBeenCalledWith('NewPassword123!', 10);
      expect(mockUserRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          password: 'newHashedPassword',
        }),
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw UnauthorizedException for incorrect current password', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.changePassword('user-id', 'wrongPassword', 'NewPassword123!'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should validate new password strength', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(
        service.changePassword('user-id', 'currentPassword', 'weak'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should revoke all refresh tokens after password change', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');
      mockRefreshTokenRepository.update.mockResolvedValue({ affected: 1 });

      await service.changePassword(
        'user-id',
        'currentPassword',
        'NewPassword123!',
      );

      expect(mockRefreshTokenRepository.update).toHaveBeenCalledWith(
        { userId: 'user-id', isRevoked: false },
        { isRevoked: true },
      );
    });
  });

  describe('validateUser', () => {
    it('should return user if valid', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.validateUser('user-id');

      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'user-id', isActive: true },
      });
      expect(result).toEqual(mockUser);
    });

    it('should return null if user not found', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const result = await service.validateUser('non-existent');

      expect(result).toBeNull();
    });

    it('should return null if user is inactive', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const result = await service.validateUser('user-id');

      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'user-id', isActive: true },
      });
      expect(result).toBeNull();
    });
  });

  describe('revokeAllRefreshTokens', () => {
    it('should revoke all tokens for a user', async () => {
      mockRefreshTokenRepository.update.mockResolvedValue({ affected: 5 });

      const result = await service.revokeAllRefreshTokens('user-id');

      expect(mockRefreshTokenRepository.update).toHaveBeenCalledWith(
        { userId: 'user-id', isRevoked: false },
        { isRevoked: true },
      );
      expect(result).toEqual({ success: true });
    });
  });
});