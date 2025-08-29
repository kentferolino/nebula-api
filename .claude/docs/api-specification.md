# API Specification

## GraphQL Schema

### Core Types

```graphql
# Scalar types
scalar DateTime
scalar JSON
scalar Decimal

# Enums
enum Role {
  OWNER
  ADMIN
  MANAGER
  STAFF
}

enum OrderStatus {
  PENDING
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
}

enum PaymentStatus {
  PENDING
  PAID
  PARTIALLY_PAID
  FAILED
  REFUNDED
}

enum ProductStatus {
  ACTIVE
  DRAFT
  ARCHIVED
}
```

### Authentication Types

```graphql
type AuthPayload {
  accessToken: String!
  refreshToken: String!
  expiresIn: Int!
  user: User!
}

type User {
  id: ID!
  email: String!
  firstName: String
  lastName: String
  role: Role!
  company: Company!
}

input SignUpInput {
  email: String!
  password: String!
  firstName: String!
  lastName: String!
  organizationName: String!
  companyName: String!
}

input SignInInput {
  email: String!
  password: String!
  companyId: ID
}
```

### Tenant Types

```graphql
type Organization {
  id: ID!
  slug: String!
  name: String!
  subscriptionPlan: String!
  subscriptionStatus: String!
  companies: [Company!]!
  createdAt: DateTime!
}

type Company {
  id: ID!
  code: String!
  name: String!
  currency: String!
  timezone: String!
  logoUrl: String
  website: String
  isActive: Boolean!
  organization: Organization!
  settings: JSON
}
```

### Product Types

```graphql
type Product {
  id: ID!
  sku: String!
  name: String!
  description: String
  category: Category
  price: Decimal!
  compareAtPrice: Decimal
  cost: Decimal
  images: [ProductImage!]!
  inventory: InventoryItem
  variants: [ProductVariant!]!
  status: ProductStatus!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type ProductVariant {
  id: ID!
  sku: String!
  name: String
  options: JSON
  price: Decimal
  compareAtPrice: Decimal
  imageUrl: String
  inventory: InventoryItem
}

type Category {
  id: ID!
  name: String!
  slug: String!
  description: String
  parent: Category
  children: [Category!]!
  products(filter: ProductFilter): ProductConnection!
}

type InventoryItem {
  id: ID!
  quantityAvailable: Int!
  quantityReserved: Int!
  quantityIncoming: Int!
  reorderPoint: Int
  updatedAt: DateTime!
}

type ProductImage {
  id: ID!
  url: String!
  alt: String
  position: Int!
}

input ProductFilter {
  status: ProductStatus
  categoryId: ID
  search: String
  minPrice: Decimal
  maxPrice: Decimal
  inStock: Boolean
}
```

### Customer Types

```graphql
type Customer {
  id: ID!
  email: String!
  firstName: String
  lastName: String
  phone: String
  addresses: [Address!]!
  orders: OrderConnection!
  createdAt: DateTime!
}

type Address {
  id: ID!
  type: AddressType!
  isDefault: Boolean!
  name: String
  line1: String!
  line2: String
  city: String!
  state: String
  postalCode: String!
  country: String!
  phone: String
}

enum AddressType {
  SHIPPING
  BILLING
}

input AddressInput {
  type: AddressType!
  isDefault: Boolean
  name: String
  line1: String!
  line2: String
  city: String!
  state: String
  postalCode: String!
  country: String!
  phone: String
}
```

### Cart Types

```graphql
type Cart {
  id: ID!
  items: [CartItem!]!
  subtotal: Decimal!
  taxAmount: Decimal!
  shippingAmount: Decimal!
  total: Decimal!
  itemCount: Int!
  expiresAt: DateTime
}

type CartItem {
  id: ID!
  product: Product!
  variant: ProductVariant
  quantity: Int!
  price: Decimal!
  total: Decimal!
}

input AddToCartInput {
  productId: ID!
  variantId: ID
  quantity: Int!
}

input UpdateCartItemInput {
  itemId: ID!
  quantity: Int!
}
```

### Order Types

