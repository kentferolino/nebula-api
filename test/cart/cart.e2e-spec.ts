import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';
import { faker } from '@faker-js/faker';
import { CartTestFactory } from '../factories/cart-test.factory';
import { Cart, CartStatus } from '../../src/modules/cart/entities/cart.entity';
import { CartItem } from '../../src/modules/cart/entities/cart-item.entity';
import { Product } from '../../src/modules/product/entities/product.entity';
import { Organization } from '../../src/modules/tenant/entities/organization.entity';
import { Company } from '../../src/modules/tenant/entities/company.entity';
import { User, UserRole } from '../../src/modules/auth/entities/user.entity';
import {
  toOrganizationId,
  toCompanyId,
} from '../../src/common/types/branded-types';
import * as jwt from 'jsonwebtoken';

describe('Cart E2E Tests', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let cartTestFactory: CartTestFactory;
  let authToken: string;
  let testOrganization: Organization;
  let testCompany: Company;
  let testUser: User;
  let testProducts: Product[];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);
    cartTestFactory = new CartTestFactory(dataSource);

    // Setup test data
    await setupTestData();
  });

  afterAll(async () => {
    // Clean up test data
    await cleanupTestData();
    await app.close();
  });

  async function setupTestData() {
    // Create test organization
    testOrganization = await dataSource.getRepository(Organization).save({
      id: faker.string.uuid(),
      name: 'Test Organization',
      slug: 'test-org',
      settings: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Create test company
    testCompany = await dataSource.getRepository(Company).save({
      id: faker.string.uuid(),
      organizationId: toOrganizationId(testOrganization.id),
      name: 'Test Company',
      subdomain: 'test-company',
      settings: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Create test user
    testUser = await dataSource.getRepository(User).save({
      id: faker.string.uuid(),
      email: faker.internet.email(),
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      passwordHash: 'hashed_password',
      organizationId: toOrganizationId(testOrganization.id),
      role: UserRole.CUSTOMER,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Create test products
    testProducts = await Promise.all(
      Array(5)
        .fill(null)
        .map((_, i) =>
          dataSource.getRepository(Product).save({
            id: faker.string.uuid(),
            organizationId: toOrganizationId(testOrganization.id),
            companyId: toCompanyId(testCompany.id),
            name: `Test Product ${i + 1}`,
            description: faker.commerce.productDescription(),
            sku: `SKU-${i + 1}`,
            price: parseFloat(faker.commerce.price({ min: 10, max: 100 })),
            currency: 'USD',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        ),
    );

    // Generate auth token
    authToken = jwt.sign(
      {
        sub: testUser.id,
        email: testUser.email,
        organizationId: testOrganization.id,
        companyId: testCompany.id,
        role: UserRole.CUSTOMER,
      },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' },
    );
  }

  async function cleanupTestData() {
    // Clean up in reverse order of dependencies
    await dataSource.getRepository(CartItem).delete({});
    await dataSource.getRepository(Cart).delete({});
    await dataSource.getRepository(Product).delete({
      companyId: toCompanyId(testCompany.id),
    });
    await dataSource.getRepository(User).delete({ id: testUser.id });
    await dataSource.getRepository(Company).delete({ id: testCompany.id });
    await dataSource.getRepository(Organization).delete({
      id: testOrganization.id,
    });
  }

  describe('Cart Lifecycle', () => {
    describe('POST /graphql - Create Cart', () => {
      it('should create a new cart for authenticated user', async () => {
        const mutation = `
          mutation CreateCart {
            createCart {
              id
              status
              customerId
              currency
              subtotal
              total
              items {
                id
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ query: mutation })
          .expect(200);

        expect(response.body.data.createCart).toBeDefined();
        expect(response.body.data.createCart.status).toBe(CartStatus.ACTIVE);
        expect(response.body.data.createCart.customerId).toBe(testUser.id);
        expect(response.body.data.createCart.items).toEqual([]);
      });

      it('should create a guest cart with session', async () => {
        const sessionId = faker.string.uuid();
        const mutation = `
          mutation CreateGuestCart($sessionId: String!) {
            createGuestCart(sessionId: $sessionId) {
              id
              status
              sessionId
              customerId
              items {
                id
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: mutation,
            variables: { sessionId },
          })
          .expect(200);

        expect(response.body.data.createGuestCart).toBeDefined();
        expect(response.body.data.createGuestCart.status).toBe(
          CartStatus.ACTIVE,
        );
        expect(response.body.data.createGuestCart.sessionId).toBe(sessionId);
        expect(response.body.data.createGuestCart.customerId).toBeNull();
      });
    });

    describe('POST /graphql - Add Items to Cart', () => {
      let activeCart: any;

      beforeEach(async () => {
        // Create a cart for testing
        const mutation = `
          mutation CreateCart {
            createCart {
              id
              status
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ query: mutation });

        activeCart = response.body.data.createCart;
      });

      it('should add item to cart', async () => {
        const product = testProducts[0];
        const mutation = `
          mutation AddToCart($input: AddCartItemInput!) {
            addToCart(input: $input) {
              id
              items {
                id
                productId
                quantity
                priceAtAdded
              }
              subtotal
              total
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                cartId: activeCart.id,
                productId: product.id,
                quantity: 2,
              },
            },
          })
          .expect(200);

        expect(response.body.data.addToCart).toBeDefined();
        expect(response.body.data.addToCart.items).toHaveLength(1);
        expect(response.body.data.addToCart.items[0].productId).toBe(
          product.id,
        );
        expect(response.body.data.addToCart.items[0].quantity).toBe(2);
        expect(response.body.data.addToCart.subtotal).toBeGreaterThan(0);
      });

      it('should update quantity when adding same product again', async () => {
        const product = testProducts[0];

        // Add item first time
        await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) {
                  id
                }
              }
            `,
            variables: {
              input: {
                cartId: activeCart.id,
                productId: product.id,
                quantity: 2,
              },
            },
          });

        // Add same item again
        const mutation = `
          mutation AddToCart($input: AddCartItemInput!) {
            addToCart(input: $input) {
              id
              items {
                productId
                quantity
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                cartId: activeCart.id,
                productId: product.id,
                quantity: 3,
              },
            },
          })
          .expect(200);

        expect(response.body.data.addToCart.items).toHaveLength(1);
        expect(response.body.data.addToCart.items[0].quantity).toBe(5); // 2 + 3
      });

      it('should handle multiple different products', async () => {
        const mutations = testProducts.slice(0, 3).map((product, index) =>
          request(app.getHttpServer())
            .post('/graphql')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
              query: `
                mutation AddToCart($input: AddCartItemInput!) {
                  addToCart(input: $input) {
                    id
                  }
                }
              `,
              variables: {
                input: {
                  cartId: activeCart.id,
                  productId: product.id,
                  quantity: index + 1,
                },
              },
            }),
        );

        await Promise.all(mutations);

        // Get cart to verify
        const query = `
          query GetCart($id: ID!) {
            cart(id: $id) {
              items {
                productId
                quantity
              }
              subtotal
              total
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query,
            variables: { id: activeCart.id },
          })
          .expect(200);

        expect(response.body.data.cart.items).toHaveLength(3);
        expect(response.body.data.cart.subtotal).toBeGreaterThan(0);
      });
    });

    describe('POST /graphql - Update Cart Items', () => {
      let cartWithItems: any;

      beforeEach(async () => {
        // Create cart with items
        const createResponse = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `mutation { createCart { id } }`,
          });

        cartWithItems = createResponse.body.data.createCart;

        // Add an item
        await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) {
                  items {
                    id
                  }
                }
              }
            `,
            variables: {
              input: {
                cartId: cartWithItems.id,
                productId: testProducts[0].id,
                quantity: 2,
              },
            },
          });
      });

      it('should update item quantity', async () => {
        // Get cart item id
        const cartQuery = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              query GetCart($id: ID!) {
                cart(id: $id) {
                  items {
                    id
                    quantity
                  }
                }
              }
            `,
            variables: { id: cartWithItems.id },
          });

        const itemId = cartQuery.body.data.cart.items[0].id;

        const mutation = `
          mutation UpdateCartItem($input: UpdateCartItemInput!) {
            updateCartItem(input: $input) {
              id
              items {
                id
                quantity
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                itemId,
                quantity: 5,
              },
            },
          })
          .expect(200);

        expect(response.body.data.updateCartItem.items[0].quantity).toBe(5);
      });

      it('should remove item when quantity is set to 0', async () => {
        // Get cart item id
        const cartQuery = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              query GetCart($id: ID!) {
                cart(id: $id) {
                  items {
                    id
                  }
                }
              }
            `,
            variables: { id: cartWithItems.id },
          });

        const itemId = cartQuery.body.data.cart.items[0].id;

        const mutation = `
          mutation UpdateCartItem($input: UpdateCartItemInput!) {
            updateCartItem(input: $input) {
              items {
                id
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                itemId,
                quantity: 0,
              },
            },
          })
          .expect(200);

        expect(response.body.data.updateCartItem.items).toHaveLength(0);
      });
    });

    describe('POST /graphql - Remove Items from Cart', () => {
      it('should remove specific item from cart', async () => {
        // Create cart with multiple items
        const createResponse = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `mutation { createCart { id } }`,
          });

        const cart = createResponse.body.data.createCart;

        // Add multiple items
        await Promise.all([
          request(app.getHttpServer())
            .post('/graphql')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
              query: `
                mutation AddToCart($input: AddCartItemInput!) {
                  addToCart(input: $input) { id }
                }
              `,
              variables: {
                input: {
                  cartId: cart.id,
                  productId: testProducts[0].id,
                  quantity: 2,
                },
              },
            }),
          request(app.getHttpServer())
            .post('/graphql')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
              query: `
                mutation AddToCart($input: AddCartItemInput!) {
                  addToCart(input: $input) { id }
                }
              `,
              variables: {
                input: {
                  cartId: cart.id,
                  productId: testProducts[1].id,
                  quantity: 3,
                },
              },
            }),
        ]);

        // Get items
        const cartQuery = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              query GetCart($id: ID!) {
                cart(id: $id) {
                  items {
                    id
                    productId
                  }
                }
              }
            `,
            variables: { id: cart.id },
          });

        const items = cartQuery.body.data.cart.items;
        const itemToRemove = items[0];

        // Remove first item
        const mutation = `
          mutation RemoveFromCart($input: RemoveCartItemInput!) {
            removeFromCart(input: $input) {
              items {
                productId
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                cartId: cart.id,
                itemId: itemToRemove.id,
              },
            },
          })
          .expect(200);

        expect(response.body.data.removeFromCart.items).toHaveLength(1);
        expect(response.body.data.removeFromCart.items[0].productId).not.toBe(
          itemToRemove.productId,
        );
      });
    });

    describe('POST /graphql - Clear Cart', () => {
      it('should clear all items from cart', async () => {
        // Create cart with items
        const createResponse = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `mutation { createCart { id } }`,
          });

        const cart = createResponse.body.data.createCart;

        // Add items
        await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) { id }
              }
            `,
            variables: {
              input: {
                cartId: cart.id,
                productId: testProducts[0].id,
                quantity: 2,
              },
            },
          });

        const mutation = `
          mutation ClearCart($cartId: ID!) {
            clearCart(cartId: $cartId) {
              items {
                id
              }
              subtotal
              total
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: { cartId: cart.id },
          })
          .expect(200);

        expect(response.body.data.clearCart.items).toHaveLength(0);
        expect(response.body.data.clearCart.subtotal).toBe(0);
        expect(response.body.data.clearCart.total).toBe(0);
      });
    });

    describe('POST /graphql - Merge Guest Cart', () => {
      it('should merge guest cart into user cart on login', async () => {
        const sessionId = faker.string.uuid();

        // Create guest cart
        const guestCartResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: `
              mutation CreateGuestCart($sessionId: String!) {
                createGuestCart(sessionId: $sessionId) {
                  id
                }
              }
            `,
            variables: { sessionId },
          });

        const guestCart = guestCartResponse.body.data.createGuestCart;

        // Add items to guest cart
        await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) { id }
              }
            `,
            variables: {
              input: {
                cartId: guestCart.id,
                productId: testProducts[0].id,
                quantity: 2,
                sessionId,
              },
            },
          });

        // Create user cart
        const userCartResponse = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `mutation { createCart { id } }`,
          });

        const userCart = userCartResponse.body.data.createCart;

        // Add different item to user cart
        await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) { id }
              }
            `,
            variables: {
              input: {
                cartId: userCart.id,
                productId: testProducts[1].id,
                quantity: 1,
              },
            },
          });

        // Merge carts
        const mutation = `
          mutation MergeGuestCart($sessionId: String!) {
            mergeGuestCart(sessionId: $sessionId) {
              items {
                productId
                quantity
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: mutation,
            variables: { sessionId },
          })
          .expect(200);

        expect(response.body.data.mergeGuestCart.items).toHaveLength(2);

        const productIds = response.body.data.mergeGuestCart.items.map(
          (item: any) => item.productId,
        );
        expect(productIds).toContain(testProducts[0].id);
        expect(productIds).toContain(testProducts[1].id);
      });
    });

    describe('POST /graphql - Cart Queries', () => {
      it('should get active cart for user', async () => {
        // Create a cart
        await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `mutation { createCart { id } }`,
          });

        const query = `
          query GetActiveCart {
            activeCart {
              id
              status
              customerId
              items {
                id
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ query })
          .expect(200);

        expect(response.body.data.activeCart).toBeDefined();
        expect(response.body.data.activeCart.status).toBe(CartStatus.ACTIVE);
        expect(response.body.data.activeCart.customerId).toBe(testUser.id);
      });

      it('should get cart by id', async () => {
        // Create a cart
        const createResponse = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `mutation { createCart { id } }`,
          });

        const cartId = createResponse.body.data.createCart.id;

        const query = `
          query GetCart($id: ID!) {
            cart(id: $id) {
              id
              status
              currency
              items {
                id
              }
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query,
            variables: { id: cartId },
          })
          .expect(200);

        expect(response.body.data.cart).toBeDefined();
        expect(response.body.data.cart.id).toBe(cartId);
      });

      it('should return null for non-existent cart', async () => {
        const query = `
          query GetCart($id: ID!) {
            cart(id: $id) {
              id
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query,
            variables: { id: faker.string.uuid() },
          })
          .expect(200);

        expect(response.body.data.cart).toBeNull();
      });
    });

    describe('Cart Expiry and Cleanup', () => {
      it('should handle expired carts', async () => {
        // Create cart and manually set it as expired
        const cart = await cartTestFactory.createExpiredCart({
          organizationId: testOrganization.id,
          companyId: testCompany.id,
          customerId: testUser.id,
        });

        const query = `
          query GetCart($id: ID!) {
            cart(id: $id) {
              id
              status
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query,
            variables: { id: cart.id },
          })
          .expect(200);

        expect(response.body.data.cart.status).toBe(CartStatus.EXPIRED);
      });

      it('should handle abandoned carts', async () => {
        // Create abandoned cart
        const cart = await cartTestFactory.createAbandonedCart({
          organizationId: testOrganization.id,
          companyId: testCompany.id,
          customerId: testUser.id,
        });

        const query = `
          query GetCart($id: ID!) {
            cart(id: $id) {
              id
              status
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query,
            variables: { id: cart.id },
          })
          .expect(200);

        expect(response.body.data.cart.status).toBe(CartStatus.ABANDONED);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle adding invalid product', async () => {
      // Create cart
      const createResponse = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `mutation { createCart { id } }`,
        });

      const cart = createResponse.body.data.createCart;

      const mutation = `
        mutation AddToCart($input: AddCartItemInput!) {
          addToCart(input: $input) {
            id
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: mutation,
          variables: {
            input: {
              cartId: cart.id,
              productId: faker.string.uuid(), // Non-existent product
              quantity: 1,
            },
          },
        })
        .expect(200);

      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain('Product not found');
    });

    it('should handle invalid quantity', async () => {
      // Create cart
      const createResponse = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `mutation { createCart { id } }`,
        });

      const cart = createResponse.body.data.createCart;

      const mutation = `
        mutation AddToCart($input: AddCartItemInput!) {
          addToCart(input: $input) {
            id
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: mutation,
          variables: {
            input: {
              cartId: cart.id,
              productId: testProducts[0].id,
              quantity: -1, // Invalid quantity
            },
          },
        })
        .expect(200);

      expect(response.body.errors).toBeDefined();
    });

    it('should require authentication for user cart operations', async () => {
      const query = `
        query GetActiveCart {
          activeCart {
            id
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200);

      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain('Unauthorized');
    });
  });

  describe('Performance Tests', () => {
    it('should handle concurrent cart operations', async () => {
      // Create cart
      const createResponse = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `mutation { createCart { id } }`,
        });

      const cart = createResponse.body.data.createCart;

      // Concurrent add operations
      const operations = testProducts.map((product) =>
        request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) { id }
              }
            `,
            variables: {
              input: {
                cartId: cart.id,
                productId: product.id,
                quantity: 1,
              },
            },
          }),
      );

      const responses = await Promise.all(operations);

      responses.forEach((response: any) => {
        expect(response.status).toBe(200);
        expect(response.body.data.addToCart).toBeDefined();
      });

      // Verify final cart state
      const query = `
        query GetCart($id: ID!) {
          cart(id: $id) {
            items {
              id
            }
          }
        }
      `;

      const finalCart = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query,
          variables: { id: cart.id },
        });

      expect(finalCart.body.data.cart.items).toHaveLength(testProducts.length);
    });

    it('should handle large cart with many items', async () => {
      // Create cart
      const createResponse = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `mutation { createCart { id } }`,
        });

      const cart = createResponse.body.data.createCart;

      // Add multiple items
      for (const product of testProducts) {
        await request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) { id }
              }
            `,
            variables: {
              input: {
                cartId: cart.id,
                productId: product.id,
                quantity: faker.number.int({ min: 1, max: 10 }),
              },
            },
          });
      }

      // Get cart with all items
      const query = `
        query GetCart($id: ID!) {
          cart(id: $id) {
            items {
              id
              productId
              quantity
            }
            subtotal
            taxAmount
            shippingAmount
            discountAmount
            total
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query,
          variables: { id: cart.id },
        })
        .expect(200);

      expect(response.body.data.cart.items).toHaveLength(testProducts.length);
      expect(response.body.data.cart.total).toBeGreaterThan(0);
    });
  });
});
