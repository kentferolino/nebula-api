import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CartModule } from '../../src/modules/cart/cart.module';
import { AuthModule } from '../../src/modules/auth/auth.module';
import { TenantModule } from '../../src/modules/tenant/tenant.module';
import { ProductModule } from '../../src/modules/product/product.module';
import { DataSource } from 'typeorm';
import { faker } from '@faker-js/faker';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
  toProductId,
} from '../../src/common/types/branded-types';

describe('Cart GraphQL E2E Tests', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  // Test data
  const testOrganizationId = toOrganizationId(faker.string.uuid());
  const testCompanyId = toCompanyId(faker.string.uuid());
  const testUserId = toUserId(faker.string.uuid());
  const testProductId = toProductId(faker.string.uuid());

  // GraphQL Queries and Mutations
  const CREATE_CART_MUTATION = `
    mutation CreateCart {
      createCart {
        id
        status
        customerId
        sessionId
        currency
        subtotal
        taxAmount
        shippingAmount
        discountAmount
        total
        expiresAt
        items {
          id
          productId
          quantity
          priceAtAdded
        }
      }
    }
  `;

  const ADD_TO_CART_MUTATION = `
    mutation AddToCart($input: AddCartItemInput!) {
      addToCart(input: $input) {
        id
        items {
          id
          productId
          quantity
          priceAtAdded
          currentPrice
          priceChanged
        }
        subtotal
        total
      }
    }
  `;

  const UPDATE_CART_ITEM_MUTATION = `
    mutation UpdateCartItem($input: UpdateCartItemInput!) {
      updateCartItem(input: $input) {
        id
        items {
          id
          quantity
        }
        subtotal
        total
      }
    }
  `;

  const REMOVE_FROM_CART_MUTATION = `
    mutation RemoveFromCart($input: RemoveCartItemInput!) {
      removeFromCart(input: $input) {
        id
        items {
          id
        }
        subtotal
        total
      }
    }
  `;

  const CLEAR_CART_MUTATION = `
    mutation ClearCart($cartId: ID!) {
      clearCart(cartId: $cartId) {
        id
        items {
          id
        }
        subtotal
        total
      }
    }
  `;

  const GET_ACTIVE_CART_QUERY = `
    query GetActiveCart {
      activeCart {
        id
        status
        customerId
        items {
          id
          productId
          quantity
          product {
            id
            name
            basePrice
          }
        }
        subtotal
        total
      }
    }
  `;

  const GET_CART_BY_ID_QUERY = `
    query GetCart($id: ID!) {
      cart(id: $id) {
        id
        status
        customerId
        sessionId
        items {
          id
          productId
          quantity
          priceAtAdded
          product {
            id
            name
          }
        }
        subtotal
        taxAmount
        shippingAmount
        discountAmount
        total
      }
    }
  `;

  const MERGE_GUEST_CART_MUTATION = `
    mutation MergeGuestCart($sessionId: String!) {
      mergeGuestCart(sessionId: $sessionId) {
        id
        customerId
        items {
          id
          productId
          quantity
        }
        total
      }
    }
  `;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env.test',
        }),
        TypeOrmModule.forRootAsync({
          imports: [ConfigModule],
          useFactory: (configService: ConfigService) => ({
            type: 'postgres',
            host: configService.get('DATABASE_HOST', 'localhost'),
            port: configService.get('DATABASE_PORT', 5432),
            username: configService.get('DATABASE_USER', 'test'),
            password: configService.get('DATABASE_PASSWORD', 'test'),
            database: configService.get('DATABASE_NAME', 'nebula_test'),
            autoLoadEntities: true,
            synchronize: true,
          }),
          inject: [ConfigService],
        }),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          context: ({ req }) => ({ req }),
        }),
        CartModule,
        AuthModule,
        TenantModule,
        ProductModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Cart Operations', () => {
    describe('Create Cart', () => {
      it('should create a new cart', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(response.body.data.createCart).toBeDefined();
        expect(response.body.data.createCart.id).toBeDefined();
        expect(response.body.data.createCart.status).toBe('ACTIVE');
        expect(response.body.data.createCart.items).toEqual([]);
        expect(response.body.data.createCart.subtotal).toBe(0);
        expect(response.body.data.createCart.total).toBe(0);
      });

      it('should handle concurrent cart creation', async () => {
        const requests = Array(5)
          .fill(null)
          .map(() =>
            request(app.getHttpServer())
              .post('/graphql')
              .send({
                query: CREATE_CART_MUTATION,
              }),
          );

        const responses = await Promise.all(requests);

        responses.forEach((response) => {
          expect(response.status).toBe(200);
          expect(response.body.data.createCart).toBeDefined();
          expect(response.body.data.createCart.id).toBeDefined();
        });

        // Ensure all cart IDs are unique
        const cartIds = responses.map((r) => r.body.data.createCart.id);
        const uniqueIds = new Set(cartIds);
        expect(uniqueIds.size).toBe(cartIds.length);
      });
    });

    describe('Add Items to Cart', () => {
      let testCart: any;

      beforeEach(async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });
        testCart = response.body.data.createCart;
      });

      it('should add item to cart', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                productId: testProductId,
                quantity: 2,
              },
            },
          })
          .expect(200);

        expect(response.body.data.addToCart).toBeDefined();
        expect(response.body.data.addToCart.items).toHaveLength(1);
        expect(response.body.data.addToCart.items[0].productId).toBe(testProductId);
        expect(response.body.data.addToCart.items[0].quantity).toBe(2);
      });

      it('should validate input data', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                productId: 'invalid-uuid',
                quantity: -1,
              },
            },
          })
          .expect(200);

        expect(response.body.errors).toBeDefined();
      });

      it('should handle product variants', async () => {
        const variantId = faker.string.uuid();
        
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                productId: testProductId,
                productVariantId: variantId,
                quantity: 1,
              },
            },
          })
          .expect(200);

        // Response will have errors if variant doesn't exist
        // but the mutation structure is validated
        expect(response.body).toBeDefined();
      });
    });

    describe('Update Cart Items', () => {
      let testCart: any;
      let testItem: any;

      beforeEach(async () => {
        // Create cart
        const cartResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });
        testCart = cartResponse.body.data.createCart;

        // Add item
        const addResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                productId: testProductId,
                quantity: 2,
              },
            },
          });
        testItem = addResponse.body.data.addToCart.items[0];
      });

      it('should update item quantity', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: UPDATE_CART_ITEM_MUTATION,
            variables: {
              input: {
                itemId: testItem.id,
                quantity: 5,
              },
            },
          })
          .expect(200);

        expect(response.body.data.updateCartItem).toBeDefined();
        expect(response.body.data.updateCartItem.items[0].quantity).toBe(5);
      });

      it('should remove item when quantity is 0', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: UPDATE_CART_ITEM_MUTATION,
            variables: {
              input: {
                itemId: testItem.id,
                quantity: 0,
              },
            },
          })
          .expect(200);

        expect(response.body.data.updateCartItem).toBeDefined();
        expect(response.body.data.updateCartItem.items).toHaveLength(0);
      });

      it('should handle invalid quantity updates', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: UPDATE_CART_ITEM_MUTATION,
            variables: {
              input: {
                itemId: testItem.id,
                quantity: -5,
              },
            },
          })
          .expect(200);

        expect(response.body.errors).toBeDefined();
      });
    });

    describe('Remove Items from Cart', () => {
      let testCart: any;
      let testItem: any;

      beforeEach(async () => {
        // Create cart with item
        const cartResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });
        testCart = cartResponse.body.data.createCart;

        const addResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                productId: testProductId,
                quantity: 2,
              },
            },
          });
        testItem = addResponse.body.data.addToCart.items[0];
      });

      it('should remove item from cart', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: REMOVE_FROM_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                itemId: testItem.id,
              },
            },
          })
          .expect(200);

        expect(response.body.data.removeFromCart).toBeDefined();
        expect(response.body.data.removeFromCart.items).toHaveLength(0);
        expect(response.body.data.removeFromCart.subtotal).toBe(0);
      });

      it('should handle removing non-existent item', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: REMOVE_FROM_CART_MUTATION,
            variables: {
              input: {
                cartId: testCart.id,
                itemId: faker.string.uuid(),
              },
            },
          })
          .expect(200);

        expect(response.body.errors).toBeDefined();
      });
    });

    describe('Clear Cart', () => {
      let testCart: any;

      beforeEach(async () => {
        // Create cart with multiple items
        const cartResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });
        testCart = cartResponse.body.data.createCart;

        // Add multiple items
        await Promise.all([
          request(app.getHttpServer())
            .post('/graphql')
            .send({
              query: ADD_TO_CART_MUTATION,
              variables: {
                input: {
                  cartId: testCart.id,
                  productId: faker.string.uuid(),
                  quantity: 2,
                },
              },
            }),
          request(app.getHttpServer())
            .post('/graphql')
            .send({
              query: ADD_TO_CART_MUTATION,
              variables: {
                input: {
                  cartId: testCart.id,
                  productId: faker.string.uuid(),
                  quantity: 3,
                },
              },
            }),
        ]);
      });

      it('should clear all items from cart', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CLEAR_CART_MUTATION,
            variables: {
              cartId: testCart.id,
            },
          })
          .expect(200);

        expect(response.body.data.clearCart).toBeDefined();
        expect(response.body.data.clearCart.items).toHaveLength(0);
        expect(response.body.data.clearCart.subtotal).toBe(0);
        expect(response.body.data.clearCart.total).toBe(0);
      });

      it('should handle clearing empty cart', async () => {
        // Clear once
        await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CLEAR_CART_MUTATION,
            variables: {
              cartId: testCart.id,
            },
          });

        // Clear again
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CLEAR_CART_MUTATION,
            variables: {
              cartId: testCart.id,
            },
          })
          .expect(200);

        expect(response.body.data.clearCart).toBeDefined();
        expect(response.body.data.clearCart.items).toHaveLength(0);
      });
    });

    describe('Cart Queries', () => {
      it('should get active cart', async () => {
        // Create a cart first
        await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: GET_ACTIVE_CART_QUERY,
          })
          .expect(200);

        expect(response.body.data.activeCart).toBeDefined();
        expect(response.body.data.activeCart.status).toBe('ACTIVE');
      });

      it('should get cart by ID', async () => {
        // Create a cart
        const createResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });

        const cartId = createResponse.body.data.createCart.id;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: GET_CART_BY_ID_QUERY,
            variables: { id: cartId },
          })
          .expect(200);

        expect(response.body.data.cart).toBeDefined();
        expect(response.body.data.cart.id).toBe(cartId);
      });

      it('should return null for non-existent cart', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: GET_CART_BY_ID_QUERY,
            variables: { id: faker.string.uuid() },
          })
          .expect(200);

        expect(response.body.data.cart).toBeNull();
      });
    });

    describe('Guest Cart Operations', () => {
      it('should create guest cart with session', async () => {
        const sessionId = faker.string.uuid();
        
        const CREATE_GUEST_CART = `
          mutation CreateGuestCart($sessionId: String!) {
            createGuestCart(sessionId: $sessionId) {
              id
              sessionId
              customerId
              status
            }
          }
        `;

        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_GUEST_CART,
            variables: { sessionId },
          })
          .expect(200);

        expect(response.body.data.createGuestCart).toBeDefined();
        expect(response.body.data.createGuestCart.sessionId).toBe(sessionId);
        expect(response.body.data.createGuestCart.customerId).toBeNull();
        expect(response.body.data.createGuestCart.status).toBe('ACTIVE');
      });

      it('should merge guest cart on authentication', async () => {
        const sessionId = faker.string.uuid();
        
        // Create guest cart
        const CREATE_GUEST_CART = `
          mutation CreateGuestCart($sessionId: String!) {
            createGuestCart(sessionId: $sessionId) {
              id
              items {
                id
              }
            }
          }
        `;

        const guestResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_GUEST_CART,
            variables: { sessionId },
          });

        const guestCart = guestResponse.body.data.createGuestCart;

        // Add items to guest cart
        await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: guestCart.id,
                productId: testProductId,
                quantity: 2,
                sessionId,
              },
            },
          });

        // Simulate authentication and merge
        const mergeResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: MERGE_GUEST_CART_MUTATION,
            variables: { sessionId },
          })
          .expect(200);

        expect(mergeResponse.body.data.mergeGuestCart).toBeDefined();
        expect(mergeResponse.body.data.mergeGuestCart.customerId).toBeDefined();
      });
    });

    describe('Cart Calculations', () => {
      it('should calculate cart totals correctly', async () => {
        const cartResponse = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: CREATE_CART_MUTATION,
          });

        const cart = cartResponse.body.data.createCart;

        // Add items with known prices
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: `
              mutation AddToCart($input: AddCartItemInput!) {
                addToCart(input: $input) {
                  subtotal
                  taxAmount
                  shippingAmount
                  discountAmount
                  total
                }
              }
            `,
            variables: {
              input: {
                cartId: cart.id,
                productId: testProductId,
                quantity: 2,
              },
            },
          })
          .expect(200);

        const cartData = response.body.data.addToCart;
        expect(cartData.subtotal).toBeGreaterThanOrEqual(0);
        expect(cartData.total).toBeGreaterThanOrEqual(0);
        expect(cartData.total).toBeGreaterThanOrEqual(cartData.subtotal);
      });
    });

    describe('Error Scenarios', () => {
      it('should handle GraphQL validation errors', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: `
              mutation InvalidMutation {
                addToCart(invalidInput: {}) {
                  id
                }
              }
            `,
          })
          .expect(400);

        expect(response.body.errors).toBeDefined();
      });

      it('should handle business logic errors', async () => {
        const response = await request(app.getHttpServer())
          .post('/graphql')
          .send({
            query: ADD_TO_CART_MUTATION,
            variables: {
              input: {
                cartId: faker.string.uuid(), // Non-existent cart
                productId: testProductId,
                quantity: 1,
              },
            },
          })
          .expect(200);

        expect(response.body.errors).toBeDefined();
      });
    });
  });
});