```graphql
type Order {
  id: ID!
  orderNumber: String!
  customer: Customer!
  status: OrderStatus!
  paymentStatus: PaymentStatus!
  items: [OrderItem!]!
  subtotal: Decimal!
  taxAmount: Decimal!
  shippingAmount: Decimal!
  discountAmount: Decimal!
  totalAmount: Decimal!
  currency: String!
  shippingAddress: Address!
  billingAddress: Address!
  notes: String
  shippedAt: DateTime
  deliveredAt: DateTime
  createdAt: DateTime!
}

type OrderItem {
  id: ID!
  product: Product!
  variant: ProductVariant
  productName: String!
  productSku: String!
  variantName: String
  quantity: Int!
  price: Decimal!
  total: Decimal!
}

input CheckoutInput {
  shippingAddress: AddressInput!
  billingAddress: AddressInput
  customerEmail: String!
  customerPhone: String
  notes: String
}

type CheckoutSession {
  id: ID!
  stripeSessionId: String!
  stripeSessionUrl: String!
  order: Order!
}
```

### Pagination Types

```graphql
type PageInfo {
  hasNextPage: Boolean!
  hasPreviousPage: Boolean!
  startCursor: String
  endCursor: String
}

type ProductConnection {
  edges: [ProductEdge!]!
  pageInfo: PageInfo!
  totalCount: Int!
}

type ProductEdge {
  cursor: String!
  node: Product!
}

type OrderConnection {
  edges: [OrderEdge!]!
  pageInfo: PageInfo!
  totalCount: Int!
}

type OrderEdge {
  cursor: String!
  node: Order!
}
```

## Query Operations

```graphql
type Query {
  # Authentication
  me: User
  currentCompany: Company!
  
  # Products
  products(
    filter: ProductFilter
    first: Int
    after: String
    orderBy: ProductOrderBy
  ): ProductConnection!
  
  product(id: ID, sku: String): Product
  
  # Categories
  categories(parentId: ID): [Category!]!
  category(id: ID, slug: String): Category
  
  # Customer
  customer: Customer
  customerOrders(
    first: Int
    after: String
  ): OrderConnection!
  
  # Cart
  cart: Cart
  
  # Orders
  order(id: ID, orderNumber: String): Order
  
  # Admin queries
  adminOrders(
    filter: OrderFilter
    first: Int
    after: String
  ): OrderConnection! @requiresRole(role: [ADMIN, MANAGER])
  
  adminCustomers(
    search: String
    first: Int
    after: String
  ): CustomerConnection! @requiresRole(role: [ADMIN, MANAGER])
  
  # Reports
  salesReport(
    startDate: DateTime!
    endDate: DateTime!
  ): SalesReport! @requiresRole(role: [ADMIN, MANAGER])
  
  inventoryReport: InventoryReport! @requiresRole(role: [ADMIN, MANAGER])
}
```

## Mutation Operations

```graphql
type Mutation {
  # Authentication
  signUp(input: SignUpInput!): AuthPayload!
  signIn(input: SignInInput!): AuthPayload!
  signOut: Boolean!
  refreshToken(token: String!): AuthPayload!
  
  # Customer
  updateCustomerProfile(input: UpdateCustomerInput!): Customer!
  addCustomerAddress(input: AddressInput!): Address!
  updateCustomerAddress(id: ID!, input: AddressInput!): Address!
  deleteCustomerAddress(id: ID!): Boolean!
  
  # Cart
  addToCart(input: AddToCartInput!): Cart!
  updateCartItem(input: UpdateCartItemInput!): Cart!
  removeFromCart(itemId: ID!): Cart!
  clearCart: Cart!
  
  # Checkout
  createCheckoutSession(input: CheckoutInput!): CheckoutSession!
  confirmOrder(sessionId: String!): Order!
  
  # Admin - Products
  createProduct(input: CreateProductInput!): Product! @requiresRole(role: [ADMIN, MANAGER])
  updateProduct(id: ID!, input: UpdateProductInput!): Product! @requiresRole(role: [ADMIN, MANAGER])
  archiveProduct(id: ID!): Product! @requiresRole(role: [ADMIN, MANAGER])
  
  # Admin - Inventory
  adjustInventory(
    productId: ID!
    adjustment: Int!
    reason: String!
  ): InventoryItem! @requiresRole(role: [ADMIN, MANAGER])
  
  # Admin - Orders
  updateOrderStatus(
    id: ID!
    status: OrderStatus!
  ): Order! @requiresRole(role: [ADMIN, MANAGER])
  
  markOrderAsShipped(
    id: ID!
    trackingNumber: String
  ): Order! @requiresRole(role: [ADMIN, MANAGER])
  
  # Admin - Categories
  createCategory(input: CreateCategoryInput!): Category! @requiresRole(role: [ADMIN])
  updateCategory(id: ID!, input: UpdateCategoryInput!): Category! @requiresRole(role: [ADMIN])
  deleteCategory(id: ID!): Boolean! @requiresRole(role: [ADMIN])
}
```

## Subscription Operations

```graphql
type Subscription {
  # Order updates
  orderStatusUpdated(orderId: ID!): Order!
  
  # Inventory updates
  inventoryUpdated(productId: ID!): InventoryItem!
  
  # Real-time cart updates
  cartUpdated(cartId: ID!): Cart!
}
```

## Multi-tenant Context

### Request Headers

```typescript
// Every GraphQL request includes these headers
{
  'Authorization': 'Bearer {jwt_token}',
  'X-Company-Id': 'company_uuid', // Optional, defaults to user's default company
  'X-Request-Id': 'unique_request_id' // For tracing
}
```

### JWT Token Payload

```typescript
interface JWTPayload {
  sub: string; // user_id
  email: string;
  organizationId: string;
  companyId: string;
  role: 'owner' | 'admin' | 'manager' | 'staff';
  iat: number;
  exp: number;
}
```

### Context Object

```typescript
// Available in all resolvers
interface GraphQLContext {
  user: {
    id: string;
    email: string;
    role: string;
  };
  tenant: {
    organizationId: string;
    companyId: string;
  };
  dataSources: {
    productAPI: ProductDataSource;
    orderAPI: OrderDataSource;
    // ... other data sources
  };
  req: Request;
}
```

## REST API Endpoints

### Health & Status

```http
GET /health
Response: {
  "status": "healthy",
  "timestamp": "2024-01-15T10:00:00Z",
  "version": "1.0.0"
}
```

### Webhooks

```http
POST /webhooks/stripe
Headers:
  Stripe-Signature: {stripe_signature}
Body: {stripe_event_object}
```

### File Uploads

```http
POST /upload/image
Headers:
  Authorization: Bearer {token}
  Content-Type: multipart/form-data
Body: 
  file: {image_file}
  type: product|category|company
Response: {
  "url": "https://cdn.example.com/images/abc123.jpg",
  "key": "images/abc123.jpg",
  "size": 123456
}
```

## Error Handling

### Error Response Format

```json
{
  "errors": [
    {
      "message": "Product not found",
      "code": "PRODUCT_NOT_FOUND",
      "path": ["product"],
      "extensions": {
        "statusCode": 404,
        "timestamp": "2024-01-15T10:00:00Z",
        "requestId": "req_123456"
      }
    }
  ]
}
```

### Error Codes

```typescript
enum ErrorCode {
  // Authentication
  UNAUTHORIZED = 'UNAUTHORIZED',
  INVALID_TOKEN = 'INVALID_TOKEN',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  
  // Validation
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  
  // Business Logic
  INSUFFICIENT_INVENTORY = 'INSUFFICIENT_INVENTORY',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND',
  PRODUCT_NOT_FOUND = 'PRODUCT_NOT_FOUND',
  
  // System
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE'
}
```

## Rate Limiting

```yaml
Default Limits:
  Anonymous: 10 requests/minute
  Authenticated: 100 requests/minute
  Admin: 500 requests/minute

Headers:
  X-RateLimit-Limit: 100
  X-RateLimit-Remaining: 95
  X-RateLimit-Reset: 1642248000
```

## API Versioning

The API uses schema-based versioning for GraphQL. Breaking changes will be handled through field deprecation and migration periods.

```graphql
type Product {
  id: ID!
  name: String!
  price: Decimal! @deprecated(reason: "Use priceV2 instead")
  priceV2: Money!
}
```